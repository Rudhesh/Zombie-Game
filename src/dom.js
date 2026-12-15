// DOM utility module - queries required elements and builds overlay elements

const $ = (s) => document.querySelector(s);

export const canvas = $('#game');
export const hud = $('#hud');
export const readout = $('#readout');
export const panel = $('#finish');

if (!canvas || !hud || !readout || !panel) {
  throw new Error('index.html needs #game, #hud, #readout and #finish.');
}

export function dom(parent, tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  parent.appendChild(node);
  return node;
}

export const controls = hud.querySelector('small') || dom(hud, 'small');
controls.classList.add('zz-controls');
controls.textContent = 'A/D steer · W boost · S brake · C camera · Esc pause';

export const healthLabel = dom(hud, 'div', '', 'zz-health');
export const healthFill = dom(dom(hud, 'div', '', 'zz-track'), 'i');
export const notice = dom(hud, 'div', '', 'zz-notice');

export const cross = dom(document.body, 'div', '+', 'zz-cross');
export const damageOverlay = dom(document.body, 'div', '', 'zz-damage');
export const bar = dom(document.body, 'div', '', 'zz-bottom');
export const slots = ['MG', 'Shotgun', 'Sniper', 'Missile'].map((name, i) =>
  dom(bar, 'span', `${i + 1} ${name}`)
);

export const bossHud = dom(document.body, 'div', '', 'zz-boss');
export const bossLabel = dom(bossHud, 'div');
export const bossFill = dom(dom(bossHud, 'div', '', 'zz-track'), 'i');
bossFill.style.background = '#eb6151';

export const titleCard = dom(document.body, 'div', '', 'zz-title');
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
