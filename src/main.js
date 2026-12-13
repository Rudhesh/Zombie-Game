// Main entry point - wires entities, effects, input handling, and game loop
import './style.css';
import { canvas, cross } from './dom.js';
import { state } from './state.js';
import { scene } from './core/renderer.js';
import { startLoop } from './core/loop.js';
import { enableAudio } from './audio.js';
import { createJeep, createBoss, createCrates } from './entities/index.js';
import { createEffects, equip, reload } from './combat.js';
import { resetStage } from './systems/stages.js';
import { mainMenu, pause, resume, clearInput } from './ui/index.js';

createJeep(scene);
createEffects(scene);
createBoss(scene);
createCrates(scene);

function setPointer(e) {
  const r = canvas.getBoundingClientRect();
  state.pointer.set(
    2 * (e.clientX - r.left) / r.width - 1,
    1 - 2 * (e.clientY - r.top) / r.height
  );
  cross.style.left = `${e.clientX}px`;
  cross.style.top = `${e.clientY}px`;
}

canvas.style.touchAction = 'none';
canvas.addEventListener('pointermove', (e) => {
  state.inside = true;
  setPointer(e);
});

canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'play') return;
  state.inside = true;
  setPointer(e);
  if (e.button === 0) {
    enableAudio();
    state.firing = true;
    state.tapped = !state.ammo[state.selected].reload;
  }
  if (e.button === 2) state.zoom = state.selected === 2;
});

canvas.addEventListener('pointerleave', () => {
  state.inside = false;
  state.firing = state.tapped = state.zoom = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('wheel', (e) => {
  if (state.mode !== 'play' || !e.deltaY) return;
  e.preventDefault();
  equip(state.selected + Math.sign(e.deltaY));
}, { passive: false });

addEventListener('pointerup', (e) => {
  if (e.button === 0) state.firing = false;
  if (e.button === 2) state.zoom = false;
});

addEventListener('pointercancel', clearInput);
addEventListener('blur', clearInput);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'play') pause();
  state.last = performance.now();
});

addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) {
    if (state.mode === 'play') pause();
    else if (state.mode === 'pause') resume();
    return;
  }
  if (state.mode !== 'play') return;
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') e.preventDefault();
  state.keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'KeyC') state.view = (state.view + 1) % 3;
  if (e.code === 'KeyR') reload();
  if (/^Digit[1-4]$/.test(e.code)) equip(Number(e.code.slice(-1)) - 1);
});

addEventListener('keyup', (e) => state.keys.delete(e.code));

resetStage(0);
mainMenu();
startLoop();
