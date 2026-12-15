// Systems/stages module - stage reset and stage entry orchestration
import { STAGES, PICKUPS, random } from '../config/constants.js';
import { canvas, panel, notice, cross, titleCard } from '../dom.js';
import { state, body, maxHealth, magazine, capacity } from '../state.js';
import { scene, sun, camera } from '../core/renderer.js';
import { updateCamera } from '../core/camera.js';
import { buildStage } from '../world/destruction.js';
import { hide } from '../entities/zombies.js';
import { meshes, hits } from '../targets.js';
import { equip, updateAim } from '../combat.js';
import { setMode, updateHud } from '../ui.js';

export function resetStage(i) {
  state.stageIndex = i;
  state.stage = STAGES[i];
  buildStage(scene, sun);

  for (const e of state.enemies) hide(e);
  hide(state.boss);
  state.bossStarted = state.bossBeaten = false;
  for (const c of state.crates) c.g.visible = false;
  for (const list of [state.debris, state.missiles, state.rocks, state.smoke, state.fire, state.beams]) {
    for (const p of list) p.m.visible = false;
  }

  state.flash.visible = state.laser.m.visible = false;
  state.fpFlash.visible = false;
  meshes.length = hits.length = 0;

  state.health = maxHealth();
  state.speed = 18;
  state.lateral = state.crowd = state.slowed = state.hurt = 0;
  state.spawnClock = state.noteClock = state.elapsed = state.recoil = state.shake = state.flashClock = 0;
  state.view = state.accumulator = 0;
  state.slide.position.z = 0;
  state.fpSlide.position.z = 0;
  state.sideSpawn = Math.random() < .5;
  notice.textContent = '';

  for (const name of Object.keys(PICKUPS)) state.pickClock[name] = random(...PICKUPS[name]);
  state.ammo.forEach((s, j) =>
    Object.assign(s, {
      rounds: j === 3 ? 0 : magazine(j),
      reserve: j === 3 ? 0 : capacity(j),
      reload: 0,
      wait: 0,
    })
  );

  equip(0);
  body.position.set(0, .65, 0);
  body.velocity.setZero();
  state.previous.set(0, 0, 0);
  state.jeep.position.set(0, 0, 0);
  for (const w of state.wheels) w.rotation.x = 0;

  state.pointer.set(0, 0);
  cross.style.left = cross.style.top = '50%';
  state.inside = true;
  titleCard.textContent = `Stage ${i + 1}: ${state.stage.name}`;
  state.titleClock = 2.5;

  updateCamera(0, true);
  updateAim(camera);
  updateHud();
}

export function enterStage(i) {
  state.checkpoint = [state.score, state.points, state.kills];
  setMode('play');
  resetStage(i);
  panel.hidden = true;
  canvas.style.cursor = 'none';
  state.last = performance.now();
}
