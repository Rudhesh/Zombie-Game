// Combat module - weapon equipping, aiming, firing, missiles, reload, and visual effects
import * as THREE from 'three';
import {
  WEAPONS, RANGE, MISSILE_SPEED, MISSILE_RANGE, V, clamp, random,
} from './config/constants.js';
import {
  cube, sphere, oct, material, glow, pool, take, line, drawLine,
} from './render.js';
import { slots } from './dom.js';
import { state, magazine } from './state.js';
import { sound } from './audio.js';
import { targets, query, sceneryHit, seen } from './targets.js';
import { damageEnemy } from './entities/zombies.js';
import { puff, explode } from './world/destruction.js';

export { WEAPONS };

const up = V(0, 1, 0);
const right = V(1, 0, 0);
const forwardAxis = V(0, 0, 1);
const sight = new THREE.Raycaster();
const ray = new THREE.Raycaster();
sight.far = RANGE;

const aim = V();
const origin = V();
const direction = V();
const forward = V();
const sx = V();
const sy = V();
const end = V();

export function createEffects(scene) {
  if (!state.amber) state.amber = glow(0xff8535);
  state.debris = pool(scene, 48, cube, material(0x646363));
  state.missiles = pool(scene, 4, oct, state.amber);
  state.rocks = pool(scene, 4, cube, material(0x69615a));
  state.smoke = pool(scene, 48, sphere, state.amber);
  state.fire = pool(scene, 6, sphere, state.amber);

  for (const p of state.smoke) {
    p.m.material = new THREE.MeshBasicMaterial({
      color: 0x554f4b,
      transparent: true,
      depthWrite: false,
    });
  }
  for (const p of state.fire) {
    p.m.material = new THREE.MeshBasicMaterial({
      color: 0xffab42,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  state.beams = Array.from({ length: 32 }, () => line(scene, 0xffdc81));
  state.laser = line(scene, 0xff3038);
}

function trace(a, b, color) {
  const t = take(state.beams);
  t.m.material.color.setHex(color);
  t.m.material.opacity = 1;
  t.life = .065;
  drawLine(t, a, b);
}

export function updateEffects(dt) {
  state.recoil *= Math.exp(-18 * dt);
  state.shake *= Math.exp(-12 * dt);
  state.slide.position.z = -state.recoil;
  state.fpSlide.position.z = -state.recoil;
  state.flash.visible = (state.flashClock -= dt) > 0;
  state.fpFlash.visible = state.flash.visible;

  for (const t of state.beams) {
    if (!t.m.visible) continue;
    t.m.visible = (t.life -= dt) > 0;
    t.m.material.opacity = Math.max(0, t.life / .065);
  }

  for (const list of [state.smoke, state.fire]) {
    for (const p of list) {
      if (!p.m.visible) continue;
      const t = clamp((p.life -= dt) / p.total, 0, 1);
      p.m.visible = t > 0;
      p.m.scale.setScalar(p.size + (1 - t) * (list === state.fire ? 4 : 2 * p.size));
      p.m.material.opacity = list === state.fire ? t * t : .4 * t;
      if (list === state.smoke) p.m.position.y += .6 * dt;
    }
  }

  for (const p of state.debris) {
    if (!p.m.visible) continue;
    p.m.visible = (p.life -= dt) > 0;
    p.v.y -= 10 * dt;
    p.m.position.addScaledVector(p.v, dt);
    p.m.rotation.x += p.spin.x * dt;
    p.m.rotation.y += p.spin.y * dt;
    p.m.rotation.z += p.spin.z * dt;
    const floor = p.m.scale.y / 2;
    if (p.m.position.y < floor) {
      p.m.position.y = floor;
      p.v.set(p.v.x * .65, Math.abs(p.v.y) * .25, p.v.z * .65);
    }
  }
}

export function updateAim(camera) {
  sight.setFromCamera(state.pointer, camera);
  sight.ray.at(RANGE, aim);
  const block = sceneryHit(sight.ray, RANGE, aim);
  for (const hit of query(sight)) {
    if (hit.distance >= block) break;
    if (hit.object.userData.target.state !== 'alive') continue;
    aim.copy(hit.point);
    break;
  }
  state.mount.lookAt(aim);
  state.mount.updateWorldMatrix(true, true);
  state.fpMount.lookAt(aim);
  state.fpMount.updateWorldMatrix(true, true);
  state.laser.m.visible = state.mode === 'play' && state.selected === 2 && state.zoom;
  if (state.laser.m.visible) {
    (state.view === 2 ? state.fpMuzzle : state.muzzle).getWorldPosition(origin);
    drawLine(state.laser, origin, aim);
  }
}

export function updateMissiles(dt) {
  if (dt <= 0) return;
  for (const p of state.missiles) {
    if (!p.m.visible) continue;
    const segment = Math.min(MISSILE_SPEED * dt, p.life);
    ray.set(p.m.position, p.v);
    ray.far = segment;
    ray.ray.at(segment, end);
    const block = sceneryHit(ray.ray, segment, end);
    let impact = Number.isFinite(block);
    for (const hit of query(ray)) {
      if (hit.distance >= block) break;
      if (hit.object.userData.target.state !== 'alive') continue;
      end.copy(hit.point);
      impact = true;
      break;
    }
    p.m.position.copy(end);
    p.life -= segment;
    if (impact || p.life <= .0001) {
      p.m.visible = false;
      explode(p.m.position);
    } else if ((p.trail -= dt) <= 0) {
      puff(state.smoke, p.m.position, .13, .45);
      p.trail = .04;
    }
  }
}

export function equip(i) {
  state.selected = (i + WEAPONS.length) % WEAPONS.length;
  state.firing = state.tapped = state.zoom = false;
  if (state.laser) state.laser.m.visible = false;
  state.barrel.scale.x = state.barrel.scale.y = [.10, .18, .075, .26][state.selected];
  state.fpBarrel.scale.x = state.fpBarrel.scale.y = [.055, .09, .04, .13][state.selected];
  slots.forEach((s, j) => {
    if (j === state.selected) s.setAttribute('aria-current', 'true');
    else s.removeAttribute('aria-current');
  });
}

export function reload(i = state.selected) {
  const s = state.ammo[i];
  if (state.mode !== 'play' || s.reload > 0 || s.reserve <= 0 || s.rounds >= magazine(i)) return;
  s.reload = WEAPONS[i].reload * (1 - .15 * state.upgrades[2]);
  if (i === state.selected) state.tapped = false;
}

function shoot() {
  const selected = state.selected;
  const w = WEAPONS[selected];
  const s = state.ammo[selected];
  const muzzle = state.view === 2 ? state.fpMuzzle : state.muzzle;
  const mount = state.view === 2 ? state.fpMount : state.mount;
  muzzle.getWorldPosition(origin);
  forward.subVectors(aim, origin);
  if (forward.lengthSq() < 1e-6) mount.getWorldDirection(forward);
  forward.normalize();

  if (selected === 3) {
    const p = state.missiles.find((m) => !m.m.visible);
    if (!p) return false;
    p.m.position.copy(origin);
    p.m.scale.set(.18, .18, .54);
    p.m.quaternion.setFromUnitVectors(forwardAxis, forward);
    p.v.copy(forward);
    p.life = MISSILE_RANGE;
    p.trail = 0;
    p.m.visible = true;
  } else {
    sx.crossVectors(forward, Math.abs(forward.y) > .98 ? right : up).normalize();
    sy.crossVectors(sx, forward).normalize();
    for (let i = 0; i < w.pellets; i++) {
      direction
        .copy(forward)
        .addScaledVector(sx, random(-w.spread, w.spread))
        .addScaledVector(sy, random(-w.spread, w.spread))
        .normalize();
      ray.set(origin, direction);
      ray.far = RANGE;
      ray.ray.at(RANGE, end);
      const block = sceneryHit(ray.ray, RANGE, end);
      seen.clear();
      for (const hit of query(ray)) {
        if (hit.distance >= block) break;
        const e = hit.object.userData.target;
        if (e.state !== 'alive' || seen.has(e)) continue;
        seen.add(e);
        const factor = selected === 0
          ? 1 + .35 * state.upgrades[0]
          : selected === 1
            ? Math.max(.25, 1 - hit.distance / 55)
            : 1;
        damageEnemy(e, w.damage * factor);
        if (seen.size >= w.pierce) {
          end.copy(hit.point);
          break;
        }
      }
      trace(origin, end, w.color);
    }
  }

  const size = [.16, .29, .22, .34][selected];
  const flash = state.view === 2 ? state.fpFlash : state.flash;
  flash.scale.set(size, size, 2 * size);
  flash.visible = true;
  state.flashClock = .04;
  state.recoil = w.kick;
  state.shake = Math.max(state.shake, w.kick * .28);
  sound(selected);
  if (--s.rounds === 0) reload();
  return true;
}

export function updateWeapons(dt, camera) {
  targets();
  updateMissiles(dt);
  updateAim(camera);

  for (let i = 0; i < state.ammo.length; i++) {
    const s = state.ammo[i];
    if (s.reload > 0) {
      s.reload = Math.max(0, s.reload - dt);
      if (s.reload === 0) {
        const n = Math.min(magazine(i) - s.rounds, s.reserve);
        s.rounds += n;
        s.reserve -= n;
      }
    }
    const active = i === state.selected && (state.firing || state.tapped) && !s.reload && s.rounds > 0;
    s.wait = active ? s.wait - dt : Math.max(0, s.wait - dt);
  }

  const s = state.ammo[state.selected];
  if ((state.firing || state.tapped) && !s.rounds) {
    state.tapped = false;
    reload();
  }
  while ((state.firing || state.tapped) && s.wait <= 0 && s.rounds > 0 && !s.reload) {
    if (!shoot()) break;
    state.tapped = false;
    s.wait += WEAPONS[state.selected].interval;
  }
}
