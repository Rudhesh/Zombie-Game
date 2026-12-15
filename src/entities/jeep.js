// Jeep entity module - creates the player jeep, driver, gunner, and turret mount
import { group, box, mesh, material, glow, tire, oct, sphere } from '../render.js';
import { state } from '../state.js';

function rounded(parent, color, x, y, z, w, h, d) {
  return mesh(parent, sphere, material(color), x, y, z, w, h, d);
}

export function person(parent, x, y, z, color) {
  const g = group(parent, x, y, z);
  box(g, color, 0, 0, 0, .52, .7, .38);
  box(g, 0xa8896a, 0, .48, 0, .32, .34, .3);
  return g;
}

function soldier(parent, x, y, z, role) {
  const g = group(parent, x, y, z);
  const front = role === 'driver' ? -1 : 1;
  const uniform = role === 'driver' ? 0x394638 : 0x47533f;

  rounded(g, uniform, 0, .02, 0, .3, .39, .21);
  rounded(g, 0xa8896a, 0, .52, 0, .22, .25, .2);
  rounded(g, 0x9b805f, 0, .04, front * .07, .32, .34, .23);
  box(g, 0x785f45, 0, .03, front * .19, .27, .08, .045);
  for (const xOffset of [-.19, .19]) {
    box(g, 0xa88a62, xOffset, .11, front * .21, .12, .12, .09);
    box(g, 0x6a563f, xOffset, -.02, front * .22, .12, .08, .08);
  }

  rounded(g, 0x4c5a3d, 0, .72, 0, .26, .19, .24);
  rounded(g, 0x66734a, 0, .65, 0, .29, .065, .27);
  box(g, 0x3f4934, 0, .56, front * .16, .055, .2, .045);

  if (role === 'gunner') {
    box(g, 0x313a39, 0, .69, front * .22, .38, .08, .045);
    for (const s of [-1, 1]) {
      rounded(g, 0x64c8d0, s * .09, .69, front * .25, .09, .085, .04);
    }
    box(g, 0xf0c84b, 0, .84, front * .17, .11, .035, .035);
    box(g, 0xf0c84b, 0, .84, front * .17, .035, .11, .035);
    for (const angle of [-Math.PI / 4, Math.PI / 4]) {
      const ray = box(g, 0xf0c84b, 0, .84, front * .17, .035, .11, .035);
      ray.rotation.z = angle;
    }
    for (let i = 0; i < 6; i++) {
      rounded(g, 0xc49b4f, -.16 + i * .064, .28 - i * .045, front * .23, .025, .04, .025);
    }
  } else {
    for (const s of [-1, 1]) {
      rounded(g, 0x353c32, s * .25, .57, 0, .08, .12, .1);
      box(g, 0x333832, s * .25, .49, front * .17, .045, .045, .14);
    }
    box(g, 0x3c4038, -.2, .46, front * .22, .16, .035, .035);
  }

  for (const s of [-1, 1]) {
    rounded(g, uniform, s * .29, .15, 0, .16, .2, .17);
    rounded(g, 0xa8896a, s * .31, .12, front * (role === 'gunner' ? .4 : .34), .12, .12, .13);
  }

  for (const s of [-1, 1]) {
    if (role === 'driver') {
      rounded(g, uniform, s * .15, -.29, -.17, .18, .16, .29);
      rounded(g, uniform, s * .15, -.37, -.38, .16, .16, .22);
      rounded(g, 0x252a25, s * .15, -.42, -.5, .18, .13, .24);
    } else {
      rounded(g, uniform, s * .15, -.34, 0, .17, .3, .18);
      rounded(g, 0x252a25, s * .15, -.57, .05, .18, .13, .27);
    }
  }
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

  soldier(jeep, -.48, 1.43, -.45, 'driver');
  const gunner = soldier(jeep, 0, 1.9, .96, 'gunner');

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
