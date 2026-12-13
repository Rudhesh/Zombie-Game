// DOM utility module - queries required elements, injects HUD styles, builds overlay elements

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

dom(document.head, 'style').textContent = `
  [hidden]{display:none!important}
  #hud{z-index:3}
  #finish:not([hidden]){z-index:10;padding:14px}
  #finish section{width:min(720px,100%);max-height:90vh;overflow:auto;
    padding:18px;background:#171b20;border:1px solid #8b7658}
  #finish p{white-space:pre-line}
  #finish button{margin:4px}
  .zz-shop{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
  .zz-card{padding:8px;background:#293038}
  .zz-cross,.zz-bottom,.zz-boss,.zz-title{position:fixed;left:50%;z-index:4;
    transform:translateX(-50%);pointer-events:none;text-align:center}
  .zz-cross{top:50%;transform:translate(-50%,-50%);font:24px monospace;
    color:#fff0b1;text-shadow:0 0 4px #000}
  .zz-bottom{bottom:14px;max-width:98vw}
  .zz-bottom span{display:inline-block;padding:4px 7px;background:#191d21;border:1px solid #777}
  .zz-bottom [aria-current]{background:#f0c275;color:#161616}
  .zz-boss{top:16px;background:#171b20;padding:6px 12px}
  .zz-title{top:37%;background:#171b20;padding:10px;font-size:24px}
  .zz-track{height:8px;width:min(220px,50vw);background:#333}
  .zz-track i{display:block;height:100%;transform-origin:left;transition:transform .15s}
  .zz-damage{position:fixed;inset:0;z-index:2;pointer-events:none;
    background:radial-gradient(ellipse,transparent 42%,#ad160f)}
`;

export const controls = hud.querySelector('small') || dom(hud, 'small');
controls.textContent = 'A/D steer · W boost · S brake · C camera · Esc pause';

export const healthLabel = dom(hud, 'div');
export const healthFill = dom(dom(hud, 'div', '', 'zz-track'), 'i');
export const notice = dom(hud, 'div');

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
