// Jeep entity module - creates the player jeep, driver, gunner, and turret mount
import { group, box, mesh, material, glow, tire, oct } from '../render.js';
import { state } from '../state.js';

export function person(parent, x, y, z, color) {
  const g = group(parent, x, y, z);
  box(g, color, 0, 0, 0, .52, .7, .38);
  box(g, 0xa8896a, 0, .48, 0, .32, .34, .3);
  return g;
}

export function createJeep(scene) {
  const jeep = group(scene);
  const chassis = box(jeep, 0x49563b, 0, .82, 0, 2.05, .55, 3.9);
  const chassisPaint = chassis.material;
  const hurtPaint = glow(0xff8169);

  box(jeep, 0x536043, 0, 1.19, -1.3, 2, .3, 1.1);
  box(jeep, 0x32392f, 0, 1.12, 1.55, 2, .48, .22);

  const wheels = [];
  for (const x of [-1.04, 1.04]) {
    for (const z of [-1.2, 1.2]) {
      wheels.push(mesh(jeep, tire, material(0x202225), x, .44, z, 1, 1, 1));
    }
  }

  person(jeep, -.48, 1.43, -.45, 0x47533f);
  const gunner = person(jeep, 0, 1.9, .96, 0x47533f);
  for (const x of [-.15, .15]) box(gunner, 0x373e32, x, -.57, 0, .2, .55, .25);

  box(jeep, 0x383d39, 0, 1.56, .38, .15, .98, .15);
  const mount = group(jeep, 0, 2.09, .38);
  const slide = group(mount);
  box(slide, 0x303631, 0, 0, .16, .28, .26, .62);
  const barrel = box(slide, 0x252927, 0, 0, .84, .1, .1, .95);
  const muzzle = group(slide, 0, 0, 1.34);
  const flash = mesh(muzzle, oct, glow(0xffdf88), 0, 0, .12, .16, .16, .32);

  Object.assign(state, {
    jeep,
    chassis,
    chassisPaint,
    hurtPaint,
    wheels,
    gunner,
    mount,
    slide,
    barrel,
    muzzle,
    flash,
  });

  return state.jeep;
}
