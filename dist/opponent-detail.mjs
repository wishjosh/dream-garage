import * as T from './vendor/three.module.js';

export const OPPONENT_DETAIL = Object.freeze({near: 19, far: 26});

export function opponentDetail(previous, player, rival) {
  if (player === rival) return 'full';
  const distanceSq = (player.x - rival.x) ** 2 + (player.z - rival.z) ** 2;
  const {near, far} = OPPONENT_DETAIL;
  if (previous === 'simple') return distanceSq <= near ** 2 ? 'full' : 'simple';
  return distanceSq >= far ** 2 ? 'simple' : 'full';
}

// Body and glass sections are normalized to each car's size. Each section is
// [lengthwise position, half width, bottom, top]. The nose points along +Z.
const sports = [[-.5,.82,.25,.51],[-.36,1,.18,.57],[.18,.97,.16,.5],[.42,.88,.19,.43],[.5,.70,.24,.38]];
const coupe = [[-.5,.86,.25,.50],[-.28,1,.16,.55],[.18,1,.16,.52],[.46,.93,.17,.50],[.5,.82,.21,.44]];
const compact = [[-.5,.88,.24,.62],[-.38,1,.17,.65],[.18,1,.17,.64],[.44,.93,.20,.54],[.5,.8,.23,.48]];
const formula = [[-.5,.45,.21,.46],[-.26,.68,.14,.53],[.08,.55,.12,.43],[.21,.33,.16,.34],[.49,.26,.17,.27]];
const profiles = {
  tavaculo: [1.22, '#ce211c', sports, [[-.36,.79,.48,.48],[-.22,.78,.50,1],[.08,.76,.48,.92],[.29,.83,.46,.46]]],
  porsche: [1.31, '#e8e4d9', sports, [[-.42,.8,.48,.48],[-.21,.79,.51,.96],[.04,.76,.48,1],[.27,.80,.45,.45]]],
  'muscle-coupe': [1.32, '#6999dd', coupe, [[-.39,.81,.5,.5],[-.22,.8,.53,.94],[.06,.79,.50,1],[.25,.82,.49,.49]]],
  'rally-hatch': [1.5, '#eac350', compact, [[-.48,.84,.60,.60],[-.39,.88,.63,.95],[.02,.85,.62,1],[.31,.84,.60,.60]]],
  f2002: [1.06, '#db241c', formula, [[-.32,.31,.47,.47],[-.21,.35,.49,1],[-.1,.37,.47,.76],[.12,.38,.4,.4]]],
};

function shellGeometry(sections, width, height, length) {
  const points = [], triangles = [];
  for (const [z, w, lo, hi] of sections) {
    const x = w * width / 2, y = (lo + (hi - lo) * .68) * height;
    points.push(-x,lo*height,z*length, x,lo*height,z*length, x,y,z*length,
      x*.88,hi*height,z*length, -x*.88,hi*height,z*length, -x,y,z*length);
  }
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < 6; j++) {
      const a = i * 6 + j, b = i * 6 + (j+1) % 6;
      triangles.push(a,b,b+6,a,b+6,a+6);
    }
  }
  const end = (sections.length - 1) * 6;
  for (let j = 1; j < 5; j++) triangles.push(0,j+1,j,end,end+j,end+j+1);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

const glass = new T.MeshStandardMaterial({color: '#232b32', roughness: .53, metalness: .3});
const rubber = new T.MeshStandardMaterial({color: '#181b1f', roughness: .89});
const rim = new T.MeshStandardMaterial({color: '#8e9397', roughness: .48, metalness: .55});
const tail = new T.MeshStandardMaterial({color: '#951717', emissive: '#510b08', roughness: .48});

export function createSimpleOpponent(kind, rig, color) {
  const [height, fallback, bodyShape, glassShape] = profiles[kind];
  const positions = rig.wheels.map(wheel => wheel.position);
  const axleEnds = positions.map(([, , z]) => z);
  const width = rig.collision ? rig.collision.halfWidth * 2
    : 2 * Math.max(...positions.map(([x]) => Math.abs(x))) + .12;
  const length = rig.collision ? rig.collision.halfLength * 2
    : Math.max(...axleEnds) - Math.min(...axleEnds) + (kind === 'f2002' ? 2 : 1.65);
  const paint = new T.MeshStandardMaterial({color: color ? '#' + color : fallback, roughness: .46, metalness: .22});
  const bodyGeometry = shellGeometry(bodyShape, width, height, length);
  const glassGeometry = shellGeometry(glassShape, width, height, length);
  const body = new T.Group().add(new T.Mesh(bodyGeometry, paint), new T.Mesh(glassGeometry, glass));
  const lightGeometry = new T.BoxGeometry(width * .18, .085, .035);
  for (const side of [-1, 1]) {
    const light = new T.Mesh(lightGeometry, tail);
    light.position.set(side * width * .32, height * .41, -length / 2);
    if (kind !== 'f2002') body.add(light);
  }
  const tyreGeometry = new T.CylinderGeometry(rig.radius, rig.radius, .235, 12).rotateZ(Math.PI / 2);
  const rimGeometry = new T.CylinderGeometry(rig.radius * .56, rig.radius * .56, .238, 8).rotateZ(Math.PI / 2);
  const wheels = rig.wheels.map(() => new T.Group().add(new T.Mesh(tyreGeometry, rubber), new T.Mesh(rimGeometry, rim)));
  const root = new T.Group().add(body, ...wheels);
  return {
    root,
    sync(racer) {
      body.position.set(racer.x, racer.y ?? .045, racer.z);
      body.quaternion.fromArray(racer.quaternion);
      for (const [i, wheel] of wheels.entries()) {
        const pose = racer.wheels[i];
        wheel.position.fromArray(pose.position);
        wheel.quaternion.fromArray(pose.visualQuaternion || pose.quaternion);
      }
    },
    dispose() {
      for (const geometry of [bodyGeometry, glassGeometry, lightGeometry, tyreGeometry, rimGeometry]) geometry.dispose();
      paint.dispose();
    },
  };
}
