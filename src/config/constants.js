// Config/constants module - shared constants, data tables, and math utilities
import * as THREE from 'three';

// +X right, +Y up, -Z forward. All timings are in seconds.
export const STEP = 1 / 60;
export const ROAD = 16;
export const EDGE = 6.65;
export const RANGE = 210;
export const BLAST_RADIUS = 8;
export const MISSILE_SPEED = 48;
export const MISSILE_RANGE = 125;
export const PICKUPS = { med: [15, 25], ammo: [15, 25], missile: [17, 25] };

export const STAGES = [
  {
    name: 'Ruined Downtown', length: 900, sky: 0x827b79, fog: .009,
    light: 0xffdfba, wall: 0x646363, height: [7, 25], interval: [.65, 1.4],
    runners: .35, giants: .07, difficulty: 1, obstacles: 8,
    boss: 'The Brute', hp: 65, color: 0x785243, eyes: 0xffa040,
  },
  {
    name: 'Burning Highway', length: 1100, sky: 0xb56845, fog: .007,
    light: 0xffac64, wall: 0x514743, height: [4, 12], interval: [.5, 1.1],
    runners: .57, giants: .09, difficulty: 1.18, obstacles: 13,
    boss: 'The Wrecker', hp: 95, color: 0x68442e, eyes: 0xff5340,
  },
  {
    name: 'Outpost Approach', length: 1300, sky: 0x383f54, fog: .008,
    light: 0xaabfff, wall: 0x474d50, height: [4, 10], interval: [.42, .92],
    runners: .34, giants: .28, difficulty: 1.35, obstacles: 16,
    boss: 'The Colossus', hp: 140, color: 0x4d3b60, eyes: 0xc381ff,
  },
];

export const WEAPONS = [
  {
    name: 'Machine Gun', mag: 100, reserve: 200, damage: 1, interval: 1 / 14,
    reload: 2, spread: .002, pellets: 1, pierce: 1, color: 0xffdc81, kick: .05,
  },
  {
    name: 'Shotgun', mag: 8, reserve: 24, damage: 2.3, interval: .67,
    reload: 2.4, spread: .05, pellets: 8, pierce: 1, color: 0xff9259, kick: .19,
  },
  {
    name: 'Sniper Rifle', mag: 5, reserve: 15, damage: 20, interval: 1.17,
    reload: 2.8, spread: 0, pellets: 1, pierce: 3, color: 0x8deaff, kick: .13,
  },
  {
    name: 'Missile Launcher', mag: 1, reserve: 3, damage: 36, interval: 1.67,
    reload: 3.5, spread: 0, pellets: 1, pierce: 1, color: 0xff5d49, kick: .24,
  },
];

export const UPGRADES = [
  ['Machine gun damage', '+35% per level', [60, 120, 220]],
  ['Magazine size', '+25% per level for standard weapons', [45, 95, 160]],
  ['Reload speed', '15% shorter per level', [45, 90, 155]],
  ['Jeep armour', '12% less damage per level', [70, 140, 230]],
  ['Max health', '+20 per level', [55, 110, 190]],
  ['Missile capacity', '+1 reserve slot per level', [60, 125, 210]],
];

export const TYPES = [
  { scale: .82, speed: 7.4, hp: 2, damage: 3, points: 10, color: 0x74483d },
  { scale: 1, speed: 3.6, hp: 4, damage: 5, points: 15, color: 0x4c5961 },
  { scale: 1.95, speed: 2.3, hp: 24, damage: 15, points: 100, color: 0x494537 },
];

export const { clamp, lerp } = THREE.MathUtils;
export const random = (a, b) => lerp(a, b, Math.random());
export const smooth = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
