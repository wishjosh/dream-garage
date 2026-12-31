import * as T from '../../vendor/three.module.js';

export const WASH_FINISH = 1;
export const washRemaining = (initial, clean) => initial * (1 - T.MathUtils.clamp(clean, 0, 1));

const SPOT_CLEAR = .72;

// Count only the outside of each painted flank. Interior surfaces are out of reach.
function exposedFlanks([w, h, d], occupied) {
  const exposed = new Uint8Array(occupied.length);
  function scan(start, direction) {
    for (let i = 0, at = start; i < w / 2; i++, at += direction) {
      if (occupied[at]) {
        exposed[at] = 1;
        break;
      }
    }
  }
  for (let z = 0; z < d; z++) {
    for (let y = 0; y < h; y++) {
      const at = w * (y + h * z);
      scan(at, 1);
      scan(at + w - 1, -1);
    }
  }
  return exposed;
}

function mudAt(x, y, z) {
  const along = (z - (x < 0 ? .59 : .41)) / .115;
  const up = (y - .47) / .19 + along * .27;
  const edge = Math.hypot(along, up) + .12 * Math.sin(12 * along + 7 * up) * Math.cos(9 * up);
  const flank = T.MathUtils.smoothstep(Math.abs(x), .25, .36);
  return flank * (1 - T.MathUtils.smoothstep(edge, .66, 1));
}

const hasPaint = mesh => [mesh.material].flat().some(material => material.userData.washPaint);

export function createWashBrush() {
  const uniforms = {
    washMap: {value: null}, washMin: {value: new T.Vector3()}, washSpan: {value: new T.Vector3()},
    washFrame: {value: new T.Matrix4()}, washSweep: {value: -1},
  };
  const ray = new T.Raycaster(), screen = new T.Vector2(), hits = [];
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), between = new T.Vector3();
  let model, meshes, paint, dims, cells, exposed, spots, step, radius, texture;

  function fit(next, box) {
    model = next;
    meshes = [];
    model.traverseVisible(mesh => { if (mesh.isMesh) meshes.push(mesh); });
    paint = new Set(meshes.filter(hasPaint));
    const size = box.getSize(new T.Vector3());
    step = size.x / 22;
    radius = size.x * .155;
    const span = uniforms.washSpan.value;
    const min = uniforms.washMin.value.copy(box.min).addScalar(-step * 2);
    dims = [size.x, size.y, size.z].map(length => Math.ceil(length / step) + 4);
    const [w, h, d] = dims;
    span.set(w * step, h * step, d * step);
    cells = new Uint8Array(w * h * d);
    const occupied = new Uint8Array(cells.length);
    for (const mesh of paint) {
      const {index, attributes: {position}} = mesh.geometry;
      const count = index?.count ?? position.count;
      for (let i = 0; i < count; i += 3) {
        a.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld).sub(min);
        b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1).applyMatrix4(mesh.matrixWorld).sub(min);
        c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2).applyMatrix4(mesh.matrixWorld).sub(min);
        const samples = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) * 1.7 / step));
        for (let j = 0; j <= samples; j++) for (let k = 0; k <= samples - j; k++) {
          const u = j / samples, v = k / samples, t = 1 - u - v;
          const x = Math.floor((t * a.x + u * b.x + v * c.x) / step);
          const y = Math.floor((t * a.y + u * b.y + v * c.y) / step);
          const z = Math.floor((t * a.z + u * b.z + v * c.z) / step);
          occupied[x + w * (y + h * z)] = 1;
        }
      }
    }
    exposed = exposedFlanks(dims, occupied);
    spots = [-1, 1].map(side => ({side, total:0, removed:0, voxels:[], cleared:false}));
    for (let z = 0; z < d; z++) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const nx = (x - 1.5) * step / size.x - .5;
          const ny = (y - 1.5) * step / size.y;
          const nz = (z - 1.5) * step / size.z;
          const at = x + w * (y + h * z);
          const dirt = Math.round(255 * mudAt(nx, ny, nz));
          if (!dirt) continue;
          const spot = spots[nx < 0 ? 0 : 1];
          cells[at] = dirt;
          spot.voxels.push(at);
          if (exposed[at]) spot.total += dirt;
        }
      }
    }
    for (const spot of spots) {
      if (!spot.total) clear(spot);
    }
    texture = new T.Data3DTexture(cells, w, h, d);
    texture.format = T.RedFormat;
    texture.minFilter = T.LinearFilter;
    texture.magFilter = T.LinearFilter;
    texture.needsUpdate = true;
    uniforms.washMap.value = texture;
  }

  function clear(spot) {
    for (const at of spot.voxels) cells[at] = 0;
    spot.cleared = true;
  }

  function hit(x, y, camera) {
    if (!model || Math.abs(x) > 1 || Math.abs(y) > 1) return null;
    ray.setFromCamera(screen.set(x, y), camera);
    hits.length = 0;
    ray.intersectObjects(meshes, false, hits);
    if (!hits.length) return null;
    return {point:model.worldToLocal(hits[0].point), painted:paint.has(hits[0].object)};
  }

  function stamp(point) {
    const [w, h, d] = dims, min = uniforms.washMin.value;
    const x = (point.x - min.x) / step - .5, y = (point.y - min.y) / step - .5, z = (point.z - min.z) / step - .5;
    const [ix, iy, iz] = [x, y, z].map(Math.round);
    if (ix < 0 || iy < 0 || iz < 0 || ix >= w || iy >= h || iz >= d) return;
    // A stroke on clean paint contributes nothing, even beside a mud spot.
    if (!cells[ix + w * (iy + h * iz)]) return;
    const spot = spots[ix < w / 2 ? 0 : 1];
    const depth = radius / step;
    const low = (p) => Math.max(0, Math.ceil(p - depth));
    const high = (p, n) => Math.min(n - 1, Math.floor(p + depth));
    let changed = false;
    for (let iz = low(z); iz <= high(z, d); iz++) {
      for (let iy = low(y); iy <= high(y, h); iy++) {
        for (let ix = low(x); ix <= high(x, w); ix++) {
          const falloff = Math.max(0, Math.min(1, (1 - Math.hypot(ix - x, iy - y, iz - z) / depth) / .28));
          const at = ix + w * (iy + h * iz);
          const next = Math.min(cells[at], Math.round(255 * (1 - falloff)));
          if (next === cells[at]) continue;
          spot.removed += exposed[at] * (cells[at] - next);
          cells[at] = next;
          changed = true;
        }
      }
    }
    if (spot.removed / spot.total >= SPOT_CLEAR) clear(spot);
    if (changed) texture.needsUpdate = true;
  }

  return {uniforms, fit, hit, stamp,
    stroke(previous, point) {
      const distance = previous?.distanceTo(point) ?? 0;
      if (distance > step && distance < step * 15) {
        const steps = Math.ceil(distance / (radius * .28));
        for (let i = 1; i < steps; i++) stamp(between.lerpVectors(previous, point, i / steps));
      }
      stamp(point);
    },
    get progress() {
      return spots.reduce((sum, spot) => sum + (spot.cleared ? 1 : spot.removed / spot.total), 0) / spots.length;
    },
    get remainingSide() {
      const remaining = spots.filter(spot => !spot.cleared);
      return remaining.length === 1 ? remaining[0].side : null;
    },
    finish() {
      for (const spot of spots) clear(spot);
      texture.needsUpdate = true;
    },
    dispose() { texture?.dispose(); model = null; },
  };
}
