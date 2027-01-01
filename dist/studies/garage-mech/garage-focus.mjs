import * as T from '../../vendor/three.module.js';

export const showroomYaw = Math.atan2(-.76, .65);
const v = (x, y, z) => new T.Vector3(x, y, z);
export const shortTurn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export const easeView = t => t * t * (3 - 2 * t);
const guardRay = new T.Ray(), guardPoint = v();

export function safeCameraDistance(box, at, direction, distance) {
  if (!box.containsPoint(guardPoint.copy(at).addScaledVector(direction,distance))) return distance;
  // From outside, the reverse ray finds the last car boundary along the path to the eye.
  const reach = distance + box.getSize(guardPoint).length();
  guardRay.origin.copy(at).addScaledVector(direction,reach);
  guardRay.direction.copy(direction).negate();
  return guardRay.intersectBox(box,guardPoint) ? at.distanceTo(guardPoint) + .06 : distance;
}

// Measure visible meshes in parked car space, before adding the floor reflection and contact shade.
export function visibleBounds(root) {
  const box = new T.Box3(), part = new T.Box3();
  root.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    box.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
  });
  return box;
}

export function measureFocus(model, wheelNames) {
  model.updateMatrixWorld(true);
  const box = visibleBounds(model), wheels = wheelNames.map(name => visibleBounds(model.getObjectByName(name)));
  let wing, decals;
  model.traverseVisible(part => {
    if (part.name === 'StockWing' || part.name.startsWith('Wing_')) wing = visibleBounds(part);
    if (part.material?.userData.garageDecals) {
      decals = Object.fromEntries(Object.entries(part.material.userData.garageDecals)
        .map(([id,point]) => [id,point.clone().applyMatrix4(part.matrixWorld)]));
    }
  });
  return {box, wheels, wing: model.userData.garageWing ?? wing, decals};
}

// Fit the parked model's reference blade to a share of the vehicle slot. Every option for
// this car uses the same framing, including a lip or an empty deck.
function wingFraming(box, side) {
  const size = box.getSize(v()), at = box.getCenter(v());
  const pitch = .72, heading = side * 2.88, distance = size.x * 1.65;
  at.y -= size.x * .055;
  at.z += size.x * .04;
  const forward = v(Math.sin(heading)*Math.cos(pitch),Math.sin(pitch),Math.cos(heading)*Math.cos(pitch));
  const right = v(Math.cos(heading),0,-Math.sin(heading));
  const corner = v();
  let low = Infinity, high = -Infinity;
  const {min,max} = box;
  for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) for (const z of [min.z,max.z]) {
    corner.set(x,y,z).sub(at);
    const slide = right.dot(corner) * distance / (distance - forward.dot(corner));
    low = Math.min(low,slide);
    high = Math.max(high,slide);
  }
  at.addScaledVector(right,(low+high)/2);
  return {at,heading,pitch,distance,width:(high-low)/.82,height:size.x*.43};
}

export function closeupPose({box, wheels, wing, decals}, group, from) {
  const center = box.getCenter(v()), size = box.getSize(v());
  const side = Math.sin(showroomYaw - from) > 0 ? 1 : -1;
  const flank = side * Math.PI / 2;
  const pose = (at, heading, pitch, height, width) => ({at, angle: showroomYaw - heading, pitch, height, width, detail:1});
  if (['wheels','wheelShape','tires','brakes'].includes(group)) {
    const wheel = wheels.slice(0, 2).find(box => Math.sign(box.getCenter(v()).x) === side) ?? wheels[0];
    const at = wheel.getCenter(v()), size = wheel.getSize(v()), brake = group === 'brakes';
    at.x = side > 0 ? wheel.max.x : wheel.min.x;
    at.y += size.y * .023;
    return pose(at, flank - side * (brake ? .06 : .19), brake ? .055 : .15,
      size.y * (brake ? 1.22 : 1.51), size.z * (brake ? 1.35 : 1.68));
  }
  const rear = v(center.x, box.min.y + size.y * .55, box.min.z + size.z * .12);
  if (group === 'wing') {
    const reference = wing ?? new T.Box3().setFromCenterAndSize(rear.clone().setY(box.max.y*.72),v(size.x*.8,size.y*.18,size.z*.1));
    const view = wingFraming(reference,side);
    return {...pose(view.at,view.heading,view.pitch,view.height,view.width),distance:view.distance,distanceMix:1};
  }
  if (group === 'engine') return pose(rear, side * 2.98, .17, size.y * 1.44, size.x * 1.32);
  if (group === 'splitter') return pose(v(center.x,box.min.y+size.y*.18,box.max.z-size.z*.035),side*.20,.11,size.y*.80,size.x*1.18);
  if (group === 'diffuser') return pose(v(center.x,box.min.y+size.y*.23,box.min.z+size.z*.045),side*2.87,.065,size.y*.62,size.x*1.06);
  if (group === 'stopLamp') return pose(v(center.x,box.min.y+size.y*.48,box.min.z+size.z*.045),side*3.04,.12,size.y*.69,size.x*.87);
  if (group === 'exhaust') return pose(v(center.x,box.min.y+size.y*.40,box.min.z+size.z*.048),side*2.96,.098,size.y*.87,size.x*1.19);
  if (group === 'height') return pose(v(center.x,box.min.y+size.y*.45,center.z),flank,.024,size.y*1.20,size.z*1.13);
  if (group === 'glass') return pose(v(center.x,box.min.y+size.y*.76,center.z+size.z*.07),side*.63,.42,size.y*1.54,size.z*.69);
  if (group?.startsWith('mark-') && decals?.[group]) {
    const at = decals[group].clone();
    const spot=group.replace(/^mark-(?:old-)?/,'');
    if (spot === 'roof' || spot === 'hood') {
      return pose(at, side * 3.01, 1.23, size.z * .43, size.x * 1.15);
    }
    if (spot === 'rear' || spot === 'front') {
      return pose(at, side * (spot === 'rear' ? 2.98 : .16), .20, size.y * 1.19, size.x * 1.20);
    }
    at.x *= side;
    return pose(at, flank, .12, size.y * 1.04, size.z * .49);
  }
  if (group === 'number' || group === 'sticker') {
    const mark = group === 'number' ? decals?.door : decals?.sticker;
    const at = v((side > 0 ? box.max.x : box.min.x) * .90,
      mark?.y ?? box.min.y + size.y * .43, mark?.z ?? center.z);
    return pose(at, flank, .095, size.y * 1.15, size.z * .57);
  }
  const at = center.clone().setY(box.min.y + size.y * (group === 'wash' ? .14 : .34));
  const sweep = group === 'wash' ? -.91 : group === 'paint' ? showroomYaw : -.88;
  const pitch = group === 'wash' ? .41 : group === 'paint' ? .30 : .47;
  return pose(at, sweep, pitch, Math.max(size.y * 1.90, size.z * (group === 'paint' ? .50 : .59)), size.z * 1.28);
}
