// Zombie entity module - enemy pooling, animation, combat damage, and AI updates
import { STAGES, TYPES, random } from '../config/constants.js';
import { group, box, mesh, material, glow, cube } from '../render.js';
import { state, body } from '../state.js';
import { sound } from '../audio.js';
import { message } from '../ui.js';

const white = glow(0xffe9d9);

export function initBossEyes() {
  state.bossEyes = STAGES.map((s) => glow(s.eyes));
}

export function createEnemy(scene, isBoss = false) {
  if (!state.bossEyes.length) initBossEyes();
  const root = group(scene);
  const torso = group(root);
  const shirt = box(torso, 0x4c5961, 0, 1.04, 0, .55, .57, .34);
  box(torso, 0x858c68, 0, 1.52, .02, .35, .38, .33);
  const arms = [];
  const legs = [];
  const eyes = [];
  const parts = [];

  for (const s of [-1, 1]) {
    const a = group(torso, s * .34, 1.23, 0);
    const l = group(root, s * .15, .8, 0);
    box(a, 0x788163, 0, -.04, .25, .17, .17, .58);
    box(l, 0x373b36, 0, -.39, 0, .21, .78, .24);
    arms.push(a);
    legs.push(l);
    if (isBoss) eyes.push(mesh(torso, cube, state.bossEyes[0], s * .08, 1.56, .19, .065, .05, .035));
  }

  const e = { root, torso, shirt, arms, legs, eyes, parts, isBoss, state: 'free', push: state.previous.clone().set(0, 0, 0) };
  root.traverse((m) => {
    if (!m.isMesh || eyes.includes(m)) return;
    m.userData.target = e;
    m.userData.paint = m.material;
    parts.push(m);
  });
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
  e.root.position.set(x, 0, z);
  e.root.rotation.set(0, 0, 0);
  e.root.scale.setScalar(type.scale);
  e.torso.position.set(0, 0, 0);
  e.torso.rotation.set(0, 0, 0);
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
  e.torso.rotation.x = 0;
  e.arms[0].rotation.x = .18 + .16 * s;
  e.arms[1].rotation.x = .18 - .16 * s;
  e.legs[0].rotation.x = .36 * s;
  e.legs[1].rotation.x = -.36 * s;
}

export function spawnEnemy(scene) {
  let e = state.enemies.find((z) => z.state === 'free');
  if (!e && state.enemies.length < 40) {
    e = createEnemy(scene);
    state.enemies.push(e);
  }
  if (!e) return;

  const r = Math.random();
  const type = TYPES[r < state.stage.giants ? 2 : r < state.stage.giants + state.stage.runners ? 0 : 1];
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
      e.arms[0].rotation.x = -.5 + lunge;
      e.arms[1].rotation.x = -.2 + .5 * lunge;
      if (state.health <= 0) return;
    }
  }
}
