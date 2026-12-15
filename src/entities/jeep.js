// Jeep entity module - creates the player jeep, driver, gunner, and turret mount
import * as THREE from 'three';
import { group, box, mesh, material, glow, tire, oct, sphere, cube, limb, limbGeometry, torsoGeometry } from '../render.js';
import { state } from '../state.js';
import { V } from '../config/constants.js';

const wheelArch = new THREE.TorusGeometry(.56, .075, 6, 12, Math.PI);
wheelArch.rotateY(Math.PI / 2);

function rounded(parent, color, x, y, z, w, h, d) {
  return mesh(parent, sphere, material(color, .76, .02), x, y, z, w, h, d);
}

function metalBox(parent, color, x, y, z, w, h, d) {
  return mesh(parent, cube, material(color, .42, .55), x, y, z, w, h, d);
}

function soldierLimb(parent, start, end, radius, color) {
  return limb(parent, V(...start), V(...end), radius, material(color, .84, .01));
}

export function person(parent, x, y, z, color) {
  const g = group(parent, x, y, z);
  box(g, color, 0, 0, 0, .52, .7, .38);
  box(g, 0xa8896a, 0, .48, 0, .32, .34, .3);
  return g;
}

function soldier(parent, x, y, z, role) {
  const g = group(parent, x, y, z);
  const front = -1;
  const uniform = role === 'driver' ? 0x394638 : 0x47533f;
  if (role === 'gunner') g.rotation.x = -.08;

  mesh(g, torsoGeometry, material(uniform, .84), 0, .04, 0, .54, .67, .34);
  mesh(g, limbGeometry, material(uniform), 0, -.22, 0, .43, .22, .33);
  soldierLimb(g, [0, .22, 0], [0, .39, 0], .065, 0xa8896a);

  rounded(g, 0xa8896a, 0, .52, 0, .15, .17, .13);
  for (const s of [-1, 1]) {
    rounded(g, 0x332f2b, s * .065, .54, front * .12, .023, .025, .02);
    rounded(g, 0x25231f, s * .065, .54, front * .14, .012, .015, .01);
    rounded(g, 0xa8896a, s * .15, .52, 0, .03, .04, .035);
    const chinStrap = box(g, 0x414838, s * .13, .45, front * .07, .025, .15, .025);
    chinStrap.rotation.z = s * .22;
  }
  rounded(g, 0x9b805f, 0, .1, front * .18, .17, .14, .08);
  box(g, 0x785f45, 0, -.15, front * .16, .43, .06, .08);
  box(g, 0x596341, 0, .1, .17, .34, .27, .09);
  for (const yBand of [-.01, .09, .19]) {
    box(g, 0x424c35, 0, yBand, .22, .31, .035, .025);
  }

  for (const s of [-1, 1]) {
    const strap = box(g, 0x766047, s * .11, .1, front * .24, .035, .29, .025);
    strap.rotation.z = s * -.12;
    box(g, 0x596341, s * .22, .25, 0, .16, .14, .18);
    box(g, 0x70583f, s * .15, .0, front * .24, .09, .11, .055);
  }
  for (const xOffset of [-.14, 0, .14]) {
    box(g, 0x88734f, xOffset, -.01, front * .25, .09, .11, .05);
    box(g, 0x6a563f, xOffset, -.08, front * .24, .085, .035, .045);
  }

  rounded(g, 0x4c5a3d, 0, .69, .01, .18, .14, .17);
  rounded(g, 0x66734a, 0, .62, .01, .2, .045, .19);
  box(g, 0x3f4934, 0, .57, front * .12, .035, .14, .025);

  if (role === 'gunner') {
    box(g, 0x313a39, 0, .69, front * .18, .31, .045, .025);
    for (const s of [-1, 1]) {
      box(g, 0x64c8d0, s * .075, .69, front * .2, .065, .05, .025);
    }
    box(g, 0xf0c84b, 0, .83, front * .1, .08, .025, .02);
    box(g, 0xf0c84b, 0, .83, front * .1, .025, .08, .02);
    for (let i = 0; i < 6; i++) {
      box(g, 0xc49b4f, -.14 + i * .056, .28 - i * .035, front * .21, .025, .04, .025);
    }
  } else {
    for (const s of [-1, 1]) {
      box(g, 0x353c32, s * .16, .55, 0, .04, .08, .06);
      box(g, 0x333832, s * .16, .48, front * .12, .025, .025, .08);
    }
    box(g, 0x3c4038, -.13, .46, front * .14, .09, .02, .02);
  }

  for (const s of [-1, 1]) {
    const shoulder = [s * .23, .25, 0];
    const elbow = role === 'gunner' ? [s * .19, .38, -.16] : [s * .18, .1, -.17];
    const wrist = role === 'gunner' ? [s * .12, .34, -.37] : [s * .09, .16, -.45];
    soldierLimb(g, shoulder, elbow, .075, uniform);
    box(g, 0x4d573d, elbow[0], elbow[1], elbow[2], .14, .1, .13);
    soldierLimb(g, elbow, wrist, .06, uniform);
    soldierLimb(g, wrist, [wrist[0], wrist[1], wrist[2] - .07], .055, 0x292d28);
    box(g, 0x292d28, wrist[0], wrist[1], wrist[2] - .095, .1, .09, .1);
    box(g, 0x222621, wrist[0], wrist[1] - .045, wrist[2] - .11, .075, .025, .09);
  }

  for (const s of [-1, 1]) {
    if (role === 'driver') {
      soldierLimb(g, [s * .13, -.2, -.02], [s * .14, -.29, -.25], .095, uniform);
      soldierLimb(g, [s * .14, -.29, -.25], [s * .14, -.4, -.43], .07, uniform);
      box(g, 0x252a25, s * .14, -.43, -.49, .15, .11, .23);
      box(g, 0x171b18, s * .14, -.49, -.5, .15, .025, .23);
    } else {
      soldierLimb(g, [s * .13, -.18, 0], [s * .14, -.4, 0], .085, uniform);
      soldierLimb(g, [s * .14, -.4, 0], [s * .14, -.57, .02], .07, uniform);
      box(g, 0x252a25, s * .14, -.61, .09, .15, .1, .22);
      box(g, 0x171b18, s * .14, -.67, .1, .15, .025, .22);
    }
  }
  return g;
}

export function createJeep(scene) {
  const jeep = group(scene);
  const chassis = mesh(jeep, cube, material(0x49563b, .72, .08), 0, .82, 0, 2.05, .55, 3.9);
  const chassisPaint = chassis.material;
  const hurtPaint = glow(0xff8169);

  box(jeep, 0x536043, 0, 1.18, -1.3, 1.9, .26, 1.12);
  box(jeep, 0x32392f, 0, 1.12, 1.55, 1.9, .44, .22);
  metalBox(jeep, 0x252a27, 0, .42, -1.99, 2.16, .17, .18);
  metalBox(jeep, 0x252a27, 0, .42, 1.98, 2.16, .17, .18);
  box(jeep, 0x343936, 0, 1.01, -1.88, .58, .38, .08);
  for (let i = -2; i <= 2; i++) metalBox(jeep, 0x666b65, i * .09, 1.01, -1.93, .035, .3, .035);
  for (const x of [-.78, .78]) {
    rounded(jeep, 0xd4c58e, x, 1.12, -1.88, .15, .1, .06);
    box(jeep, 0xa64235, x, .84, 1.68, .14, .2, .06);
    box(jeep, 0x536043, x, .88, .34, .13, .25, 1.45);
    box(jeep, 0x303832, x, .38, .15, .2, .12, 1.18);
  }
  for (const s of [-1, 1]) {
    metalBox(jeep, 0x353a36, s * .9, 1.38, -1.06, .045, .22, .045);
    metalBox(jeep, 0x242a28, s * .94, 1.51, -1.08, .16, .11, .07);
    metalBox(jeep, 0x343b32, s * .83, 1.02, 1.12, .28, .46, .38);
    box(jeep, 0x242b26, s * .83, 1.28, 1.12, .12, .08, .18);
  }
  box(jeep, 0x323a33, 0, 1.37, -.52, 1.85, .13, .12);

  const wheels = [];
  for (const x of [-1.04, 1.04]) {
    for (const z of [-1.2, 1.2]) {
      wheels.push(mesh(jeep, tire, material(0x202225, .94), x, .44, z, 1, 1, 1));
      mesh(jeep, tire, material(0x73766e, .4, .58), x * 1.16, .44, z, .55, .55, .55);
      mesh(jeep, wheelArch, material(0x404b37, .7, .08), x * .88, .45, z, 1, 1, 1);
    }
  }

  box(jeep, 0x272d29, -.66, 1.15, -.45, .52, .16, .62);
  box(jeep, 0x303832, -.66, 1.43, -.72, .52, .58, .16);
  const steering = mesh(
    jeep,
    new THREE.TorusGeometry(.22, .035, 6, 16),
    material(0x292d2b, .46, .25),
    -.66, 1.62, -1.02, 1, 1, 1
  );
  steering.rotation.x = Math.PI;
  metalBox(jeep, 0x292d2b, -.66, 1.42, -.84, .07, .32, .07);
  const driver = soldier(jeep, -.66, 1.43, -.45, 'driver');
  const gunner = soldier(jeep, 0, 1.9, .96, 'gunner');
  const spare = mesh(jeep, tire, material(0x202225, .94), 0, .88, 2.02, 1, 1, 1);
  spare.rotation.y = Math.PI / 2;
  const spareHub = mesh(jeep, tire, material(0x73766e, .4, .58), 0, .88, 2.19, .55, .55, .55);
  spareHub.rotation.y = Math.PI / 2;

  const cage = group(jeep);
  for (const x of [-.92, .92]) {
    box(cage, 0x3e4934, x, 2.09, .12, .09, 1.7, .09);
    box(cage, 0x3e4934, x, 2.09, .78, .09, 1.7, .09);
  }
  box(cage, 0x3e4934, 0, 2.98, .45, 1.93, .09, .78);
  const centerPost = box(jeep, 0x383d39, 0, 2.25, .38, .15, .38, .15);
  const mount = group(jeep, 0, 2.45, .38);
  const slide = group(mount);
  box(slide, 0x303631, 0, 0, .16, .28, .26, .62);
  box(slide, 0x56604b, .22, -.12, .2, .18, .22, .28);
  const barrel = metalBox(slide, 0x252927, 0, 0, .84, .1, .1, .95);
  const muzzle = group(slide, 0, 0, 1.34);
  const flash = mesh(muzzle, oct, glow(0xffdf88), 0, 0, .12, .16, .16, .32);

  const fpMount = group(scene);
  fpMount.visible = false;
  fpMount.scale.setScalar(.52);
  const fpSlide = group(fpMount);
  box(fpSlide, 0x343a35, 0, 0, .18, .2, .15, .42);
  box(fpSlide, 0x4b5548, .14, -.1, .2, .12, .14, .2);
  const fpBarrel = metalBox(fpSlide, 0x252927, 0, .015, .57, .055, .055, .64);
  metalBox(fpSlide, 0x454b45, 0, .095, .2, .12, .035, .24);
  const fpMuzzle = group(fpSlide, 0, .015, .91);
  const fpFlash = mesh(fpMuzzle, oct, glow(0xffdf88), 0, 0, .08, .11, .11, .22);

  jeep.traverse((part) => {
    if (part.isMesh) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });

  Object.assign(state, {
    jeep,
    chassis,
    chassisPaint,
    hurtPaint,
    wheels,
    driver,
    gunner,
    cage,
    centerPost,
    mount,
    slide,
    barrel,
    muzzle,
    flash,
    fpMount,
    fpSlide,
    fpBarrel,
    fpMuzzle,
    fpFlash,
  });

  return state.jeep;
}
