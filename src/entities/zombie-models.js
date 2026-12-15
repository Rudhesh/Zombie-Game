import * as THREE from 'three';

const geometry = {
  sphere: new THREE.SphereGeometry(1, 20, 16),
  joint: new THREE.SphereGeometry(1, 16, 12),
  capsule: new THREE.CapsuleGeometry(.5, 1, 8, 12),
  cylinder: new THREE.CylinderGeometry(.5, .5, 1, 16, 1),
};
const up = new THREE.Vector3(0, 1, 0);
const direction = new THREE.Vector3();
const materials = new Map();
const eyeMaterials = new Map();
const glowMaterials = new Map();
const limbGeometries = new Map();
const torsoGeometries = new Map();
let zombieHeadGeometry;

export function createSculptedLimb(topRadius, midRadius, bottomRadius, length, depth = .78) {
  const key = [topRadius, midRadius, bottomRadius, length, depth].join(':');
  if (!limbGeometries.has(key)) {
    const radius = (topRadius + midRadius + bottomRadius) / 3;
    const cylinderLength = Math.max(.001, length - radius * 2);
    const sculpt = new THREE.CapsuleGeometry(radius, cylinderLength, 8, 12);
    const position = sculpt.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      position.setZ(i, position.getZ(i) * depth);
    }
    position.needsUpdate = true;
    sculpt.computeVertexNormals();
    sculpt.computeBoundingBox();
    sculpt.computeBoundingSphere();
    limbGeometries.set(key, sculpt);
  }
  return limbGeometries.get(key);
}

export function createOrganicTorso(shoulderW, chestD, waistW, hipW, height, hunchAngle = 0) {
  const key = [shoulderW, chestD, waistW, hipW, height, hunchAngle].join(':');
  if (!torsoGeometries.has(key)) {
    const profile = [
      [-.5, hipW * .31, chestD * .31],
      [-.38, hipW * .48, chestD * .48],
      [-.2, waistW * .42, chestD * .36],
      [-.02, waistW * .5, chestD * .38],
      [.13, shoulderW * .39, chestD * .49],
      [.29, shoulderW * .47, chestD * .52],
      [.42, shoulderW * .44, chestD * .44],
      [.5, shoulderW * .27, chestD * .3],
    ];
    const sculpt = new THREE.CapsuleGeometry(.5, 1, 8, 16);
    const position = sculpt.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) * .5;
      const t = y + .5;
      let ring = 0;
      while (ring < profile.length - 2 && t > profile[ring + 1][0] + .5) ring++;
      const lower = profile[ring];
      const upper = profile[ring + 1];
      const blend = THREE.MathUtils.smoothstep(t, lower[0] + .5, upper[0] + .5);
      const width = THREE.MathUtils.lerp(lower[1], upper[1], blend);
      const depth = THREE.MathUtils.lerp(lower[2], upper[2], blend);
      position.setX(i, position.getX(i) * width * 2);
      position.setY(i, y * height);
      position.setZ(
        i,
        position.getZ(i) * depth * 2 + Math.max(0, t - .35) * hunchAngle * height * .38
      );
    }
    position.needsUpdate = true;
    sculpt.computeVertexNormals();
    sculpt.computeBoundingBox();
    sculpt.computeBoundingSphere();
    torsoGeometries.set(key, sculpt);
  }
  return torsoGeometries.get(key);
}

export function createZombieHead() {
  if (!zombieHeadGeometry) {
    zombieHeadGeometry = new THREE.SphereGeometry(1, 12, 10);
    const position = zombieHeadGeometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      let x = position.getX(i);
      let y = position.getY(i);
      let z = position.getZ(i);
      const jaw = Math.max(0, (-y - .12) / .88);
      const cheek = Math.max(0, (Math.abs(x) - .42) / .58) * (1 - Math.min(1, Math.abs(y) * 1.8));
      const brow = Math.max(0, 1 - Math.abs(y - .34) / .2) * Math.max(0, 1 - Math.abs(x) / .62);
      y -= jaw * .08;
      x *= 1 - cheek * .12;
      z += jaw * .16 + brow * .12;
      if (Math.abs(x) < .18 && y > -.05 && y < .3) z += .05 * (1 - Math.abs(x) / .18);
      position.setXYZ(i, x, y, z);
    }
    position.needsUpdate = true;
    zombieHeadGeometry.computeVertexNormals();
  }
  return zombieHeadGeometry;
}

function material(color, metalness = 0) {
  const key = `${color}:${metalness}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({
      color,
      roughness: .8,
      metalness,
      emissive: color,
      emissiveIntensity: .035,
      flatShading: false,
    }));
  }
  return materials.get(key);
}

export function createZombieMaterial(color) {
  return material(color);
}

export function createZombieEyeMaterial(color) {
  if (!eyeMaterials.has(color)) {
    eyeMaterials.set(color, new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.5,
      roughness: .8,
      metalness: .2,
      flatShading: false,
    }));
  }
  return eyeMaterials.get(color);
}

export function createZombieGlowMaterial(color) {
  if (!glowMaterials.has(color)) {
    glowMaterials.set(color, new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.5,
      roughness: .8,
      metalness: .2,
      flatShading: false,
    }));
  }
  return glowMaterials.get(color);
}

function group(parent, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function part(rig, parent, shape, color, position, scale, target = true) {
  const object = new THREE.Mesh(shape, material(color));
  object.position.set(...position);
  object.scale.set(...scale);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  if (target) rig.parts.push(object);
  return object;
}

function glowPart(rig, parent, shape, color, position, scale, target = true) {
  const object = part(rig, parent, shape, color, position, scale, target);
  object.material = createZombieGlowMaterial(color);
  return object;
}

function bone(rig, parent, start, end, radius, color) {
  direction.set(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
  const length = direction.length();
  const object = part(
    rig,
    parent,
    createSculptedLimb(radius * .78, radius * 1.22, radius, length),
    color,
    [
      (start[0] + end[0]) / 2,
      (start[1] + end[1]) / 2,
      (start[2] + end[2]) / 2,
    ],
    [1, 1, 1]
  );
  object.quaternion.setFromUnitVectors(up, direction.normalize());
  return object;
}

function hand(rig, parent, skin, size, side) {
  const palm = group(parent);
  part(rig, palm, geometry.joint, skin, [0, -.01, .01], [size * .68, size * .46, size * .42]);
  for (let finger = 0; finger < 4; finger++) {
    const x = (finger - 1.5) * size * .29;
    bone(rig, palm, [x, -.025, .025], [x * 1.12, -size * .9, .035], size * .07, skin);
  }
  bone(
    rig,
    palm,
    [side * size * .34, -.035, .02],
    [side * size * .72, -size * .46, .03],
    size * .08,
    skin
  );
  return palm;
}

function createCharacter(style) {
  const visual = new THREE.Group();
  const rig = {
    visual,
    torso: group(visual),
    shirt: null,
    head: null,
    arms: [],
    legs: [],
    eyes: [],
    parts: [],
    restLean: style.lean || 0,
  };
  const torso = rig.torso;
  const skin = style.skin;
  const hipY = style.hipY || .84;
  const thighLength = style.thighLength || .42;
  const calfLength = style.calfLength || .38;

  const body = part(
    rig,
    torso,
    createOrganicTorso(
      style.shoulderWidth,
      style.chestDepth,
      style.waistWidth,
      style.hipWidth,
      style.torsoHeight,
      style.hunchAngle
    ),
    style.shirtBody ? style.clothes : skin,
    [0, 1.2, 0],
    [1, 1, 1]
  );
  if (style.shirtBody) rig.shirt = body;

  const hips = group(torso, 0, hipY, 0);
  part(
    rig,
    hips,
    createOrganicTorso(style.hipWidth, style.hipDepth, style.waistWidth, style.hipWidth, .25),
    style.pants,
    [0, 0, 0],
    [1, 1, 1]
  );
  for (const side of [-1, 1]) {
    const thigh = group(hips, side * style.legSpread, 0, 0);
    rig.legs.push(thigh);
    bone(rig, thigh, [0, 0, 0], [side * .025, -thighLength, 0], style.thigh, style.pants);
    const knee = group(thigh, side * .025, -thighLength, 0);
    part(rig, knee, geometry.joint, style.knee, [0, 0, .015], [style.thigh * .78, style.thigh * .82, style.thigh * .82]);
    const calf = group(knee);
    bone(rig, calf, [0, 0, 0], [0, -calfLength, .025], style.calf, style.pants);
    const foot = group(calf, 0, -calfLength, .025);
    part(rig, foot, geometry.capsule, style.boot, [0, -.015, .07], [style.bootWidth, .075, .29]);
    part(rig, foot, geometry.capsule, style.bootDark, [0, -.09, .09], [style.bootWidth, .018, .29]);
    part(rig, foot, geometry.capsule, style.pants, [0, .055, -.015], [style.bootWidth * .78, .045, .13]);
  }

  const shoulderY = style.shoulderY || 1.45;
  for (const side of [-1, 1]) {
    const shoulder = group(torso, side * style.shoulder, shoulderY, 0);
    rig.arms.push(shoulder);
    if (style.kind === 'small') {
      part(
        rig,
        shoulder,
        geometry.joint,
        style.armColor,
        [0, 0, 0],
        [style.upperArm, style.upperArm, style.upperArm]
      );
    }
    if (style.shoulderPlate) {
      part(
        rig,
        shoulder,
        geometry.joint,
        style.armor,
        [0, .01, 0],
        [style.shoulderPlate * .52, .14, .18]
      );
    }

    const upperArm = group(shoulder);
    const upperArmLength = style.upperArmLength || .34;
    const forearmLength = style.forearmLength || .34;
    bone(rig, upperArm, [0, 0, 0], [side * .025, -upperArmLength, 0], style.upperArm, style.armColor);
    const elbow = group(upperArm, side * .025, -upperArmLength, 0);
    part(rig, elbow, geometry.joint, style.joint, [0, 0, .015], [style.upperArm * .78, style.upperArm * .8, style.upperArm * .8]);
    const forearm = group(elbow);
    bone(rig, forearm, [0, 0, 0], [0, -forearmLength, .025], style.forearm, style.armColor);
    const wrist = group(forearm, 0, -forearmLength, .025);
    if (style.wristWrap) {
      part(
        rig,
        wrist,
        createSculptedLimb(
          style.forearm * .85,
          style.forearm * 1.1,
          style.forearm * .85,
          .075
        ),
        style.wristWrap,
        [0, -.015, 0],
        [1, 1, 1]
      );
    }
    hand(rig, wrist, style.skin, style.handSize, side);
  }

  const headY = style.headY || 1.78;
  part(
    rig,
    torso,
    createSculptedLimb(.1, .12, .1, .24),
    skin,
    [0, headY - .19, 0],
    [1, 1, 1]
  );
  const head = group(torso, 0, headY, .015);
  rig.head = head;
  part(rig, head, createZombieHead(), style.skinLight || skin, [0, 0, 0], [style.headWidth, .21, .17]);
  part(rig, head, geometry.joint, style.skin, [0, -.125, .055], [style.headWidth * .86, .09, .12]);
  part(rig, head, geometry.joint, style.skinDark || style.skin, [0, .09, .135], [style.headWidth * .82, .045, .025]);
  part(rig, head, geometry.joint, style.skinDark || style.skin, [0, -.02, .158], [.04, .065, .04]);
  for (const side of [-1, 1]) {
    part(rig, head, geometry.sphere, style.skinDark || style.skin, [side * style.headWidth * .43, .025, .146], [.047, .052, .027]);
    const eyeColor = style.eyeColor || 0xffff66;
    const eye = part(
      rig,
      head,
      geometry.sphere,
      eyeColor,
      [side * style.headWidth * .43, .025, .169],
      [.026, .03, .018],
      false
    );
    eye.material = createZombieEyeMaterial(eyeColor);
    rig.eyes.push(eye);
  }
  part(rig, head, geometry.capsule, style.skinDark || style.skin, [0, -.115, .142], [.14, .022, .018]);
  for (const x of [-.035, .035]) {
    part(rig, head, geometry.sphere, style.bone || 0xd4c5a9, [x, -.112, .163], [.014, .02, .012]);
  }

  let vest = null;
  if (style.vestColor) {
    vest = part(
      rig,
      torso,
      geometry.capsule,
      style.vestColor,
      [0, 1.22, style.chestDepth * .48],
      [style.shoulderWidth * .58, .22, .06]
    );
  }

  if (!style.shirtBody) {
    const waistCloth = part(
      rig,
      hips,
      geometry.joint,
      style.clothes,
      [0, .03, style.hipDepth * .18],
      [style.hipWidth * .48, .13, style.hipDepth * .28]
    );
    rig.shirt = vest || waistCloth;
    for (const side of [-1, 1]) {
      const rag = part(
        rig,
        hips,
        geometry.capsule,
        style.ragLight || style.clothes,
        [side * style.hipWidth * .29, -.12, style.hipDepth * .35],
        [.09, .12, .025]
      );
      rag.rotation.z = side * -.12;
    }
  } else {
    rig.shirt = body;
  }

  if (style.strapColor) {
    for (const side of [-1, 1]) {
      const strap = part(
        rig,
        torso,
        geometry.capsule,
        style.strapColor,
        [side * .27, 1.17, style.chestDepth * .47],
        [.045, .36, .022]
      );
      strap.rotation.z = side * .42;
    }
    part(
      rig,
      torso,
      geometry.capsule,
      style.strapColor,
      [0, hipY + .015, style.chestDepth * .46],
      [style.hipWidth * .95, .028, .018]
    );
  }

  if (vest) rig.shirt = vest;

  if (style.kind === 'spiked') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const spike = part(
          rig,
          torso,
          geometry.capsule,
          style.armorDark,
          [side * (.49 + i * .06), 1.52 - i * .12, -.015],
          [.05, .2, .05]
        );
        spike.rotation.z = -side * (.78 + i * .08);
        spike.rotation.x = -.35;
      }
    }
  }

  if (style.kind === 'tox') {
    part(rig, head, geometry.capsule, style.mask, [0, -.075, .2], [.22, .07, .08]);
    glowPart(rig, head, geometry.capsule, style.tankGlow, [0, .055, .18], [.16, .025, .02]);
    for (const side of [-1, 1]) {
      part(
        rig,
        head,
        geometry.cylinder,
        style.metal,
        [side * .14, -.08, .205],
        [.07, .16, .07]
      );
      part(
        rig,
        torso,
        geometry.cylinder,
        style.metal,
        [side * .35, 1.08, -.34],
        [.24, .58, .21]
      );
      glowPart(
        rig,
        torso,
        geometry.cylinder,
        style.tankGlow,
        [side * .35, 1.08, -.14],
        [.07, .4, .07]
      );
      part(
        rig,
        torso,
        geometry.cylinder,
        style.canisterCap,
        [side * .35, 1.39, -.34],
        [.24, .09, .21]
      );
      part(
        rig,
        torso,
        geometry.cylinder,
        style.canisterCap,
        [side * .35, .77, -.34],
        [.24, .09, .21]
      );
      part(
        rig,
        torso,
        geometry.capsule,
        style.hose,
        [side * .24, 1.38, -.23],
        [.025, .12, .025]
      );
      glowPart(
        rig,
        torso,
        geometry.cylinder,
        style.tankGlow,
        [side * .35, 1.53, -.24],
        [.035, .3, .035]
      );
    }
    part(rig, torso, geometry.capsule, style.pack, [0, 1.08, -.4], [.42, .31, .12]);
  }

  visual.userData.rig = rig;
  visual.visible = false;
  return visual;
}

export function createSmallZombie() {
  return createCharacter({
    kind: 'small',
    skin: 0x6d7d52,
    skinLight: 0x829461,
    skinDark: 0x4a5636,
    clothes: 0x6b2b28,
    pants: 0x42362c,
    knee: 0x3a3e42,
    boot: 0x514132,
    bootDark: 0x302a25,
    shoulderWidth: .78,
    chestDepth: .44,
    waistWidth: .43,
    hipWidth: .56,
    hipDepth: .34,
    torsoHeight: .84,
    hunchAngle: .1,
    shoulderY: 1.43,
    headY: 1.72,
    hipY: .83,
    thighLength: .37,
    calfLength: .37,
    upperArmLength: .3,
    forearmLength: .3,
    shoulder: .32,
    legSpread: .16,
    thigh: .105,
    calf: .075,
    upperArm: .095,
    forearm: .075,
    handSize: .13,
    bootWidth: .17,
    headWidth: .17,
    armColor: 0x6d7d52,
    joint: 0x4a5636,
    shirtBody: true,
    lean: .12,
    wristWrap: 0x42362c,
    eyeColor: 0xffff66,
  });
}

export function createBigBrute() {
  return createCharacter({
    kind: 'brute',
    skin: 0x525c42,
    skinLight: 0x697450,
    skinDark: 0x4a5636,
    clothes: 0x42362c,
    vestColor: 0x42362c,
    ragLight: 0x513f31,
    pants: 0x3a3e42,
    knee: 0x3a3e42,
    boot: 0x514132,
    bootDark: 0x302a25,
    bone: 0xd4c5a9,
    shoulderWidth: .94,
    chestDepth: .56,
    waistWidth: .48,
    hipWidth: .68,
    hipDepth: .46,
    torsoHeight: 1.05,
    hunchAngle: .025,
    shoulderY: 1.52,
    headY: 1.84,
    hipY: 1.08,
    thighLength: .52,
    calfLength: .46,
    upperArmLength: .4,
    forearmLength: .38,
    shoulder: .4,
    legSpread: .16,
    thigh: .125,
    calf: .09,
    upperArm: .115,
    forearm: .095,
    handSize: .17,
    bootWidth: .24,
    headWidth: .25,
    armColor: 0x525c42,
    joint: 0x525c42,
    strapColor: 0x4b382d,
    wristWrap: 0x42362c,
    lean: .025,
    eyeColor: 0xffff66,
  });
}

export function createSpikedBoss() {
  return createCharacter({
    kind: 'spiked',
    skin: 0x4a3c35,
    skinLight: 0x635047,
    skinDark: 0x332a27,
    clothes: 0x6b2b28,
    vestColor: 0x3a3e42,
    ragLight: 0x513f31,
    pants: 0x3a3e42,
    knee: 0x3a3e42,
    boot: 0x514132,
    bootDark: 0x302a25,
    shoulderWidth: .98,
    chestDepth: .6,
    waistWidth: .52,
    hipWidth: .72,
    hipDepth: .5,
    torsoHeight: 1.05,
    hunchAngle: .1,
    shoulderY: 1.51,
    headY: 1.83,
    hipY: 1.08,
    thighLength: .51,
    calfLength: .46,
    upperArmLength: .39,
    forearmLength: .38,
    shoulder: .42,
    legSpread: .16,
    thigh: .13,
    calf: .09,
    upperArm: .125,
    forearm: .105,
    handSize: .18,
    bootWidth: .25,
    headWidth: .25,
    armColor: 0x4a3c35,
    joint: 0x4a3c35,
    shoulderPlate: .3,
    armor: 0x55585a,
    armorDark: 0x3a3e42,
    strapColor: 0x42362c,
    wristWrap: 0x6b2b28,
    lean: .16,
    eyeColor: 0xff4b2d,
  });
}

export function createToxBoss() {
  return createCharacter({
    kind: 'tox',
    skin: 0x7d8746,
    skinLight: 0x929e57,
    skinDark: 0x596331,
    clothes: 0x42362c,
    vestColor: 0x42362c,
    pants: 0x3a3e42,
    knee: 0x3a3e42,
    boot: 0x514132,
    bootDark: 0x302a25,
    shoulderWidth: .8,
    chestDepth: .4,
    waistWidth: .38,
    hipWidth: .55,
    hipDepth: .32,
    torsoHeight: 1.04,
    hunchAngle: .04,
    shoulderY: 1.52,
    headY: 1.81,
    hipY: .98,
    thighLength: .48,
    calfLength: .39,
    upperArmLength: .4,
    forearmLength: .4,
    shoulder: .36,
    legSpread: .15,
    thigh: .105,
    calf: .075,
    upperArm: .09,
    forearm: .065,
    handSize: .14,
    bootWidth: .2,
    headWidth: .22,
    armColor: 0x7d8746,
    joint: 0x7d8746,
    mask: 0x3a3e42,
    metal: 0x565b57,
    canisterCap: 0x9a8d62,
    hose: 0x302a25,
    pack: 0x42362c,
    lean: .04,
    eyeColor: 0xcaff4a,
    tankGlow: 0xbaff2d,
  });
}
