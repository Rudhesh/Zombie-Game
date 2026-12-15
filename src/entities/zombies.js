// Zombie entity module - enemy pooling, animation, combat damage, and AI updates
import { TYPES, random } from '../config/constants.js';
import { group, mesh, material, glow, cube, sphere, capsule } from '../render.js';
import {
  createBigBrute, createSmallZombie, createSpikedBoss, createToxBoss,
  createZombieMaterial,
} from './zombie-models.js';
import { state, body } from '../state.js';
import { sound } from '../audio.js';
import { message } from '../ui.js';

const white = glow(0xffe9d9);

function attachModel(root, builder) {
  const visual = builder();
  root.add(visual);
  return visual.userData.rig;
}

function createWalker(root) {
  const visual = group(root);
  const torso = group(visual);
  const parts = [];
  const eyes = [];
  const add = (parent, geometry, paint, x, y, z, w, h, d) => {
    const part = mesh(parent, geometry, material(paint), x, y, z, w, h, d);
    parts.push(part);
    return part;
  };

  const shirt = add(torso, capsule, 0x4c5961, 0, 1.02, 0, .28, .34, .21);
  add(torso, capsule, 0x333a43, 0, .68, -.01, .22, .12, .18);
  add(torso, capsule, 0x858c68, 0, 1.39, .01, .09, .12, .09);
  add(torso, cube, 0x333a43, -.15, .84, .17, .1, .08, .035);
  add(torso, cube, 0x30363a, .15, .79, .17, .09, .1, .035);

  const head = group(torso, 0, 1.62, .01);
  add(head, sphere, 0x858c68, 0, 0, .02, .18, .22, .17);
  add(head, sphere, 0x858c68, 0, -.12, .08, .12, .08, .11);
  add(head, sphere, 0x777e5d, 0, .12, .01, .2, .06, .17);
  for (const s of [-1, 1]) {
    add(head, sphere, 0x43463b, s * .07, .025, .17, .045, .045, .02);
    const brow = add(head, cube, 0x62694e, s * .07, .075, .18, .075, .02, .02);
    brow.rotation.z = s * .16;
    eyes.push(mesh(head, sphere, glow(0xffd66b), s * .07, .025, .19, .024, .027, .014));
  }
  add(head, sphere, 0x858c68, 0, -.005, .18, .025, .04, .025);
  add(head, sphere, 0x43463b, 0, -.1, .16, .1, .035, .02);
  for (const x of [-.03, .03]) add(head, cube, 0xe6d9bb, x, -.1, .18, .02, .02, .012);

  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    const arm = group(torso, s * .31, 1.28, 0);
    add(arm, capsule, 0x788163, 0, -.16, .02, .1, .16, .1);
    add(arm, capsule, 0x858c68, 0, -.39, .13, .075, .15, .075);
    add(arm, sphere, 0x858c68, 0, -.57, .18, .075, .07, .08);
    arms.push(arm);

    const leg = group(visual, s * .13, .7, 0);
    add(leg, capsule, 0x373b40, 0, -.21, 0, .1, .21, .11);
    add(leg, capsule, 0x373b40, 0, -.45, .01, .08, .18, .09);
    add(leg, cube, 0x252a30, 0, -.61, .09, .17, .09, .24);
    legs.push(leg);
  }

  visual.visible = false;
  return { visual, torso, shirt, head, arms, legs, eyes, parts };
}

export function createEnemy(scene, isBoss = false, typeIndex = 1) {
  const root = group(scene);
  const rig = isBoss
    ? null
    : typeIndex === 1
      ? createWalker(root)
      : attachModel(root, typeIndex === 0 ? createSmallZombie : createBigBrute);
  const bossRigs = isBoss
    ? [createBigBrute, createSpikedBoss, createToxBoss].map((build) => attachModel(root, build))
    : [];
  const rigs = isBoss ? bossRigs : [rig];
  const e = {
    root, rigs, typeIndex, isBoss, isWalker: false, isRunner: false, isGiant: false,
    state: 'free', push: state.previous.clone().set(0, 0, 0),
  };
  for (const character of rigs) {
    character.visual.visible = false;
    character.shirt.castShadow = true;
    character.shirt.receiveShadow = true;
    character.head.children[0].castShadow = true;
    for (const m of character.parts) {
      m.userData.target = e;
      m.userData.paint = m.material;
    }
  }
  e.eyes = rigs.flatMap((character) => character.eyes);
  root.visible = false;
  return e;
}

export function paint(e, hit) {
  for (const m of e.parts) m.material = hit ? white : m.userData.paint;
}

export function hide(e) {
  e.state = 'free';
  e.root.visible = false;
}

export function activate(e, type, x, z) {
  Object.assign(e, {
    type,
    hp: type.hp,
    speed: type.speed,
    phase: random(0, 6),
    attack: .10,
    swing: 0,
    blink: 0,
    death: 0,
    state: 'alive',
  });
  e.push.set(0, 0, 0);
  e.root.visible = true;
  const typeIndex = TYPES.indexOf(type);
  const rig = e.isBoss ? e.rigs[state.stageIndex] : e.rigs[0];
  for (const character of e.rigs) character.visual.visible = character === rig;
  e.isWalker = !e.isBoss && typeIndex === 1;
  e.isRunner = !e.isBoss && typeIndex === 0;
  e.isGiant = !e.isBoss && typeIndex === 2;
  e.rig = rig;
  e.torso = rig.torso;
  e.shirt = rig.shirt;
  e.arms = rig.arms;
  e.legs = rig.legs;
  e.head = rig.head;
  e.eyes = rig.eyes;
  e.parts = rig.parts;
  e.root.position.set(x, 0, z);
  e.root.rotation.set(0, 0, 0);
  e.root.scale.setScalar(type.scale);
  e.torso.position.set(0, 0, 0);
  e.torso.rotation.set(rig.restLean || 0, 0, 0);
  if (e.head) e.head.rotation.set(0, 0, 0);
  for (const limb of e.arms.concat(e.legs)) limb.rotation.set(0, 0, 0);
  e.shirt.userData.paint = createZombieMaterial(type.color);
  paint(e, false);
}

export function damagePlayer(value) {
  state.health = Math.max(0, state.health - value * (1 - .12 * state.upgrades[3]));
  state.hurt = .24;
  sound('hurt');
}

export function damageEnemy(e, value) {
  if (e.state !== 'alive') return;
  e.hp = Math.max(0, e.hp - value);
  e.blink = .09;
  paint(e, true);
  if (e.hp > 0) return;
  e.state = 'dying';
  e.death = 0;
  state.score += e.type.points;
  state.points += e.type.points;
  state.kills++;
  if (e.isBoss) {
    state.bossBeaten = true;
    for (const r of state.rocks) r.m.visible = false;
    message('Boss defeated. Checkpoint opening.', 2.5);
  }
}

export function fadeEnemy(e, dt) {
  if (e.blink > 0 && (e.blink -= dt) <= 0) paint(e, false);
  if (e.state === 'dying') {
    e.death += dt;
    e.root.rotation.x = -Math.PI / 2 * Math.min(1, e.death / .4) ** 2;
    if (e.death >= 1) hide(e);
  }
}

export function walk(e, dx, dz, speed, dt, stop = 0) {
  const d = Math.hypot(dx, dz);
  const p = e.root.position;
  if (d > .001) {
    const k = Math.min(speed * dt, Math.max(0, d - stop)) / d;
    p.x += dx * k;
    p.z += dz * k;
    e.root.rotation.y = Math.atan2(dx, dz);
  }
  e.phase += dt * (3 + speed);
  const s = Math.sin(e.phase);
  e.torso.position.set(0, .035 * Math.abs(s), 0);
  e.torso.rotation.x = (e.rig.restLean || 0) + (e.isWalker ? .12 : 0);
  if (e.isRunner) e.torso.rotation.x += .28;
  if (e.isGiant) e.torso.rotation.x += .04;
  if (e.head) e.head.rotation.x = (e.isWalker ? .12 : 0) + .04 * s;
  e.arms[0].rotation.x = e.isWalker ? -.72 + .12 * s : e.isRunner ? -.82 + .16 * s : .18 + .16 * s;
  e.arms[1].rotation.x = e.isWalker ? -.82 - .12 * s : e.isRunner ? .48 - .16 * s : .18 - .16 * s;
  const stride = e.isRunner ? .85 : e.isGiant ? .22 : .36;
  e.legs[0].rotation.x = stride * s;
  e.legs[1].rotation.x = -stride * s;
}

export function spawnEnemy(scene) {
  const r = Math.random();
  const typeIndex = r < state.stage.giants ? 2 : r < state.stage.giants + state.stage.runners ? 0 : 1;
  const type = TYPES[typeIndex];
  let e = state.enemies.find((z) => z.state === 'free' && z.typeIndex === typeIndex);
  if (!e && state.enemies.length < 40) {
    e = createEnemy(scene, false, typeIndex);
    state.enemies.push(e);
  }
  if (!e) return;

  const z = Math.max(-state.stage.length + 45, body.position.z - random(70, 110));
  if (z >= body.position.z) return;

  let x = random(-6.5, 6.5);
  const onBridge = state.stageIndex === 1 && -z > state.stage.length * .28 && -z < state.stage.length * .73;
  if (state.sideSpawn && !onBridge) {
    const s = Math.random() < .5 ? -1 : 1;
    let edge = 17;
    for (const t of state.towers) {
      if (!t.gone && Math.sign(t.x) === s && Math.abs(t.z - z) < 6) {
        edge = Math.min(edge, Math.abs(t.x) - t.w / 2 - type.scale / 2);
      }
    }
    x = s * random(9, Math.max(9, edge));
  }
  state.sideSpawn = !state.sideSpawn;
  activate(e, type, x, z);
}

export function updateEnemies(dt, scene) {
  if (!state.bossStarted && -body.position.z < state.stage.length - 125 && (state.spawnClock -= dt) <= 0) {
    spawnEnemy(scene);
    state.spawnClock = random(...state.stage.interval);
  }
  state.crowd = 0;
  for (const e of state.enemies) {
    if (e.state === 'free') continue;
    const p = e.root.position;
    p.addScaledVector(e.push, dt);
    e.push.multiplyScalar(Math.exp(-7 * dt));
    const exclusionZ = -state.stage.length + 5.5;
    p.z = Math.max(p.z, exclusionZ);
    fadeEnemy(e, dt);
    if (e.state !== 'alive') continue;
    if (p.z > body.position.z + 20) {
      hide(e);
      continue;
    }
    const dx = body.position.x - p.x;
    const dz = body.position.z - p.z;
    const d = Math.hypot(dx, dz);
    if (body.position.z < exclusionZ) {
      walk(e, dx, exclusionZ - p.z, e.speed, dt);
      continue;
    }
    if (d < 4.5) state.crowd++;
    if (d > 2.5) {
      e.attack = .10;
      walk(e, dx, dz, e.speed, dt);
    } else {
      if (d > .001) e.root.rotation.y = Math.atan2(dx, dz);
      if ((e.attack -= dt) <= 0) {
        damagePlayer(e.type.damage * state.stage.difficulty);
        e.attack += .8;
        e.swing = .22;
      }
      e.swing = Math.max(0, e.swing - dt);
      const lunge = Math.sin(Math.PI * e.swing / .22);
      e.torso.position.set(0, 0, .22 * lunge);
      e.arms[0].rotation.x = e.isWalker ? -.9 + .35 * lunge : e.isRunner ? -1.05 + .3 * lunge : -.5 + lunge;
      e.arms[1].rotation.x = e.isWalker ? -.85 + .25 * lunge : e.isRunner ? .35 - .25 * lunge : -.2 + .5 * lunge;
      if (state.health <= 0) return;
    }
  }
}
