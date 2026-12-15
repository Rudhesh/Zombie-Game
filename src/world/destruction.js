// World / environment module - stage construction, building destruction, and explosions
import * as THREE from 'three';
import { ROAD, BLAST_RADIUS, WEAPONS, V, lerp, random, STAGES } from '../config/constants.js';
import { box, group, mesh, batch, material, glow, take, cube, oct, tire, sphere, hiddenMatrix } from '../render.js';
import { state } from '../state.js';
import { sound } from '../audio.js';
import { person } from '../entities/jeep.js';
import { damageEnemy } from '../entities/zombies.js';
import { sky, sun, followSun } from '../core/renderer.js';

const dust = V();
const hazardFlame = new THREE.ConeGeometry(1, 1, 6);
const hazardCoreMaterial = new THREE.MeshBasicMaterial({ color: 0xffd06a });

function addHazardFlame(scenery, hazard, x, y, z, width, height) {
  const outer = mesh(scenery, hazardFlame, state.amber, x, y, z, width, height, width);
  const inner = mesh(scenery, hazardFlame, hazardCoreMaterial, x, y - .12, z - .02, width * .48, height * .58, width * .48);
  hazard.flames.push(
    { mesh: outer, width, height, phase: random(0, Math.PI * 2) },
    { mesh: inner, width: width * .48, height: height * .58, phase: random(0, Math.PI * 2) }
  );
}

export function puff(list, p, size, life) {
  const e = take(list);
  e.m.position.copy(p);
  e.m.scale.setScalar(size);
  e.m.material.opacity = list === state.fire ? 1 : .4;
  e.life = e.total = life;
  e.size = size;
  e.m.visible = true;
}

export function buildStage(scene, sun) {
  if (!state.amber) state.amber = glow(0xff8535);
  if (!state.whiteLamp) state.whiteLamp = glow(0xe0edff);

  if (state.scenery) {
    state.scenery.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
    });
    state.scenery.removeFromParent();
  }

  const scenery = group(scene);
  state.scenery = scenery;
  state.towers = [];
  state.obstacles = [];
  state.hazards = [];
  state.hazardLights = [];
  state.hazardLightTargets = [];
  state.survivors = [];

  const stage = state.stage;
  const stageIndex = state.stageIndex;
  const len = stage.length;
  const bridge = (d) => stageIndex === 1 && d > len * .28 && d < len * .73;
  const lane = [];
  const curbs = [];
  const roadEdges = [];
  const sidewalks = [];
  const walls = [];
  const windows = [];
  const windowLights = [];
  const buildingTrim = [];
  const roofProps = [];
  const balconies = [];
  const trimColor = new THREE.Color(stage.wall).lerp(new THREE.Color(0xffffff), .2).getHex();

  scene.background.setHex(stage.sky);
  scene.fog.color.setHex(stage.sky);
  scene.fog.density = stage.fog * .72;
  sun.color.setHex(stage.light);

  // Per-stage sky dome gradient
  sky.material.color.setHex(stage.sky);

  // Per-stage hemisphere light
  const hemi = scene.children.find(c => c instanceof THREE.HemisphereLight);
  if (hemi) {
    hemi.color.setHex(stage.light);
    hemi.groundColor.setHex(new THREE.Color(stage.sky).lerp(new THREE.Color(0x343b47), .55));
    hemi.intensity = 1.4;
  }

  const jeepPos = state.jeep ? state.jeep.position : state.baseCamera;
  followSun(jeepPos);

  const asphalt = box(scenery, 0x303235, 0, -.08, -len / 2, ROAD, .16, len + 150);
  asphalt.receiveShadow = true;
  if (stageIndex === 1) {
    for (const [a, b] of [[-75, len * .28], [len * .73, len + 75]]) {
      box(scenery, 0x555148, 0, -.25, -(a + b) / 2, 174, .3, b - a);
    }
    box(scenery, 0x344b57, 0, -5, -len * .505, 220, .2, len * .45);
  } else {
    box(scenery, 0x4c4941, 0, -.25, -len / 2, 180, .3, len + 150);
  }

  let seed = 73 + stageIndex * 683;
  function rng() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  for (let d = -40; d < len + 60; d += 10) {
    lane.push([0, .015, -d, .16, .025, 4]);
    const h = bridge(d) ? .9 : stageIndex === 2 ? .48 : .24;
    for (const s of [-1, 1]) {
      curbs.push([s * 8.25, h / 2, -d, .48, h, 9.85]);
      roadEdges.push([s * 7.72, .014, -d, .075, .025, 9.85]);
      if (!bridge(d)) sidewalks.push([s * 10.55, 0, -d, 3.65, .22, 9.85]);
    }
  }

  for (let d = 48; d < len - 20; d += 62) {
    const x = (rng() < .5 ? -1 : 1) * (1.2 + rng() * 4.8);
    const z = -d;
    const crack = box(scenery, 0x24272b, x, .006, z, .12 + rng() * .16, .012, 1.6 + rng() * 1.8);
    crack.rotation.y = rng() * .5 - .25;
    const branch = box(scenery, 0x292d30, x - .5 + rng(), .008, z + .2, 1 + rng(), .012, .1);
    branch.rotation.y = rng() * .8 - .4;
  }

  for (let d = -20; d < len - 38; d += stageIndex === 0 ? 18 : 34) {
    for (const s of [-1, 1]) {
      if (bridge(d)) {
        box(scenery, 0x696a64, s * 6, -2.5, -d, 1.5, 5, 2);
        continue;
      }
      const w = 5 + 5 * rng();
      const h = lerp(stage.height[0], stage.height[1], rng());
      const x = s * (12 + w / 2 + 4 * rng());
      const z = -d;
      const owned = { windows: [], windowLights: [], buildingTrim: [], roofProps: [], balconies: [] };
      walls.push([x, h / 2, z, w, h, 10]);
      for (let y = 2; y < h - .5; y += 3) {
        const face = x - s * (w / 2 + .03);
        owned.windows.push(windows.length);
        windows.push([face, y, z, .08, 1.05, 6]);
        for (const row of [
          [face - s * .06, y + .57, z, .08, .08, 6.25],
          [face - s * .06, y - .57, z, .08, .08, 6.25],
          [face - s * .06, y, z - 3.08, .08, 1.2, .08],
          [face - s * .06, y, z + 3.08, .08, 1.2, .08],
          [face - s * .06, y, z, .08, 1.05, .08],
        ]) {
          owned.buildingTrim.push(buildingTrim.length);
          buildingTrim.push(row);
        }
        if (rng() < .16) {
          owned.windowLights.push(windowLights.length);
          windowLights.push([face - s * .11, y, z, .045, .48, 1.15]);
        }
      }
      for (const zOffset of [-4.78, 4.78]) {
        owned.buildingTrim.push(buildingTrim.length);
        buildingTrim.push([x - s * (w / 2 + .08), h / 2, z + zOffset, .16, h, .2]);
      }
      for (let y = 3; y < h; y += 3) {
        owned.buildingTrim.push(buildingTrim.length);
        buildingTrim.push([x - s * (w / 2 + .08), y, z, .16, .12, 9.9]);
      }
      owned.buildingTrim.push(buildingTrim.length);
      buildingTrim.push([x, h + .08, z, w + .35, .2, 10.35]);
      owned.roofProps.push(roofProps.length);
      roofProps.push([x + (rng() - .5) * w * .5, h + .38, z + (rng() - .5) * 5, .9, .56, .8]);
      if (rng() > .48) {
        owned.roofProps.push(roofProps.length);
        roofProps.push([x + (rng() - .5) * w * .55, h + .22, z + (rng() - .5) * 6, 1.2, .24, .65]);
      }
      if (h > 7 && rng() < .38) {
        const level = Math.min(5, h - 1);
        const face = x - s * (w / 2 + .03);
        for (const row of [
          [face - s * .42, level - .48, z, .9, .12, 3.8],
          [face - s * .86, level - .2, z, .08, .08, 3.8],
          [face - s * .42, level - .2, z - 1.88, .9, .08, .08],
          [face - s * .42, level - .2, z + 1.88, .9, .08, .08],
          [face - s * .86, level - .34, z - 1.8, .08, .36, .08],
          [face - s * .86, level - .34, z + 1.8, .08, .36, .08],
        ]) {
          owned.balconies.push(balconies.length);
          balconies.push(row);
        }
      }
      state.towers.push({
        x,
        z,
        w,
        h,
        owned,
        gone: false,
        bounds: new THREE.Box3(V(x - w / 2, 0, z - 5), V(x + w / 2, h, z + 5)),
      });
      if (stageIndex === 2) {
        box(scenery, 0x696a64, s * 9.4, 2.6, z, .28, 5.2, .28);
        mesh(scenery, cube, state.whiteLamp, s * 9.4, 5.1, z, .9, .35, .55);
        box(scenery, 0x696a64, s * 10.5, 1.8, z, .08, .08, 34);
        if (state.towers.length % 5 === 0) {
          box(scenery, 0x555e59, s * 11, 3.3, z, .5, 6.6, .5);
          box(scenery, 0x555e59, s * 11, 7, z, 2.5, 1.4, 3);
        }
      }
    }
  }

  batch(scenery, 0xb8a87e, lane);
  batch(scenery, 0x827c72, curbs);
  batch(scenery, 0xd1c4a0, roadEdges);
  batch(scenery, 0x8e887c, sidewalks);
  state.wallBatch = batch(scenery, stage.wall, walls);
  state.windowBatch = batch(scenery, 0x30363b, windows);
  state.wallBatch.castShadow = true;
  state.wallBatch.receiveShadow = true;
  state.windowBatch.receiveShadow = true;
  state.buildingBatches = [
    { key: 'windowLights', mesh: batch(scenery, 0xb89c62, windowLights) },
    { key: 'buildingTrim', mesh: batch(scenery, trimColor, buildingTrim) },
    { key: 'roofProps', mesh: batch(scenery, 0x77766f, roofProps) },
    { key: 'balconies', mesh: batch(scenery, 0x4e504d, balconies) },
  ];
  for (const detail of state.buildingBatches) detail.mesh.receiveShadow = true;

  for (let i = 0; i < stage.obstacles; i++) {
    const z = -(105 + i * (len - 240) / stage.obstacles + 12 * rng());
    const x = (i % 2 ? -1 : 1) * (2.3 + 3 * rng());
    const half = stageIndex === 1 ? 2.2 : 1.45;
    state.obstacles.push({ x, z, half, used: false });
    const burning = stageIndex !== 2;
    const hazard = { x, z, flames: [], phase: random(0, 6), smokeClock: random(0, .35) };
    const frameColor = stageIndex === 2 ? 0x686b68 : 0x4b3932;
    const beamColor = stageIndex === 2 ? 0x858982 : 0x393d3b;
    box(scenery, frameColor, x, .42, z, half * 1.9, .72, .42);
    box(scenery, beamColor, x, 1.02, z - .08, half * 2, .18, .24);
    for (let stripe = 0; stripe < Math.floor(half * 2 / .62); stripe++) {
      const offset = -half + .32 + stripe * .62;
      box(scenery, stageIndex === 2 ? 0xc3b995 : 0xd0a847, x + offset, 1.02, z - .21, .3, .19, .035)
        .rotation.y = stripe % 2 ? -.42 : .42;
    }
    for (const side of [-1, 1]) {
      const leg = box(scenery, 0x292c2b, x + side * half * .65, .49, z + .05, .13, 1.02, .14);
      leg.rotation.z = side * -.14;
      mesh(scenery, sphere, material(0x75624f, .95), x + side * half * .37, .22, z + .52, .48, .3, .42);
    }
    const tireX = x + (x > 0 ? -1 : 1) * half * .42;
    mesh(scenery, tire, material(0x252725, .96), tireX, .43, z + .95, .88, .88, .88);
    mesh(scenery, oct, material(0x343330, .95), x - .24, .26, z - .62, .4, .27, .38);
    mesh(scenery, oct, material(0x51483c, .94), x + .42, .2, z - .48, .28, .2, .3);
    if (burning) {
      addHazardFlame(scenery, hazard, x - .38, 1.48, z + .12, .29, .72);
      addHazardFlame(scenery, hazard, x + .42, 1.37, z - .22, .23, .56);
      state.hazards.push(hazard);
    }
  }

  for (let i = 0; i < Math.min(3, state.hazards.length); i++) {
    const light = new THREE.PointLight(0xff8b43, 0, 9, 2);
    light.castShadow = false;
    scenery.add(light);
    state.hazardLights.push(light);
    state.hazardLightTargets.push(-1);
  }

  state.gate = group(scenery, 0, 0, -len);
  box(state.gate, 0x465048, 0, 2.45, 0, 14.2, 4.9, .55);
  for (const x of [-7.5, 7.5]) box(scenery, 0x515d49, x, 3.2, -len, .9, 6.4, 1.6);
  box(scenery, 0x737458, 0, 6.2, -len, 15.7, .7, 1.6);

  for (let i = 0; i < 5; i++) {
    const civilian = person(scenery, -4 + i * 2, 1, -len - 5 - i % 2, 0x52627b);
    const hand = group(civilian, .32, .18, 0);
    box(hand, 0xa8896a, 0, .22, 0, .14, .46, .15);
    state.survivors.push(hand);
  }
}

export function updateHazards(dt) {
  const jeep = state.jeep.position;
  for (const hazard of state.hazards) {
    hazard.phase += dt;
    for (const flame of hazard.flames) {
      const flicker = Math.sin(hazard.phase * 11 + flame.phase);
      flame.mesh.scale.set(
        flame.width * (1 + flicker * .09),
        flame.height * (1 + flicker * .12),
        flame.width * (1 + flicker * .09)
      );
      flame.mesh.rotation.y += dt * .7;
    }

    hazard.smokeClock -= dt;
    const dx = jeep.x - hazard.x;
    const dz = jeep.z - hazard.z;
    if (Math.abs(dz) < 80 && dx * dx + dz * dz < 6400 && hazard.smokeClock <= 0) {
      dust.set(hazard.x + .25, 1.85, hazard.z);
      puff(state.smoke, dust, .2, 1.1);
      hazard.smokeClock = random(.2, .34);
    }
  }

  state.hazardLightTargets.fill(-1);
  for (let slot = 0; slot < state.hazardLights.length; slot++) {
    const light = state.hazardLights[slot];
    let bestIndex = -1;
    let bestDistance = 36 * 36;
    for (let i = 0; i < state.hazards.length; i++) {
      if (state.hazardLightTargets.indexOf(i) !== -1) continue;
      const hazard = state.hazards[i];
      const dx = jeep.x - hazard.x;
      const dz = jeep.z - hazard.z;
      const distance = dx * dx + dz * dz;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = i;
      }
    }
    state.hazardLightTargets[slot] = bestIndex;
    if (bestIndex < 0) {
      light.intensity = 0;
      continue;
    }
    const hazard = state.hazards[bestIndex];
    light.position.set(hazard.x, 1.35, hazard.z);
    light.intensity = 1.15 + .35 * Math.sin(hazard.phase * 13);
  }
}

export function destroyTower(t, i) {
  t.gone = true;
  state.wallBatch.setMatrixAt(i, hiddenMatrix);
  state.wallBatch.instanceMatrix.needsUpdate = true;
  for (const j of t.owned.windows) state.windowBatch.setMatrixAt(j, hiddenMatrix);
  state.windowBatch.instanceMatrix.needsUpdate = true;
  for (const detail of state.buildingBatches) {
    for (const j of t.owned[detail.key]) detail.mesh.setMatrixAt(j, hiddenMatrix);
    detail.mesh.instanceMatrix.needsUpdate = true;
  }

  for (let n = 0; n < 6; n++) {
    const p = take(state.debris);
    p.m.material = material(state.stage.wall);
    p.m.position.set(t.x + random(-t.w * .35, t.w * .35), t.h * (n + .5) / 6, t.z + random(-3, 3));
    p.m.scale.set(random(.8, 1.8), random(.7, 1.6), random(.8, 1.8));
    p.m.rotation.set(0, 0, 0);
    p.v.set(random(-3, 3), random(-1, 3), random(-3, 3));
    p.spin.set(random(-3, 3), random(-3, 3), random(-3, 3));
    p.life = 2.6;
    p.m.visible = true;
  }

  dust.set(t.x, 1.3, t.z);
  puff(state.smoke, dust, 2, 1.05);
}

export function blastEnemy(e, p) {
  if (!e || e.state !== 'alive') return;
  const q = e.root.position;
  const d = Math.hypot(q.x - p.x, q.y + e.type.scale * .8 - p.y, q.z - p.z);
  if (d >= BLAST_RADIUS) return;
  const strength = 1 - d / BLAST_RADIUS;
  if (!e.isBoss) e.push.subVectors(q, p).setY(0).normalize().multiplyScalar(11 * strength);
  damageEnemy(e, WEAPONS[3].damage * strength);
}

export function explode(p) {
  puff(state.fire, p, .45, .4);
  puff(state.smoke, p, 1.4, .9);
  state.shake = Math.max(state.shake, .16);
  sound('boom');
  for (const e of state.enemies) blastEnemy(e, p);
  blastEnemy(state.boss, p);
  for (let i = 0; i < state.towers.length; i++) {
    const t = state.towers[i];
    if (!t.gone && t.bounds.distanceToPoint(p) <= BLAST_RADIUS) destroyTower(t, i);
  }
}