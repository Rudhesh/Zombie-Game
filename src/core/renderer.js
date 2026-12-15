// Core renderer module - initializes Three.js scene, WebGLRenderer, camera, and lights
import * as THREE from 'three';
import { canvas } from '../dom.js';
import { setupResize } from './resize.js';

export const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.FogExp2(0, .009);

export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.shadowMap.autoUpdate = true;

export const camera = new THREE.PerspectiveCamera(65, 1, .08, 245);
camera.position.set(0, 12, 40);
camera.target = new THREE.Vector3();

// Sun light with shadow camera
export const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-40, 35, 15);
sun.castShadow = true;
sun.shadow.autoUpdate = true;
sun.shadow.camera.left = -34;
sun.shadow.camera.right = 34;
sun.shadow.camera.top = 34;
sun.shadow.camera.bottom = -34;
sun.shadow.camera.near = .1;
sun.shadow.camera.far = 110;
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.width = 1024;
sun.shadow.mapSize.height = 1024;
sun.shadow.radius = 2;
sun.shadow.bias = -.0002;
sun.shadow.normalBias = .035;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xffe5ce, 0x464b4c, 1.6));

const sunOffset = new THREE.Vector3(-40, 35, 15);

export function followSun(target) {
  sun.target.position.copy(target);
  sun.position.copy(target).add(sunOffset);
}

// Sky dome
const skyGeometry = new THREE.SphereGeometry(200, 32, 32);
const skyMaterial = new THREE.MeshBasicMaterial({
  side: THREE.BackSide,
  depthTest: false,
  depthWrite: false
});
export const sky = new THREE.Mesh(skyGeometry, skyMaterial);
scene.add(sky);

setupResize(renderer, camera);
