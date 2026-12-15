// State module - shared mutable game state and physics world (single source of truth)
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { STAGES, WEAPONS, UPGRADES, V } from './config/constants.js';

export const world = new CANNON.World();
export const body = new CANNON.Body({
  type: CANNON.Body.KINEMATIC,
  shape: new CANNON.Box(new CANNON.Vec3(1.2, .6, 1.95)),
});
world.addBody(body);

export const state = {
  mode: 'menu',
  stageIndex: 0,
  stage: STAGES[0],
  score: 0,
  points: 0,
  kills: 0,
  checkpoint: [0, 0, 0],
  upgrades: UPGRADES.map(() => 0),
  ammo: WEAPONS.map(() => ({ rounds: 0, reserve: 0, reload: 0, wait: 0 })),
  keys: new Set(),
  pointer: new THREE.Vector2(),
  previous: V(),
  eye: V(),
  focus: V(),
  target: V(),
  baseCamera: V(),
  view: 0,
  selected: 0,
  firing: false,
  tapped: false,
  zoom: false,
  inside: true,
  health: 100,
  speed: 18,
  lateral: 0,
  crowd: 0,
  slowed: 0,
  hurt: 0,
  spawnClock: 0,
  noteClock: 0,
  titleClock: 0,
  elapsed: 0,
  recoil: 0,
  shake: 0,
  flashClock: 0,
  sideSpawn: false,
  accumulator: 0,
  last: performance.now(),
  scenery: null,
  hazards: [],
  hazardLights: [],
  hazardLightTargets: [],
  towers: [],
  obstacles: [],
  wallBatch: null,
  windowBatch: null,
  buildingBatches: [],
  gate: null,
  survivors: [],
  bossStarted: false,
  bossBeaten: false,
  pickClock: {},

  // Scene object references populated during initialization
  jeep: null,
  chassis: null,
  chassisPaint: null,
  hurtPaint: null,
  wheels: [],
  driver: null,
  gunner: null,
  cage: null,
  centerPost: null,
  mount: null,
  slide: null,
  barrel: null,
  muzzle: null,
  flash: null,
  fpMount: null,
  fpSlide: null,
  fpBarrel: null,
  fpMuzzle: null,
  fpFlash: null,

  enemies: [],
  boss: null,
  crates: [],
  amber: null,
  whiteLamp: null,
  pickMaterials: null,

  debris: [],
  missiles: [],
  rocks: [],
  smoke: [],
  fire: [],
  beams: [],
  laser: null,
};

export const maxHealth = () => 100 + 20 * state.upgrades[4];
export const magazine = (i) => (i === 3 ? 1 : Math.ceil(WEAPONS[i].mag * (1 + .25 * state.upgrades[1])));
export const capacity = (i) => WEAPONS[i].reserve + (i === 3 ? state.upgrades[5] : 0);
export const arena = () => -state.stage.length + 38;
