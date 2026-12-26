import * as T from '../../vendor/three.module.js';

export const WASH_FINISH = .85;
export const washRemaining = (initial, clean) => initial * (clean >= WASH_FINISH ? 0 : 1 - Math.max(0, clean));

// Keep only the cells that face out in a top, side or end view. A wheel barrel,
// underside or internal panel should never be required for completion.
export function exposedWashCells([w, h, d], occupied) {
  const exposed = new Uint8Array(occupied.length);
  const scan = (start, step, count) => {
    for (let i = 0, at = start; i < count; i++, at += step) {
      if (occupied[at]) { exposed[at] = 1; break; }
    }
  };
  for (let z = 0; z < d; z++) {
    for (let y = 0; y < h; y++) {
      const at = w * (y + h * z);
      scan(at, 1, w);
      scan(at + w - 1, -1, w);
    }
    for (let x = 0; x < w; x++) scan(x + w * (h - 1 + h * z), -w, h);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = x + w * y;
    scan(at, w * h, d);
    scan(at + w * h * (d - 1), -w * h, d);
  }
  return exposed;
}

export function createWashBrush() {
  const uniforms = {
    washMap: {value: null}, washMin: {value: new T.Vector3()}, washSpan: {value: new T.Vector3()},
    washFrame: {value: new T.Matrix4()}, washSweep: {value: -1},
  };
  const ray = new T.Raycaster(), screen = new T.Vector2(), hits = [];
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  let model, meshes, dims, cells, exposed, total, wiped, step, radius;
  let texture;

  function fit(next, box) {
    model = next;
    meshes = [];
    model.traverseVisible(mesh => { if (mesh.isMesh) meshes.push(mesh); });
    const size = box.getSize(new T.Vector3());
    step = size.x / 17;
    radius = size.x * .44;
    const span = uniforms.washSpan.value;
    uniforms.washMin.value.copy(box.min).addScalar(-step * 2);
    dims = [size.x, size.y, size.z].map(length => Math.ceil(length / step) + 4);
    const [w, h, d] = dims;
    span.set(w * step, h * step, d * step);
    cells = new Uint8Array(w * h * d);
    const occupied = new Uint8Array(cells.length), min = uniforms.washMin.value;
    for (const mesh of meshes) {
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
    exposed = exposedWashCells(dims, occupied);
    total = exposed.reduce((sum, cell) => sum + cell, 0) * 255;
    wiped = 0;
    texture = new T.Data3DTexture(cells, w, h, d);
    texture.format = T.RedFormat;
    texture.minFilter = texture.magFilter = T.LinearFilter;
    texture.needsUpdate = true;
    uniforms.washMap.value = texture;
  }

  function hit(x, y, camera) {
    if (!model || Math.abs(x) > 1 || Math.abs(y) > 1) return null;
    ray.setFromCamera(screen.set(x, y), camera);
    hits.length = 0;
    ray.intersectObjects(meshes, false, hits);
    return hits.length ? model.worldToLocal(hits[0].point) : null;
  }

  function stamp(point) {
    const [w, h, d] = dims, min = uniforms.washMin.value;
    const x = (point.x - min.x) / step - .5, y = (point.y - min.y) / step - .5, z = (point.z - min.z) / step - .5;
    const depth = radius / step;
    const low = (p) => Math.max(0, Math.ceil(p - depth));
    const high = (p, n) => Math.min(n - 1, Math.floor(p + depth));
    const before = wiped;
    for (let iz = low(z); iz <= high(z, d); iz++) for (let iy = low(y); iy <= high(y, h); iy++) {
      for (let ix = low(x); ix <= high(x, w); ix++) {
        const falloff = Math.max(0, Math.min(1, (1 - Math.hypot(ix - x, iy - y, iz - z) / depth) / .28));
        const at = ix + w * (iy + h * iz), next = Math.round(255 * falloff * falloff * (3 - 2 * falloff));
        if (next <= cells[at]) continue;
        wiped += exposed[at] * (next - cells[at]);
        cells[at] = next;
      }
    }
    texture.needsUpdate = true;
    return wiped !== before;
  }

  const between = new T.Vector3();
  return {uniforms, fit, hit, stamp,
    stroke(previous, point) {
      const distance = previous?.distanceTo(point) ?? 0;
      if (distance > step && distance < radius * 2) {
        const steps = Math.ceil(distance / (radius * .28));
        for (let i = 1; i < steps; i++) stamp(between.lerpVectors(previous, point, i / steps));
      }
      stamp(point);
    },
    get progress() { return total ? wiped / total : 0; },
    finish() { cells.fill(255); texture.needsUpdate = true; },
    dispose() { texture?.dispose(); model = null; },
  };
}
