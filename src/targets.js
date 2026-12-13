// Targets system - raycaster targeting for aiming and missile hits
import * as THREE from 'three';
import { V } from './config/constants.js';
import { state } from './state.js';

const up = V(0, 1, 0);
const ground = new THREE.Plane(up, 0);
const candidate = V();

export const meshes = [];
export const hits = [];
export const seen = new Set();

export function addTarget(e) {
  if (!e || e.state !== 'alive') return;
  e.root.updateMatrixWorld(true);
  for (const part of e.parts) meshes.push(part);
}

export function targets() {
  meshes.length = 0;
  for (const e of state.enemies) addTarget(e);
  addTarget(state.boss);
}

export function query(r) {
  hits.length = 0;
  r.intersectObjects(meshes, false, hits);
  return hits;
}

export function sceneryHit(r, limit, out) {
  let best = Infinity;
  if (r.intersectPlane(ground, candidate)) {
    const d = r.origin.distanceTo(candidate);
    if (d <= limit) {
      best = d;
      out.copy(candidate);
    }
  }
  for (const t of state.towers) {
    if (t.gone || Math.abs(t.z - r.origin.z) > Math.min(best, limit) + 5) continue;
    if (!r.intersectBox(t.bounds, candidate)) continue;
    const d = r.origin.distanceTo(candidate);
    if (d <= limit && d < best) {
      best = d;
      out.copy(candidate);
    }
  }
  return best;
}
