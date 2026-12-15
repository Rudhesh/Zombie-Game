import * as THREE from 'three';
import { box, group, mesh, material, glow, cube, sphere, capsule } from '../render.js';
import { state } from '../state.js';

const signCanvas = document.createElement('canvas');
signCanvas.width = 512;
signCanvas.height = 96;
const signContext = signCanvas.getContext('2d');
if (!signContext) throw new Error('Unable to create the checkpoint sign texture.');
signContext.fillStyle = '#202824';
signContext.fillRect(0, 0, signCanvas.width, signCanvas.height);
signContext.strokeStyle = '#c9a65a';
signContext.lineWidth = 8;
signContext.strokeRect(5, 5, signCanvas.width - 10, signCanvas.height - 10);
signContext.fillStyle = '#f1d58e';
signContext.font = 'bold 48px Arial';
signContext.textAlign = 'center';
signContext.textBaseline = 'middle';
signContext.fillText('SAFE CHECKPOINT', signCanvas.width / 2, signCanvas.height / 2);

const signTexture = new THREE.CanvasTexture(signCanvas);
signTexture.colorSpace = THREE.SRGBColorSpace;
const signMaterial = new THREE.MeshStandardMaterial({
  map: signTexture,
  roughness: .8,
  metalness: .12,
});
const signGeometry = new THREE.PlaneGeometry(5.1, .9);
const fenceWire = new THREE.TorusGeometry(.34, .025, 4, 10);

const steel = 0x464d4b;
const darkSteel = 0x2d3433;
const wornSteel = 0x666961;
const hazardYellow = 0xd4a643;
const uniform = material(0x465440);
const vest = material(0x796341);
const skin = material(0xa17e60);
const boots = material(0x2d302b);
const gloves = material(0x393e35);

function litBox(parent, color, x, y, z, width, height, depth) {
  const part = box(parent, color, x, y, z, width, height, depth);
  part.castShadow = true;
  part.receiveShadow = true;
  return part;
}

function addInstances(parent, geometry, paint, transforms, shadows = false) {
  const instances = new THREE.InstancedMesh(geometry, paint, transforms.length);
  const part = new THREE.Object3D();
  transforms.forEach(({ x, y, z, width, height, depth, rx = 0, ry = 0, rz = 0 }, i) => {
    part.position.set(x, y, z);
    part.rotation.set(rx, ry, rz);
    part.scale.set(width, height, depth);
    part.updateMatrix();
    instances.setMatrixAt(i, part.matrix);
  });
  instances.instanceMatrix.needsUpdate = true;
  instances.castShadow = shadows;
  instances.receiveShadow = shadows;
  instances.computeBoundingSphere();
  parent.add(instances);
  return instances;
}

function addGateLeaf(parent, hingeSide) {
  const width = 7.2;
  const side = -hingeSide;
  const pivot = group(parent, hingeSide * width, 0, 0);
  const center = side * width / 2;
  const panel = litBox(pivot, 0x3d4544, center, 2.5, 0, width - .16, 4.75, .32);
  panel.material = material(0x3d4544, .8, .2);

  for (const x of [0, side * (width - .1)]) {
    litBox(pivot, wornSteel, x, 2.5, -.2, .22, 5.05, .18);
  }
  for (const y of [.12, 1.05, 3.95, 4.88]) {
    litBox(pivot, wornSteel, center, y, -.21, width, .18, .2);
  }

  const upperBrace = litBox(pivot, darkSteel, center, 2.5, -.3, width - .45, .13, .12);
  upperBrace.rotation.z = side * .56;
  const lowerBrace = litBox(pivot, darkSteel, center, 2.5, -.31, width - .45, .13, .12);
  lowerBrace.rotation.z = -side * .56;

  for (let i = 0; i < 7; i++) {
    const stripe = litBox(
      pivot,
      i % 2 ? darkSteel : hazardYellow,
      side * (.55 + i * .91),
      .72,
      -.33,
      .58,
      .36,
      .045
    );
    stripe.rotation.z = side * -.48;
  }

  for (const x of [side * 1.1, side * 3.6, side * 6.1]) {
    for (const y of [.28, 4.72]) {
      mesh(pivot, sphere, material(0xb7b5a7, .54, .45), x, y, -.34, .07, .07, .04);
    }
  }
  return pivot;
}

function addGuard(parent, x, y, z, phase) {
  const guard = group(parent, x, y, z);
  mesh(guard, capsule, uniform, 0, 1.08, 0, .42, .42, .28);
  litBox(guard, 0x716044, 0, 1.13, -.18, .43, .4, .13);
  litBox(guard, 0x504b38, 0, 1.18, -.26, .055, .38, .025);
  litBox(guard, 0x343a32, 0, .78, -.03, .4, .1, .29);

  for (const side of [-1, 1]) {
    mesh(guard, capsule, uniform, side * .12, .43, 0, .15, .31, .15);
    litBox(guard, boots, side * .12, .13, -.06, .17, .15, .28);

    const arm = group(guard, side * .27, 1.38, 0);
    mesh(arm, capsule, uniform, 0, -.16, 0, .13, .22, .13);
    const forearm = group(arm, 0, -.29, -.01);
    mesh(forearm, capsule, vest, 0, -.14, 0, .11, .18, .11);
    mesh(forearm, sphere, gloves, 0, -.29, -.015, .09, .08, .08);
    arm.userData.forearm = forearm;
    arm.userData.side = side;
    if (side === -Math.sign(x)) {
      guard.userData.waveArm = arm;
    }
  }

  mesh(guard, sphere, skin, 0, 1.62, -.01, .19, .23, .17);
  mesh(guard, sphere, material(0x414a36), 0, 1.78, -.015, .23, .13, .2);
  litBox(guard, 0x3f4736, 0, 1.7, -.13, .25, .055, .14);

  guard.traverse((part) => {
    if (part.isMesh) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });

  return {
    arm: guard.userData.waveArm,
    forearm: guard.userData.waveArm.userData.forearm,
    side: guard.userData.waveArm.userData.side,
    phase,
  };
}

function addWatchtower(parent, side) {
  const x = side * 14.4;
  const z = -7;
  const deckY = 5.7;
  const tower = group(parent, x, 0, z);

  for (const dx of [-1.25, 1.25]) {
    for (const dz of [-1.15, 1.15]) {
      litBox(tower, darkSteel, dx, 2.8, dz, .22, 5.6, .22);
    }
  }
  litBox(tower, steel, 0, deckY, 0, 3.2, .22, 3.1);
  for (const y of [6.25, 6.9]) {
    litBox(tower, wornSteel, 0, y, 1.42, 3.1, .08, .08);
    litBox(tower, wornSteel, 0, y, -1.42, 3.1, .08, .08);
    litBox(tower, wornSteel, side * 1.42, y, 0, .08, .08, 2.8);
  }
  for (const dx of [-1.45, 1.45]) {
    const brace = litBox(tower, steel, dx, 3.45, 0, .12, 4.2, .12);
    brace.rotation.z = dx * .18;
  }

  litBox(tower, 0x51564e, 0, 7.55, -.48, 2.35, 1.3, 1.75);
  litBox(tower, darkSteel, 0, 8.27, -.48, 2.6, .16, 1.95);
  litBox(tower, steel, 0, 8.65, .15, .12, .7, .12);
  const lamp = mesh(tower, sphere, material(0xdac997, .38, .25), 0, 9.02, .15, .3, .22, .3);
  lamp.castShadow = false;
  const floodlight = new THREE.PointLight(0xffd9a1, 1.05, 26, 2);
  floodlight.position.set(0, 9, .45);
  tower.add(floodlight);

  const guard = addGuard(parent, x, deckY + .14, z + .7, side * .75);
  return { tower, guard };
}

function buildFence(parent, side) {
  const x = side * 12.2;
  const posts = [];
  const rails = [];
  const braces = [];
  for (let z = 22; z >= -24; z -= 5.75) {
    posts.push({ x, y: 1.38, z, width: .13, height: 2.75, depth: .14 });
    rails.push(
      { x, y: .3, z: z - 2.85, width: .09, height: .09, depth: 5.7 },
      { x, y: 2.55, z: z - 2.85, width: .09, height: .09, depth: 5.7 }
    );
    for (const angle of [-.42, .42]) {
      braces.push({
        x, y: 1.4, z: z - 2.85, width: .055, height: .055, depth: 5.55, rx: angle,
      });
    }
  }
  addInstances(parent, cube, material(steel), posts, true);
  addInstances(parent, cube, material(wornSteel), rails);
  addInstances(parent, cube, material(steel), braces);

  const loops = [];
  for (let z = 20; z >= -24; z -= 1.15) {
    loops.push({ x, y: 2.95, z, width: 1, height: 1, depth: 1, ry: Math.PI / 2 });
  }
  addInstances(parent, fenceWire, material(0x99978c, .7, .5), loops);
}

export function buildCheckpoint(parent, length) {
  const root = group(parent, 0, 0, -length);
  const leaves = [-1, 1].map((side) => addGateLeaf(root, side));
  const bollards = [];
  const redSignals = [];
  const greenSignals = [];
  const guards = [];

  for (const side of [-1, 1]) {
    const postX = side * 8.15;
    litBox(root, steel, postX, 3.8, 0, .72, 7.6, .9);
    litBox(root, wornSteel, postX, 3.8, .82, .18, 7.6, .14);
    const diagonal = litBox(root, darkSteel, side * 8.1, 5.25, 0, .18, 3.5, .2);
    diagonal.rotation.z = side * -.58;

    buildFence(root, side);
    const statusX = side * 7.85;
    redSignals.push(mesh(root, sphere, glow(0xff392d), statusX, 3.5, .55, .22, .22, .12));
    greenSignals.push(mesh(root, sphere, glow(0x56ec77), statusX, 3.5, .55, .22, .22, .12));
    greenSignals[greenSignals.length - 1].visible = false;

    const barrier = litBox(root, 0x77776d, side * 9.7, .55, 11, 3.4, 1.1, 1.0);
    barrier.material = material(0x77776d, .92, .05);
    for (let i = 0; i < 4; i++) {
      const stripe = litBox(root, hazardYellow, side * 9.7 + (i - 1.5) * .75, .57, 11.52, .38, .72, .045);
      stripe.rotation.z = .42;
    }

    for (const z of [-8, -16]) {
      guards.push(addGuard(root, side * (z === -8 ? 8.6 : 10.6), 0, z, side * z * .2));
    }

    guards.push(addWatchtower(root, side).guard);
  }

  for (let i = 0; i < 12; i++) {
    const x = -8.15 + i * 1.48;
    litBox(root, steel, x, 7.55, 0, .16, .16, .35);
    if (i < 11) {
      const brace = litBox(root, i % 2 ? darkSteel : wornSteel, x + .74, 7.55, 0, 1.55, .13, .14);
      brace.rotation.z = i % 2 ? -.52 : .52;
    }
  }
  litBox(root, steel, 0, 8.12, 0, 17.2, .24, .45);
  litBox(root, steel, 0, 6.98, 0, 17.2, .2, .4);

  const sign = new THREE.Mesh(signGeometry, signMaterial);
  sign.position.set(0, 5.55, .39);
  sign.castShadow = false;
  root.add(sign);

  for (const x of [-5, -2.5, 0, 2.5, 5]) {
    const bollard = group(root, x, 0, 2.1);
    litBox(bollard, darkSteel, 0, .12, 0, .72, .24, .72);
    litBox(bollard, wornSteel, 0, .9, 0, .34, 1.5, .34);
    for (const y of [.48, 1.1, 1.48]) {
      litBox(bollard, hazardYellow, 0, y, -.19, .35, .12, .035);
    }
    bollards.push(bollard);
  }

  for (const side of [-1, 1]) {
    const light = new THREE.PointLight(0xffd6a0, .75, 20, 2);
    light.position.set(side * 7.2, 6.2, 1.5);
    root.add(light);
  }

  return { root, leaves, bollards, redSignals, greenSignals, guards, progress: 0 };
}

export function updateCheckpoint(dt) {
  const checkpoint = state.gate;
  if (!checkpoint) return;

  if (state.bossBeaten) {
    checkpoint.progress = Math.min(1, checkpoint.progress + dt / 1.6);
  }
  const t = checkpoint.progress;
  const eased = t * t * (3 - 2 * t);
  checkpoint.leaves[0].rotation.y = -1.42 * eased;
  checkpoint.leaves[1].rotation.y = 1.42 * eased;
  checkpoint.bollards.forEach((bollard) => {
    bollard.position.y = -1.55 * eased;
  });

  const accessGranted = eased > .9;
  checkpoint.redSignals.forEach((signal) => { signal.visible = !accessGranted; });
  checkpoint.greenSignals.forEach((signal) => { signal.visible = accessGranted; });

  const jeepZ = state.jeep.position.z;
  const gateZ = -state.stage.length;
  const greeting = state.bossBeaten && jeepZ > gateZ - 24 && jeepZ < gateZ + 48;
  for (const guard of checkpoint.guards) {
    const wave = greeting ? Math.sin(state.elapsed * 8 + guard.phase) : 0;
    guard.arm.rotation.z = greeting ? guard.side * (2.05 + wave * .12) : 0;
    guard.forearm.rotation.z = greeting ? wave * .42 : 0;
  }
}
