// Render module - Three.js shared geometries, materials, primitives, pools, and lines
import * as THREE from 'three';
import { V } from './config/constants.js';

export const cube = new THREE.BoxGeometry();
export const sphere = new THREE.SphereGeometry(1, 10, 7);
export const capsule = new THREE.CapsuleGeometry(.5, .5, 2, 8);
export const limbGeometry = new THREE.CylinderGeometry(.46, .56, 1, 8, 1);
export const torsoGeometry = new THREE.CylinderGeometry(.5, .34, .72, 8, 2);
export const oct = new THREE.OctahedronGeometry(1);
export const tire = new THREE.CylinderGeometry(.44, .44, .32, 14);
tire.rotateZ(Math.PI / 2);

export const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

const materials = new Map();
const limbAxis = new THREE.Vector3(0, 1, 0);
const limbDirection = new THREE.Vector3();
const grainPixels = new Uint8Array(16 * 16 * 4);
let grainSeed = 1487;
for (let i = 0; i < grainPixels.length; i += 4) {
  grainSeed = (Math.imul(grainSeed, 1664525) + 1013904223) >>> 0;
  const value = 224 + (grainSeed >>> 27);
  grainPixels[i] = grainPixels[i + 1] = grainPixels[i + 2] = value;
  grainPixels[i + 3] = 255;
}
const roughnessMap = new THREE.DataTexture(grainPixels, 16, 16, THREE.RGBAFormat);
roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
roughnessMap.repeat.set(2, 2);
roughnessMap.needsUpdate = true;

export function material(color, roughness = .82, metalness = 0) {
  const key = `${color}:${roughness}:${metalness}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({
      color, roughness, metalness, roughnessMap,
    }));
  }
  return materials.get(key);
}

export function limb(parent, start, end, radius, mat) {
  limbDirection.subVectors(end, start);
  const length = limbDirection.length();
  const part = new THREE.Mesh(limbGeometry, mat);
  part.position.copy(start).addScaledVector(limbDirection, .5);
  part.quaternion.setFromUnitVectors(limbAxis, limbDirection.normalize());
  part.scale.set(radius * 2, length, radius * 2);
  parent.add(part);
  return part;
}

export const glow = (color) => new THREE.MeshBasicMaterial({ color });

export function mesh(parent, geo, mat, x, y, z, w, h, d) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}

export function box(parent, color, x, y, z, w, h, d) {
  return mesh(parent, cube, material(color), x, y, z, w, h, d);
}

export function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export function batch(parent, color, rows) {
  const m = new THREE.InstancedMesh(cube, material(color), rows.length);
  const matrix = new THREE.Matrix4();
  rows.forEach(([x, y, z, w, h, d], i) =>
    m.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
  );
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingSphere();
  parent.add(m);
  return m;
}

export function pool(parent, count, geo, mat) {
  return Array.from({ length: count }, () => {
    const m = mesh(parent, geo, mat, 0, 0, 0, 1, 1, 1);
    m.visible = false;
    return { m, v: V(), life: 0, total: 0, size: 0, spin: V() };
  });
}

export function take(list) {
  return list.find((p) => !p.m.visible) || list.reduce((a, b) => (a.life < b.life ? a : b));
}

export function line(parent, color) {
  const g = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(new Float32Array(6), 3);
  attr.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', attr);
  const m = new THREE.Line(
    g,
    new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false })
  );
  m.visible = false;
  m.frustumCulled = false;
  parent.add(m);
  return { m, attr, life: 0 };
}

export function drawLine(e, a, b) {
  e.attr.setXYZ(0, a.x, a.y, a.z);
  e.attr.setXYZ(1, b.x, b.y, b.z);
  e.attr.needsUpdate = true;
  e.m.visible = true;
}
