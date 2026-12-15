// UI screens module - main menu, pause, upgrade shop, stage complete, and fail overlays
import { STAGES, UPGRADES, clamp } from '../config/constants.js';
import { canvas, panel, dom } from '../dom.js';
import { state, body } from '../state.js';
import { enableAudio } from '../audio.js';
import { setMode, screen, button } from '../ui.js';
import { enterStage } from '../systems/stages.js';

export function mainMenu() {
  setMode('menu');
  const section = screen(
    'Zombie Jeep Shooter',
    'Reach three checkpoints and rescue the survivors.\n' +
      'A/D or ←/→ steer · W boost · S brake · C camera · Esc pause\n' +
      'Mouse aim · Left click fire · R reload · 1–4 or wheel switch · Right click sniper zoom'
  );
  button(section, 'Start', () => {
    enableAudio();
    state.upgrades.fill(0);
    state.score = state.points = state.kills = 0;
    enterStage(0);
  }).focus();
}

export function resume() {
  setMode('play');
  panel.hidden = true;
  canvas.style.cursor = 'none';
  state.last = performance.now();
}

export function retry() {
  [state.score, state.points, state.kills] = state.checkpoint;
  enterStage(state.stageIndex);
}

export function pause() {
  setMode('pause');
  const section = screen('Paused', state.stage.name);
  button(section, 'Resume', resume).focus();
  button(section, 'Restart Stage', retry);
  button(section, 'Main Menu', mainMenu);
}

export function finishStage() {
  if (state.stageIndex === STAGES.length - 1) {
    setMode('complete');
    const section = screen(
      'Mission Complete',
      `The survivors were saved.\nScore ${state.score} · Kills ${state.kills}`
    );
    button(section, 'Main Menu', mainMenu).focus();
    return;
  }

  setMode('shop');
  const section = screen(
    'Checkpoint Secured',
    `${state.stage.name} complete. The survivors here are safe.`
  );
  const wallet = dom(section, 'div', '', 'zz-wallet');
  const grid = dom(section, 'div', '', 'zz-shop');
  const next = button(section, 'Continue', () => enterStage(state.stageIndex + 1));

  function refresh() {
    wallet.textContent = `Spendable points: ${state.points} · Total score: ${state.score}`;
    grid.replaceChildren();
    return UPGRADES.map(([name, detail, costs], i) => {
      const card = dom(grid, 'div', '', 'zz-card');
      dom(card, 'strong', name);
      const cost = costs[state.upgrades[i]];
      dom(card, 'div', `Level ${state.upgrades[i]}/${costs.length}. ${detail}.`);
      const buy = button(card, cost === undefined ? 'Maxed' : `Buy · ${cost} points`, () => {
        if (cost === undefined || state.points < cost) return;
        state.points -= cost;
        state.upgrades[i]++;
        const fresh = refresh()[i];
        (fresh.disabled ? next : fresh).focus();
      });
      buy.disabled = cost === undefined || state.points < cost;
      return buy;
    });
  }

  refresh();
  next.focus();
}

export function fail() {
  setMode('failed');
  const distance = clamp(Math.floor(-body.position.z), 0, state.stage.length);
  const section = screen(
    'Mission Failed',
    `${state.stage.name} · ${distance}/${state.stage.length} m\n` +
      `Score ${state.score} · Kills ${state.kills}\nRetry keeps purchased upgrades and resets this attempt’s earnings.`
  );
  button(section, 'Retry Stage', retry).focus();
  button(section, 'Main Menu', mainMenu);
}
