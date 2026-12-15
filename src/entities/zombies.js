// Zombie entity module - enemy pooling, animation, combat damage, and AI updates
import { STAGES, TYPES, random } from '../config/constants.js';
import { group, box, mesh, material, glow, cube, sphere, oct } from '../render.js';
import { state, body } from '../state.js';
import { sound } from '../audio.js';
import { message } from '../ui.js';

const white = glow(0xffe9d9);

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

  const shirt = add(torso, sphere, 0x4c5961, 0, 1.05, 0, .39, .46, .29);
  add(torso, sphere, 0x333a43, 0, .68, -.01, .3, .18, .24);
  add(torso, sphere, 0x617078, 0, 1.43, .01, .19, .13, .2);

  const head = group(torso, 0, 1.68, .01);
  add(head, sphere, 0x858c68, 0, 0, .02, .34, .35, .31);
  add(head, sphere, 0x858c68, 0, -.19, .12, .24, .16, .23);
  add(head, sphere, 0x777e5d, 0, .17, .01, .35, .12, .3);
  for (const s of [-1, 1]) {
    add(head, sphere, 0x62694e, s * .14, .04, .29, .12, .13, .06);
    eyes.push(mesh(head, sphere, glow(0xffd66b), s * .13, .04, .34, .06, .06, .035));
  }
  add(head, sphere, 0x43463b, 0, -.13, .31, .18, .07, .035);
  for (const x of [-.055, .055]) {
    add(head, cube, 0xe6d9bb, x, -.13, .34, .035, .035, .025);
  }

  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    const arm = group(torso, s * .36, 1.31, 0);
    add(arm, sphere, 0x788163, 0, -.18, .02, .22, .29, .23);
    add(arm, sphere, 0x858c68, 0, -.42, .16, .17, .25, .18);
    add(arm, sphere, 0x858c68, 0, -.62, .2, .18, .14, .18);
    arms.push(arm);

    const leg = group(visual, s * .15, .73, 0);
    add(leg, sphere, 0x373b40, 0, -.25, 0, .19, .34, .22);
    add(leg, sphere, 0x373b40, 0, -.5, .01, .18, .2, .21);
    add(leg, sphere, 0x252a30, 0, -.65, .08, .22, .12, .32);
    legs.push(leg);
  }

  visual.visible = false;
  return { visual, torso, shirt, head, arms, legs, eyes, parts };
}

function createHumanoid(root, style) {
  const visual = group(root);
  const torso = group(visual);
  const parts = [];
  const eyes = [];
  const add = (parent, geometry, paint, x, y, z, w, h, d, target = true) => {
    const part = mesh(parent, geometry, material(paint), x, y, z, w, h, d);
    if (target) parts.push(part);
    return part;
  };
  const shirt = add(torso, sphere, style.shirt, 0, 1.02, 0, ...style.body);
  add(torso, sphere, style.pants, 0, .68, -.01, .3, .18, .24);

  const head = group(torso, 0, style.headY, .01);
  add(head, sphere, style.skin, 0, 0, .02, ...style.head);
  add(head, sphere, style.skin, 0, -.18, .12, .23, .15, .22);
  for (const s of [-1, 1]) {
    add(head, sphere, style.detail || style.skin, s * .14, .04, .27, .12, .13, .06);
    eyes.push(mesh(head, sphere, glow(0xffd66b), s * .13, .04, .33, .06, .06, .035));
  }
  add(head, sphere, 0x3a3834, 0, -.13, .3, .17, .06, .035);
  for (const x of [-.05, .05]) add(head, cube, 0xe6d9bb, x, -.13, .33, .035, .035, .025);

  const arms = [];
  const legs = [];
  for (const s of [-1, 1]) {
    const arm = group(torso, s * style.shoulder, style.shoulderY || 1.27, 0);
    add(arm, sphere, style.skin, 0, -.14, .02, ...style.arm);
    add(arm, sphere, style.skin, 0, -.39, .13, style.arm[0] * .88, style.arm[1] * .86, style.arm[2] * .9);
    add(arm, sphere, style.skin, 0, -.58, .18, style.fist[0], style.fist[1], style.fist[2]);
    arms.push(arm);

    const leg = group(visual, s * style.legX, .72, 0);
    add(leg, sphere, style.pants, 0, -.22, 0, ...style.leg);
    add(leg, sphere, style.pants, 0, -.49, .01, style.leg[0] * .9, style.leg[1] * .58, style.leg[2]);
    add(leg, sphere, 0x272a2d, 0, -.64, .09, style.boot[0], style.boot[1], style.boot[2]);
    legs.push(leg);
  }

  visual.visible = false;
  return { visual, torso, shirt, head, arms, legs, eyes, parts };
}

function createRunner(root) {
  const rig = createHumanoid(root, {
    shirt: 0x74483d, skin: 0x88a264, detail: 0x71834d, pants: 0x49433e,
    body: [.34, .41, .24], head: [.29, .3, .28], headY: 1.57,
    shoulder: .29, shoulderY: 1.24, arm: [.16, .25, .18],
    fist: [.16, .13, .17], legX: .14, leg: [.17, .33, .2], boot: [.2, .12, .29],
  });
  const tear = box(rig.torso, 0x413b37, -.17, .83, .19, .13, .14, .035);
  rig.parts.push(tear);
  return rig;
}

function createGiant(root) {
  const rig = createHumanoid(root, {
    shirt: 0x494537, skin: 0x858c68, detail: 0x6c7554, pants: 0x373a35,
    body: [.58, .57, .36], head: [.38, .36, .34], headY: 1.65,
    shoulder: .56, shoulderY: 1.32, arm: [.31, .34, .29],
    fist: [.31, .25, .28], legX: .25, leg: [.27, .4, .29], boot: [.31, .16, .38],
  });
  for (const s of [-1, 1]) {
    box(rig.torso, 0x5d5948, s * .35, 1.18, .19, .25, .31, .12);
    box(rig.torso, 0x393a34, s * .36, 1.43, -.08, .3, .25, .22);
  }
  return rig;
}

function createBrute(root) {
  const rig = createHumanoid(root, {
    shirt: 0x785243, skin: 0x98634e, detail: 0x7c4c3f, pants: 0x563e3b,
    body: [.62, .59, .39], head: [.39, .37, .34], headY: 1.7,
    shoulder: .61, shoulderY: 1.38, arm: [.31, .36, .3],
    fist: [.31, .27, .29], legX: .28, leg: [.28, .42, .3], boot: [.32, .16, .39],
  });
  for (const s of [-1, 1]) {
    box(rig.torso, 0x573e5e, s * .36, 1.26, .2, .31, .5, .15);
    mesh(rig.torso, oct, material(0xe4cfaa), s * .5, 1.55, .02, .16, .25, .16);
    mesh(rig.torso, oct, material(0xe4cfaa), s * .43, .48, .3, .09, .18, .09);
  }
  return rig;
}

function createWrecker(root) {
  const rig = createHumanoid(root, {
    shirt: 0x68442e, skin: 0x80614c, detail: 0x634936, pants: 0x443a34,
    body: [.58, .57, .37], head: [.37, .35, .33], headY: 1.65,
    shoulder: .57, shoulderY: 1.34, arm: [.3, .34, .29],
    fist: [.29, .25, .27], legX: .25, leg: [.27, .4, .29], boot: [.31, .16, .38],
  });
  for (const s of [-1, 1]) {
    box(rig.torso, 0x756958, s * .39, 1.36, .16, .33, .28, .2);
    box(rig.torso, 0x756958, s * .28, .94, .2, .17, .13, .12);
  }
  const shield = group(rig.visual, .76, .93, .2);
  box(shield, 0x685346, 0, 0, 0, .14, .84, .62);
  box(shield, 0x88705d, 0, .02, .33, .2, .76, .08);
  for (const y of [-.27, .27]) mesh(shield, sphere, material(0x302b28), 0, y, .38, .055, .055, .035);
  return rig;
}

function createColossus(root) {
  const rig = createHumanoid(root, {
    shirt: 0x4d3b60, skin: 0x655a78, detail: 0x4a415f, pants: 0x37313f,
    body: [.64, .62, .4], head: [.4, .38, .35], headY: 1.72,
    shoulder: .63, shoulderY: 1.4, arm: [.33, .38, .31],
    fist: [.34, .28, .3], legX: .29, leg: [.29, .42, .31], boot: [.33, .17, .4],
  });
  for (const s of [-1, 1]) {
    box(rig.torso, 0x383346, s * .39, 1.42, .18, .35, .38, .2);
    box(rig.torso, 0x393448, s * .19, 1.07, .23, .11, .035, .025);
  }
  const energy = glow(0xb75cff);
  for (const [x, y, z, w, h] of [
    [-.18, 1.31, .26, .23, .035], [.02, 1.27, .26, .28, .035],
    [.16, 1.2, .26, .19, .035], [-.08, 1.08, .26, .18, .03],
  ]) mesh(rig.torso, cube, energy, x, y, z, w, h, .025);
  return rig;
}

export function initBossEyes() {
  state.bossEyes = STAGES.map((s) => glow(s.eyes));
}

export function createEnemy(scene, isBoss = false, typeIndex = 1) {
  if (!state.bossEyes.length) initBossEyes();
  const root = group(scene);
  const rig = isBoss
    ? null
    : [createRunner, createWalker, createGiant][typeIndex](root);
  const bossRigs = isBoss
    ? [createBrute, createWrecker, createColossus].map((build) => build(root))
    : [];
  const rigs = isBoss ? bossRigs : [rig];
  const e = {
    root, rigs, typeIndex, isBoss, isWalker: false, isRunner: false, isGiant: false,
    state: 'free', push: state.previous.clone().set(0, 0, 0),
  };
  for (const character of rigs) {
    character.visual.visible = false;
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
  e.torso.rotation.set(0, 0, 0);
  if (e.head) e.head.rotation.set(0, 0, 0);
  for (const limb of e.arms.concat(e.legs)) limb.rotation.set(0, 0, 0);
  e.shirt.userData.paint = material(type.color);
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
  e.torso.rotation.x = e.isWalker ? .12 : 0;
  if (e.isRunner) e.torso.rotation.x = .28;
  if (e.isGiant) e.torso.rotation.x = .04;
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
    fadeEnemy(e, dt);
    if (e.state !== 'alive') continue;
    if (p.z > body.position.z + 20) {
      hide(e);
      continue;
    }
    const dx = body.position.x - p.x;
    const dz = body.position.z - p.z;
    const d = Math.hypot(dx, dz);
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
