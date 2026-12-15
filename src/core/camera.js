// Camera module - third-person chase, top-down, and gunner camera modes with shake & zoom
import * as THREE from 'three';
import { V, random, smooth } from '../config/constants.js';
import { reducedMotion } from '../dom.js';
import { state } from '../state.js';
import { camera } from './renderer.js';

const candidate = V();
const weaponOffset = V(.4, -.38, -.76);
const weaponFlip = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);

export function updateCamera(dt, snap = false) {
  const { x, z } = state.jeep.position;
  if (state.view === 0) {
    state.eye.set(x * .88, 4.7, z + 8);
    state.target.set(x, 1.3, z - 6);
  } else if (state.view === 1) {
    state.eye.set(x, 21, z + 3);
    state.target.set(x, 0, z - 1);
  } else {
    state.eye.set(x, 2.42, z + 1.75);
    state.target.set(x, 2.12, z - 18);
  }

  const t = snap ? 1 : 1 - Math.exp(-8 * dt);
  state.baseCamera.lerp(state.eye, t);
  state.focus.lerp(state.target, t);
  camera.position.copy(state.baseCamera);

  if (!reducedMotion && state.mode === 'play') {
    const v = state.shake + .09 * state.hurt / .24;
    camera.position.x += random(-v, v);
    camera.position.y += random(-v, v);
  }

  camera.lookAt(state.focus);

  const fov = state.mode === 'play' && state.selected === 2 && state.zoom ? 32 : 65;
  const next = snap ? fov : smooth(camera.fov, fov, 14, dt);
  if (Math.abs(next - camera.fov) > .001) {
    camera.fov = next;
    camera.updateProjectionMatrix();
  }

  camera.updateMatrixWorld(true);
  state.fpMount.position.copy(weaponOffset).applyQuaternion(camera.quaternion).add(camera.position);
  state.fpMount.quaternion.copy(camera.quaternion).multiply(weaponFlip);
  state.gunner.visible =
    state.view !== 2 &&
    camera.position.distanceToSquared(candidate.set(x, 2.42, z + .96)) > 1.35 ** 2;
  state.driver.visible = state.view !== 2;
  state.cage.visible = state.view !== 2;
  state.centerPost.visible = state.view !== 2;
  state.mount.visible = state.view !== 2;
  state.fpMount.visible = state.view === 2;
}
