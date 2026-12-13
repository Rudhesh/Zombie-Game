// Pickup entity module - collectible medical, ammo, and missile crates
import { PICKUPS, random } from '../config/constants.js';
import { group, box, mesh, glow, cube } from '../render.js';
import { state, body, maxHealth, magazine, capacity } from '../state.js';
import { sound } from '../audio.js';
import { message } from '../ui.js';

export function createCrates(scene) {
  const pickMaterials = {
    med: glow(0x60ff99),
    ammo: glow(0xffcf68),
    missile: glow(0xff5349),
  };
  state.pickMaterials = pickMaterials;

  state.crates = Object.keys(PICKUPS).flatMap((kind) =>
    Array.from({ length: 3 }, () => {
      const g = group(scene);
      const color = { med: 0x246440, ammo: 0x756134, missile: 0x842820 }[kind];
      box(g, color, 0, 0, 0, 1.15, .8, 1);
      mesh(g, cube, pickMaterials[kind], 0, .42, 0, .28, .05, .88);
      for (const z of [-.51, .51]) {
        mesh(g, cube, pickMaterials[kind], 0, 0, z, .65, .14, .04);
        if (kind === 'med') mesh(g, cube, pickMaterials[kind], 0, 0, z, .15, .6, .04);
      }
      g.visible = false;
      return { g, kind };
    })
  );

  return state.crates;
}

export function updatePickups(dt) {
  for (const kind of Object.keys(PICKUPS)) {
    if ((state.pickClock[kind] -= dt) > 0) continue;
    state.pickClock[kind] = random(...PICKUPS[kind]);
    const z = body.position.z - 65;
    const c = state.crates.find((p) => p.kind === kind && !p.g.visible);
    if (!c || z < -state.stage.length + 50) continue;

    let x = random(-5.8, 5.8);
    for (const o of state.crates) {
      if (o.g.visible && Math.abs(o.g.position.z - z) < 3 && Math.abs(o.g.position.x - x) < 3) {
        x = o.g.position.x > 0 ? -4 : 4;
      }
    }
    c.g.position.set(x, .62, z);
    c.g.visible = true;
  }

  for (const c of state.crates) {
    if (!c.g.visible) continue;
    const p = c.g.position;
    p.y = .62 + .12 * Math.sin(state.elapsed * 3);
    c.g.rotation.y += .75 * dt;
    if (p.z > body.position.z + 12) {
      c.g.visible = false;
      continue;
    }
    if (Math.hypot(p.x - body.position.x, p.z - body.position.z) > 1.65) continue;

    if (c.kind === 'med') {
      state.health = Math.min(maxHealth(), state.health + 20);
      message('Medical crate collected');
    } else if (c.kind === 'missile') {
      const s = state.ammo[3];
      if (s.rounds === 0 && !s.reload) s.rounds = 1;
      else s.reserve = Math.min(capacity(3), s.reserve + 1);
      message('Missile crate collected');
    } else {
      for (let i = 0; i < 3; i++) {
        const s = state.ammo[i];
        if (state.selected === i) {
          s.rounds = magazine(i);
          s.reserve = capacity(i);
          s.reload = 0;
        } else {
          s.reserve = Math.min(capacity(i), s.reserve + Math.ceil(magazine(i) / 4));
        }
      }
      message(state.selected === 3 ? 'Standard ammo added. Missiles unchanged.' : 'Ammo crate collected');
    }
    c.g.visible = false;
    sound('pickup');
  }
}
