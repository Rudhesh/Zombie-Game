// UI module - HUD updates, notices, mode/input helpers, and screen/button builders
import { WEAPONS, clamp } from './config/constants.js';
import {
  canvas, panel, readout, healthLabel, healthFill, notice,
  cross, damageOverlay, bar, bossHud, bossLabel, bossFill,
  titleCard, reducedMotion, dom,
} from './dom.js';
import { state, maxHealth, magazine } from './state.js';
import { stopSounds } from './audio.js';

export function message(text, time = 1.8) {
  notice.textContent = text;
  state.noteClock = time;
}

export function clearInput() {
  state.keys.clear();
  state.firing = state.tapped = state.zoom = false;
}

export function setMode(next) {
  state.mode = next;
  clearInput();
  if (state.laser) state.laser.m.visible = false;
  if (next !== 'play') stopSounds();
}

export function screen(title, text) {
  panel.replaceChildren();
  const section = dom(panel, 'section', '', 'zz-screen');
  dom(section, 'h1', title);
  dom(section, 'p', text);
  panel.hidden = false;
  canvas.style.cursor = 'default';
  return section;
}

export function button(parent, label, action) {
  const b = dom(parent, 'button', label);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}

export function updateHud() {
  const s = state.ammo[state.selected];
  const distance = Math.max(0, Math.ceil(state.stage.length + state.jeep.position.z));
  const info = s.reload > 0
    ? `Reloading ${s.reload.toFixed(1)} s`
    : `${s.rounds}/${magazine(state.selected)} + ${s.reserve}`;
  readout.textContent =
    `Stage ${state.stageIndex + 1}/3 · ${['Chase', 'Top-down', 'Gunner'][state.view]} · ` +
    `${Math.round(state.speed * 3.6)} km/h · ${distance} m | ${WEAPONS[state.selected].name}: ${info} | ` +
    `Score ${state.score} · Kills ${state.kills} · Points ${state.points}`;

  const fraction = state.health / maxHealth();
  healthLabel.textContent = `Health ${Math.ceil(state.health)}/${maxHealth()}${fraction < .3 ? ' · LOW' : ''}`;
  healthFill.style.transform = `scaleX(${fraction})`;
  healthLabel.style.color = fraction < .3 ? '#ef6a60' : '#f0bf67';
  healthFill.style.background = fraction < .3 ? '#ef534d' : fraction < .6 ? '#e38a43' : '#d89c49';

  const pulse = state.mode === 'play' && fraction < .3
    ? (reducedMotion ? .17 : .18 + .1 * Math.sin(state.elapsed * 5))
    : 0;
  damageOverlay.style.opacity = String(Math.max(.8 * state.hurt / .24, pulse));

  state.chassis.material = state.hurt > .14 ? state.hurtPaint : state.chassisPaint;
  cross.hidden = state.mode !== 'play' || !state.inside;
  bar.hidden = state.mode !== 'play';

  bossHud.hidden = state.mode !== 'play' || state.boss.state !== 'alive';
  if (!bossHud.hidden) {
    bossLabel.textContent = `${state.stage.boss} · ${Math.ceil(state.boss.hp)}/${state.stage.hp}`;
    bossFill.style.transform = `scaleX(${state.boss.hp / state.stage.hp})`;
  }

  titleCard.hidden = state.mode !== 'play' || state.titleClock <= 0;
  titleCard.style.opacity = String(clamp(state.titleClock / .65, 0, 1));
}
