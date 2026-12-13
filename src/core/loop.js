// Core game loop module - fixed-timestep simulation + interpolated rendering
import { STEP, clamp, lerp } from '../config/constants.js';
import { notice } from '../dom.js';
import { state, body } from '../state.js';
import { renderer, camera, scene, sun } from './renderer.js';
import { updateCamera } from './camera.js';
import { tick } from '../systems/update.js';
import { updateEffects, updateWeapons } from '../combat.js';
import { updateHud } from '../ui.js';

function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - state.last) / 1000, 0, .08);
  state.last = now;

  const x = state.jeep.position.x;
  const z = state.jeep.position.z;

  if (state.mode === 'play') {
    state.accumulator += dt;
    while (state.accumulator >= STEP && state.mode === 'play') {
      tick();
      state.accumulator -= STEP;
    }
  }

  const alpha = state.mode === 'play' || state.mode === 'pause'
    ? clamp(state.accumulator / STEP, 0, 1)
    : 1;

  state.jeep.position.set(
    lerp(state.previous.x, body.position.x, alpha),
    0,
    lerp(state.previous.z, body.position.z, alpha)
  );
  state.baseCamera.x += state.jeep.position.x - x;
  state.baseCamera.z += state.jeep.position.z - z;
  state.focus.x += state.jeep.position.x - x;
  state.focus.z += state.jeep.position.z - z;

  if (state.mode === 'play') {
    updateEffects(dt);
    state.titleClock = Math.max(0, state.titleClock - dt);
    if (state.noteClock > 0 && (state.noteClock -= dt) <= 0) notice.textContent = '';
  }

  updateCamera(state.mode === 'pause' ? 0 : dt);
  if (state.mode === 'play') updateWeapons(dt, camera);
  updateHud();

  // Update sun shadow camera to follow jeep
  if (state.mode === 'play' && state.jeep) {
    const jeepPos = state.jeep.position;
    sun.shadow.camera.position.set(jeepPos.x + 20, 35, jeepPos.z - 20);
    sun.shadow.camera.updateProjectionMatrix();
  }

  renderer.render(scene, camera);
}

export function startLoop() {
  state.last = performance.now();
  requestAnimationFrame(frame);
}
