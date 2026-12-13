// World / environment module - stage construction, building destruction, and explosions
import * as THREE from 'three';
import { ROAD, BLAST_RADIUS, WEAPONS, V, lerp, random, STAGES } from '../config/constants.js';
import { box, group, mesh, batch, material, glow, take, cube, oct, hiddenMatrix } from '../render.js';
import { state } from '../state.js';
import { sound } from '../audio.js';
import { person } from '../entities/jeep.js';
import { damageEnemy } from '../entities/zombies.js';
import { sky, sun } from '../core/renderer.js';

const dust = V();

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
  state.survivors = [];

  const stage = state.stage;
  const stageIndex = state.stageIndex;
  const len = stage.length;
  const bridge = (d) => stageIndex === 1 && d > len * .28 && d < len * .73;
  const lane = [];
  const curbs = [];
  const walls = [];
  const windows = [];

  scene.background.setHex(stage.sky);
  scene.fog.color.setHex(stage.sky);
  scene.fog.density = stage.fog;
  sun.color.setHex(stage.light);

  // Per-stage sky dome gradient
  sky.material.color.setHex(stage.sky);

  // Per-stage hemisphere light
  const hemi = scene.children.find(c => c instanceof THREE.HemisphereLight);
  if (hemi) {
    hemi.color.setHex(stage.light);
    hemi.groundColor.setHex(stage.sky);
    hemi.intensity = 1.7;
  }

  // Sun shadow camera follows jeep
  const jeepPos = state.jeep ? state.jeep.position : state.baseCamera;
  sun.shadow.camera.position.set(jeepPos.x + 20, 35, jeepPos.z - 20);
  sun.shadow.camera.updateProjectionMatrix();

  box(scenery, 0x303235, 0, -.08, -len / 2, ROAD, .16, len + 150);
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
    for (const s of [-1, 1]) curbs.push([s * 8.25, h / 2, -d, .48, h, 9.85]);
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
      const owned = [];
      walls.push([x, h / 2, z, w, h, 10]);
      for (let y = 2; y < h - .5; y += 3) {
        owned.push(windows.length);
        windows.push([x - s * w / 2, y, z, .08, 1.05, 6]);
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
  state.wallBatch = batch(scenery, stage.wall, walls);
  state.windowBatch = batch(scenery, 0x30363b, windows);

  for (let i = 0; i < stage.obstacles; i++) {
    const z = -(105 + i * (len - 240) / stage.obstacles + 12 * rng());
    const x = (i % 2 ? -1 : 1) * (2.3 + 3 * rng());
    const half = stageIndex === 1 ? 2.2 : 1.45;
    state.obstacles.push({ x, z, half, used: false });
    box(scenery, stageIndex === 2 ? 0x8a867b : 0x4b3932, x, .54, z, half * 2, 1.08, stageIndex === 1 ? 3 : 2.2);
    if (stageIndex !== 2) {
      box(scenery, 0x342e2c, x, 1.13, z - .35, half * 1.5, .6, 1.15);
      mesh(scenery, oct, state.amber, x + .4, 1.52, z + .20, .35, .7, .4);
    }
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

export function destroyTower(t, i) {
  t.gone = true;
  state.wallBatch.setMatrixAt(i, hiddenMatrix);
  state.wallBatch.instanceMatrix.needsUpdate = true;
  for (const j of t.owned) state.windowBatch.setMatrixAt(j, hiddenMatrix);
  state.windowBatch.instanceMatrix.needsUpdate = true;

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
