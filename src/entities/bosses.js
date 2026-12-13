// Boss entity module - boss creation, attack phases, and thrown rock projectiles
import { take } from '../render.js';
import { state, body, arena } from '../state.js';
import { sound } from '../audio.js';
import { message } from '../ui.js';
import { createEnemy, activate, fadeEnemy, walk, damagePlayer, initBossEyes } from './zombies.js';

export function createBoss(scene) {
  initBossEyes();
  state.boss = createEnemy(scene, true);
  return state.boss;
}

export function launchRock(p) {
  const r = state.rocks.find((e) => !e.m.visible);
  if (!r) return;
  const flight = .75;
  r.m.position.set(p.x, 3.1, p.z + 1);
  r.v.set(
    (state.boss.lockX - r.m.position.x) / flight,
    (.8 - r.m.position.y) / flight + 5 * flight,
    (body.position.z - r.m.position.z) / flight
  );
  r.m.scale.setScalar(.75);
  r.life = 1.05;
  r.m.visible = true;
}

function puffSmoke(p, size, life) {
  const e = take(state.smoke);
  e.m.position.copy(p);
  e.m.scale.setScalar(size);
  e.m.material.opacity = .4;
  e.life = e.total = life;
  e.size = size;
  e.m.visible = true;
}

export function updateBoss(dt) {
  const boss = state.boss;
  if (!state.bossStarted && body.position.z <= -state.stage.length + 92) {
    state.bossStarted = true;
    activate(
      boss,
      {
        hp: state.stage.hp,
        scale: 3 + state.stageIndex * .45,
        speed: 3,
        points: 150 + state.stageIndex * 75,
        color: state.stage.color,
      },
      0,
      -state.stage.length + 17
    );
    boss.action = 'wait';
    boss.timer = 1.5;
    for (const e of boss.eyes) e.material = state.bossEyes[state.stageIndex];
    message(`${state.stage.boss} blocks the checkpoint.`, 2.5);
  }

  if (!state.bossStarted) return;
  fadeEnemy(boss, dt);
  if (boss.state !== 'alive' || body.position.z > arena() + .5) return;

  const p = boss.root.position;
  const dx = body.position.x - p.x;
  const dz = body.position.z - p.z;
  const d = Math.hypot(dx, dz);
  if (d > .001) boss.root.rotation.y = Math.atan2(dx, dz);

  boss.timer -= dt;
  if (boss.action === 'wait') {
    if (state.stageIndex === 2) walk(boss, dx, dz, 4, dt, 7);
    if (boss.timer > 0) return;
    boss.lockX = body.position.x;
    boss.action = 'windup';
    boss.timer = .8;
    message(
      ['Charge incoming. Steer sideways.', 'Debris incoming. Change lanes.', 'Ground slam incoming. Move away.'][
        state.stageIndex
      ],
      1.1
    );
  } else if (boss.action === 'windup') {
    for (const a of boss.arms) a.rotation.x = -1.25;
    if (boss.timer > 0) return;
    for (const a of boss.arms) a.rotation.x = .25;
    if (state.stageIndex === 0) {
      boss.action = 'charge';
      boss.timer = 1.5;
      boss.hit = false;
      return;
    }
    if (state.stageIndex === 1) {
      launchRock(p);
    } else {
      puffSmoke(p, 1.2, .6);
      state.shake = .16;
      sound('boom');
      if (d < 8.2) damagePlayer(20 * state.stage.difficulty);
      for (const e of state.enemies) {
        if (e.state === 'alive' && e.root.position.distanceToSquared(p) < 81) {
          e.push.subVectors(e.root.position, p).setY(0).normalize().multiplyScalar(12);
        }
      }
    }
    boss.action = 'wait';
    boss.timer = 2.3;
  } else if (boss.action === 'charge') {
    walk(boss, boss.lockX - p.x, arena() + .5 - p.z, 18, dt);
    if (!boss.hit && Math.hypot(body.position.x - p.x, body.position.z - p.z) < 3.1) {
      boss.hit = true;
      damagePlayer(18);
    }
    if (boss.timer <= 0) {
      boss.action = 'retreat';
      boss.timer = 2.1;
    }
  } else {
    walk(boss, -p.x, -state.stage.length + 17 - p.z, 12, dt);
    if (boss.timer <= 0) {
      boss.action = 'wait';
      boss.timer = 1.2;
    }
  }
}

export function updateRocks(dt) {
  for (const r of state.rocks) {
    if (!r.m.visible) continue;
    const p = r.m.position;
    r.v.y -= 10 * dt;
    p.addScaledVector(r.v, dt);
    r.m.rotation.x += 4 * dt;
    r.life -= dt;
    if (Math.abs(p.z - body.position.z) < 2 && Math.abs(p.x - body.position.x) < 1.5 && p.y < 2.7 && p.y >= 0) {
      damagePlayer(16 * state.stage.difficulty);
      r.m.visible = false;
    } else if (r.life <= 0 || p.y < 0) {
      r.m.visible = false;
    }
  }
}
