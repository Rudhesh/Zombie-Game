// Systems update module - fixed-timestep simulation step
import { STEP, EDGE, clamp, smooth } from '../config/constants.js';
import { state, world, body, maxHealth, arena } from '../state.js';
import { scene } from '../core/renderer.js';
import { updateEnemies, damagePlayer } from '../entities/zombies.js';
import { updateBoss, updateRocks } from '../entities/bosses.js';
import { updatePickups } from '../entities/pickups.js';
import { message } from '../ui.js';
import { finishStage, fail } from '../ui/screens.js';

export function tick() {
  state.previous.set(body.position.x, 0, body.position.z);
  const steer =
    Number(state.keys.has('KeyD') || state.keys.has('ArrowRight')) -
    Number(state.keys.has('KeyA') || state.keys.has('ArrowLeft'));

  let desired = state.keys.has('KeyS') ? 6 : state.keys.has('KeyW') ? 32 : 18;
  desired *= 1 - Math.min(.32, .065 * state.crowd);
  if (state.health < maxHealth() * .3) desired *= .88;
  if (state.slowed > 0) desired *= .55;
  if (!state.bossBeaten) {
    const gap = body.position.z - arena();
    if (gap < 55) desired = Math.min(desired, Math.max(0, gap * .8 + 2));
  }

  state.speed = smooth(state.speed, desired, 2.5, STEP);
  state.lateral = smooth(state.lateral, steer * 7.5, 8, STEP);
  body.velocity.set(state.lateral, 0, -state.speed);
  world.step(STEP);

  body.position.x = clamp(body.position.x, -EDGE, EDGE);
  if (!state.bossBeaten && body.position.z <= arena()) {
    body.position.z = arena();
    body.velocity.z = state.speed = 0;
  }
  body.position.z = Math.max(-state.stage.length, body.position.z);

  state.elapsed += STEP;
  state.hurt = Math.max(0, state.hurt - STEP);
  state.slowed = Math.max(0, state.slowed - STEP);

  for (const o of state.obstacles) {
    if (
      o.used ||
      Math.abs(body.position.z - o.z) > 2.7 ||
      Math.abs(body.position.x - o.x) > o.half + .85
    ) {
      continue;
    }
    o.used = true;
    state.slowed = 1.35;
    state.speed *= .65;
    damagePlayer(7 * state.stage.difficulty);
    message('Obstacle hit. Speed reduced.');
  }

  if (state.health > 0) updateEnemies(STEP, scene);
  if (state.health > 0) updateBoss(STEP);
  if (state.health > 0) updateRocks(STEP);
  if (state.health <= 0) {
    fail();
    return;
  }

  updatePickups(STEP);
  if (state.bossBeaten) state.gate.position.y = Math.min(6, state.gate.position.y + STEP * 5);
  state.survivors.forEach((arm, i) => {
    arm.rotation.z = -.38 + .55 * Math.sin(state.elapsed * 6 + i);
  });

  if (state.bossBeaten && body.position.z <= -state.stage.length) {
    finishStage();
    return;
  }

  for (const w of state.wheels) w.rotation.x -= state.speed * STEP / .44;
}
