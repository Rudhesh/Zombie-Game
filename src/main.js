import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import './style.css';

// +X right, +Y up, -Z forward. All timings are in seconds.
const STEP = 1 / 60;
const ROAD = 16;
const EDGE = 6.65;
const RANGE = 210;
const BLAST_RADIUS = 8;
const MISSILE_SPEED = 48;
const MISSILE_RANGE = 125;
const PICKUPS = { med: [15, 25], ammo: [15, 25], missile: [17, 25] };

const STAGES = [
  { name: 'Ruined Downtown', length: 900, sky: 0x827b79, fog: .009,
    light: 0xffdfba, wall: 0x646363, height: [7, 25], interval: [.65, 1.4],
    runners: .35, giants: .07, difficulty: 1, obstacles: 8,
    boss: 'The Brute', hp: 65, color: 0x785243, eyes: 0xffa040 },
  { name: 'Burning Highway', length: 1100, sky: 0xb56845, fog: .007,
    light: 0xffac64, wall: 0x514743, height: [4, 12], interval: [.5, 1.1],
    runners: .57, giants: .09, difficulty: 1.18, obstacles: 13,
    boss: 'The Wrecker', hp: 95, color: 0x68442e, eyes: 0xff5340 },
  { name: 'Outpost Approach', length: 1300, sky: 0x383f54, fog: .008,
    light: 0xaabfff, wall: 0x474d50, height: [4, 10], interval: [.42, .92],
    runners: .34, giants: .28, difficulty: 1.35, obstacles: 16,
    boss: 'The Colossus', hp: 140, color: 0x4d3b60, eyes: 0xc381ff },
];

const WEAPONS = [
  { name: 'Machine Gun', mag: 100, reserve: 200, damage: 1, interval: 1/14,
    reload: 2, spread: .002, pellets: 1, pierce: 1, color: 0xffdc81, kick: .05 },
  { name: 'Shotgun', mag: 8, reserve: 24, damage: 2.3, interval: .67,
    reload: 2.4, spread: .05, pellets: 8, pierce: 1, color: 0xff9259, kick: .19 },
  { name: 'Sniper Rifle', mag: 5, reserve: 15, damage: 20, interval: 1.17,
    reload: 2.8, spread: 0, pellets: 1, pierce: 3, color: 0x8deaff, kick: .13 },
  { name: 'Missile Launcher', mag: 1, reserve: 3, damage: 36, interval: 1.67,
    reload: 3.5, spread: 0, pellets: 1, pierce: 1, color: 0xff5d49, kick: .24 },
];
const UPGRADES = [
  ['Machine gun damage', '+35% per level', [60,120,220]],
  ['Magazine size', '+25% per level for standard weapons', [45,95,160]],
  ['Reload speed', '15% shorter per level', [45,90,155]],
  ['Jeep armour', '12% less damage per level', [70,140,230]],
  ['Max health', '+20 per level', [55,110,190]],
  ['Missile capacity', '+1 reserve slot per level', [60,125,210]],
];
const TYPES = [
  { scale: .82, speed: 7.4, hp: 2, damage: 3, points: 10, color: 0x74483d },
  { scale: 1, speed: 3.6, hp: 4, damage: 5, points: 15, color: 0x4c5961 },
  { scale: 1.95, speed: 2.3, hp: 24, damage: 15, points: 100, color: 0x494537 },
];

const { clamp, lerp } = THREE.MathUtils;
const random = (a,b) => lerp(a,b,Math.random());
const smooth = (a,b,k,dt) => lerp(a,b,1-Math.exp(-k*dt));
const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const $ = s => document.querySelector(s);
const canvas = $('#game');
const hud = $('#hud');
const readout = $('#readout');
const panel = $('#finish');
if (!canvas || !hud || !readout || !panel) {
  throw new Error('index.html needs #game, #hud, #readout and #finish.');
}

function dom(parent, tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  parent.appendChild(node);
  return node;
}
dom(document.head,'style').textContent = `
  [hidden]{display:none!important}
  #hud{z-index:3}
  #finish:not([hidden]){z-index:10;padding:14px}
  #finish section{width:min(720px,100%);max-height:90vh;overflow:auto;
    padding:18px;background:#171b20;border:1px solid #8b7658}
  #finish p{white-space:pre-line}
  #finish button{margin:4px}
  .zz-shop{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
  .zz-card{padding:8px;background:#293038}
  .zz-cross,.zz-bottom,.zz-boss,.zz-title{position:fixed;left:50%;z-index:4;
    transform:translateX(-50%);pointer-events:none;text-align:center}
  .zz-cross{top:50%;transform:translate(-50%,-50%);font:24px monospace;
    color:#fff0b1;text-shadow:0 0 4px #000}
  .zz-bottom{bottom:14px;max-width:98vw}
  .zz-bottom span{display:inline-block;padding:4px 7px;background:#191d21;border:1px solid #777}
  .zz-bottom [aria-current]{background:#f0c275;color:#161616}
  .zz-boss{top:16px;background:#171b20;padding:6px 12px}
  .zz-title{top:37%;background:#171b20;padding:10px;font-size:24px}
  .zz-track{height:8px;width:min(220px,50vw);background:#333}
  .zz-track i{display:block;height:100%;transform-origin:left;transition:transform .15s}
  .zz-damage{position:fixed;inset:0;z-index:2;pointer-events:none;
    background:radial-gradient(ellipse,transparent 42%,#ad160f)}
`;
const controls = hud.querySelector('small') || dom(hud,'small');
controls.textContent = 'A/D steer · W boost · S brake · C camera · Esc pause';
const healthLabel = dom(hud,'div');
const healthFill = dom(dom(hud,'div','','zz-track'),'i');
const notice = dom(hud,'div');
const cross = dom(document.body,'div','+','zz-cross');
const damageOverlay = dom(document.body,'div','','zz-damage');
const bar = dom(document.body,'div','','zz-bottom');
const slots = ['MG','Shotgun','Sniper','Missile'].map((name,i)=>dom(bar,'span',`${i+1} ${name}`));
const bossHud = dom(document.body,'div','','zz-boss');
const bossLabel = dom(bossHud,'div');
const bossFill = dom(dom(bossHud,'div','','zz-track'),'i');
bossFill.style.background = '#eb6151';
const titleCard = dom(document.body,'div','','zz-title');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.FogExp2(0,.009);
const renderer = new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
const camera = new THREE.PerspectiveCamera(65,1,.08,245);
const sun = new THREE.DirectionalLight(0xffffff,2);
sun.position.set(-40,35,15);
scene.add(sun,new THREE.HemisphereLight(0xffe5ce,0x464b4c,1.7));
function resize() {
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect = innerWidth/Math.max(1,innerHeight);
  camera.updateProjectionMatrix();
}
addEventListener('resize',resize);
resize();

const cube = new THREE.BoxGeometry();
const sphere = new THREE.SphereGeometry(1,10,7);
const oct = new THREE.OctahedronGeometry(1);
const tire = new THREE.CylinderGeometry(.44,.44,.32,14);
tire.rotateZ(Math.PI/2);
const materials = new Map();
function material(color) {
  if (!materials.has(color)) materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.9}));
  return materials.get(color);
}
const glow = color => new THREE.MeshBasicMaterial({color});
function mesh(parent,geo,mat,x,y,z,w,h,d) {
  const m = new THREE.Mesh(geo,mat);
  m.position.set(x,y,z);
  m.scale.set(w,h,d);
  parent.add(m);
  return m;
}
function box(parent,color,x,y,z,w,h,d) {
  return mesh(parent,cube,material(color),x,y,z,w,h,d);
}
function group(parent,x=0,y=0,z=0) {
  const g = new THREE.Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}
function batch(parent,color,rows) {
  const m = new THREE.InstancedMesh(cube,material(color),rows.length);
  const matrix = new THREE.Matrix4();
  rows.forEach(([x,y,z,w,h,d],i)=>m.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z)));
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingSphere();
  parent.add(m);
  return m;
}

const jeep = group(scene);
const chassis = box(jeep,0x49563b,0,.82,0,2.05,.55,3.9);
const chassisPaint = chassis.material;
const hurtPaint = glow(0xff8169);
box(jeep,0x536043,0,1.19,-1.3,2,.3,1.1);
box(jeep,0x32392f,0,1.12,1.55,2,.48,.22);
const wheels = [];
for (const x of [-1.04,1.04]) for (const z of [-1.2,1.2]) {
  wheels.push(mesh(jeep,tire,material(0x202225),x,.44,z,1,1,1));
}
function person(parent,x,y,z,color) {
  const g = group(parent,x,y,z);
  box(g,color,0,0,0,.52,.7,.38);
  box(g,0xa8896a,0,.48,0,.32,.34,.3);
  return g;
}
person(jeep,-.48,1.43,-.45,0x47533f);
const gunner = person(jeep,0,1.9,.96,0x47533f);
for (const x of [-.15,.15]) box(gunner,0x373e32,x,-.57,0,.2,.55,.25);
box(jeep,0x383d39,0,1.56,.38,.15,.98,.15);
const mount = group(jeep,0,2.09,.38);
const slide = group(mount);
box(slide,0x303631,0,0,.16,.28,.26,.62);
const barrel = box(slide,0x252927,0,0,.84,.1,.1,.95);
const muzzle = group(slide,0,0,1.34);
const flash = mesh(muzzle,oct,glow(0xffdf88),0,0,.12,.16,.16,.32);

const world = new CANNON.World();
const body = new CANNON.Body({
  type:CANNON.Body.KINEMATIC,
  shape:new CANNON.Box(new CANNON.Vec3(1.2,.6,1.95)),
});
world.addBody(body);

let mode = 'menu', stageIndex = 0, stage = STAGES[0];
let score = 0, points = 0, kills = 0, checkpoint = [0,0,0];
const upgrades = UPGRADES.map(()=>0);
const maxHealth = () => 100+20*upgrades[4];
const magazine = i => i===3 ? 1 : Math.ceil(WEAPONS[i].mag*(1+.25*upgrades[1]));
const capacity = i => WEAPONS[i].reserve+(i===3 ? upgrades[5] : 0);
const ammo = WEAPONS.map(()=>({rounds:0,reserve:0,reload:0,wait:0}));
const keys = new Set();
const pointer = new THREE.Vector2();
const previous = V(), eye = V(), focus = V(), target = V(), baseCamera = V();
let view = 0, selected = 0, firing = false, tapped = false, zoom = false, inside = true;
let health = 100, speed = 18, lateral = 0, crowd = 0, slowed = 0, hurt = 0;
let spawnClock = 0, noteClock = 0, titleClock = 0, elapsed = 0;
let recoil = 0, shake = 0, flashClock = 0, sideSpawn = false;
let accumulator = 0, last = performance.now();
let scenery, towers = [], obstacles = [], wallBatch, windowBatch, gate, survivors = [];
let bossStarted = false, bossBeaten = false;
const pickClock = {};
const hiddenMatrix = new THREE.Matrix4().makeScale(0,0,0);
const amber = glow(0xff8535);
const whiteLamp = glow(0xe0edff);
const pickMaterials = { med:glow(0x60ff99), ammo:glow(0xffcf68), missile:glow(0xff5349) };

function buildStage() {
  if (scenery) {
    scenery.traverse(o=>{ if (o.isInstancedMesh) o.dispose(); });
    scenery.removeFromParent();
  }
  scenery = group(scene);
  towers = [];
  obstacles = [];
  survivors = [];
  const len = stage.length;
  const bridge = d => stageIndex===1 && d>len*.28 && d<len*.73;
  const lane = [], curbs = [], walls = [], windows = [];
  scene.background.setHex(stage.sky);
  scene.fog.color.setHex(stage.sky);
  scene.fog.density = stage.fog;
  sun.color.setHex(stage.light);
  box(scenery,0x303235,0,-.08,-len/2,ROAD,.16,len+150);
  if (stageIndex===1) {
    for (const [a,b] of [[-75,len*.28],[len*.73,len+75]]) {
      box(scenery,0x555148,0,-.25,-(a+b)/2,174,.3,b-a);
    }
    box(scenery,0x344b57,0,-5,-len*.505,220,.2,len*.45);
  } else box(scenery,0x4c4941,0,-.25,-len/2,180,.3,len+150);

  let seed = 73+stageIndex*683;
  function rng() {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  for (let d=-40;d<len+60;d+=10) {
    lane.push([0,.015,-d,.16,.025,4]);
    const h = bridge(d) ? .9 : stageIndex===2 ? .48 : .24;
    for (const s of [-1,1]) curbs.push([s*8.25,h/2,-d,.48,h,9.85]);
  }
  for (let d=-20;d<len-38;d+=stageIndex===0 ? 18 : 34) {
    for (const s of [-1,1]) {
      if (bridge(d)) {
        box(scenery,0x696a64,s*6,-2.5,-d,1.5,5,2);
        continue;
      }
      const w = 5+5*rng();
      const h = lerp(stage.height[0],stage.height[1],rng());
      const x = s*(12+w/2+4*rng()), z = -d, owned = [];
      walls.push([x,h/2,z,w,h,10]);
      for (let y=2;y<h-.5;y+=3) {
        owned.push(windows.length);
        windows.push([x-s*w/2,y,z,.08,1.05,6]);
      }
      towers.push({x,z,w,h,owned,gone:false,
        bounds:new THREE.Box3(V(x-w/2,0,z-5),V(x+w/2,h,z+5))});
      if (stageIndex===2) {
        box(scenery,0x696a64,s*9.4,2.6,z,.28,5.2,.28);
        mesh(scenery,cube,whiteLamp,s*9.4,5.1,z,.9,.35,.55);
        box(scenery,0x696a64,s*10.5,1.8,z,.08,.08,34);
        if (towers.length%5===0) {
          box(scenery,0x555e59,s*11,3.3,z,.5,6.6,.5);
          box(scenery,0x555e59,s*11,7,z,2.5,1.4,3);
        }
      }
    }
  }
  batch(scenery,0xb8a87e,lane);
  batch(scenery,0x827c72,curbs);
  wallBatch = batch(scenery,stage.wall,walls);
  windowBatch = batch(scenery,0x30363b,windows);
  for (let i=0;i<stage.obstacles;i++) {
    const z = -(105+i*(len-240)/stage.obstacles+12*rng());
    const x = (i%2 ? -1 : 1)*(2.3+3*rng());
    const half = stageIndex===1 ? 2.2 : 1.45;
    obstacles.push({x,z,half,used:false});
    box(scenery,stageIndex===2 ? 0x8a867b : 0x4b3932,x,.54,z,half*2,1.08,stageIndex===1?3:2.2);
    if (stageIndex!==2) {
      box(scenery,0x342e2c,x,1.13,z-.35,half*1.5,.6,1.15);
      mesh(scenery,oct,amber,x+.4,1.52,z+.20,.35,.7,.4);
    }
  }
  gate = group(scenery,0,0,-len);
  box(gate,0x465048,0,2.45,0,14.2,4.9,.55);
  for (const x of [-7.5,7.5]) box(scenery,0x515d49,x,3.2,-len,.9,6.4,1.6);
  box(scenery,0x737458,0,6.2,-len,15.7,.7,1.6);
  for (let i=0;i<5;i++) {
    const civilian = person(scenery,-4+i*2,1,-len-5-i%2,0x52627b);
    const hand = group(civilian,.32,.18,0);
    box(hand,0xa8896a,0,.22,0,.14,.46,.15);
    survivors.push(hand);
  }
}

// Audio is optional: gameplay still works if the browser blocks it.
let audio;
const sounds = {};
const activeSounds = new Set();
function enableAudio() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  try {
    if (!audio) {
      audio = new Context();
      const profiles = {
        0:[.09,97,48,.13],1:[.22,68,25,.19],2:[.16,215,32,.15],3:[.28,54,13,.14],
        boom:[.55,56,8,.17],hurt:[.14,70,23,.06],pickup:[.19,620,14,0],
      };
      for (const [name,[time,hz,decay,noise]] of Object.entries(profiles)) {
        const b = audio.createBuffer(1,Math.ceil(time*audio.sampleRate),audio.sampleRate);
        const data = b.getChannelData(0);
        for (let i=0;i<data.length;i++) {
          const t = i/audio.sampleRate;
          data[i] = Math.exp(-decay*t)*(.13*Math.sin(2*Math.PI*hz*t)+noise*random(-1,1));
        }
        sounds[name] = b;
      }
    }
    if (audio.state==='suspended') audio.resume().catch(()=>{});
  } catch (error) {
    console.warn('Game audio unavailable:',error);
  }
}
function sound(name) {
  if (audio?.state!=='running' || !sounds[name]) return;
  const node = audio.createBufferSource();
  node.buffer = sounds[name];
  node.connect(audio.destination);
  activeSounds.add(node);
  node.onended = ()=>{ activeSounds.delete(node); node.disconnect(); };
  node.start();
}
function stopSounds() {
  for (const node of activeSounds) {
    try { node.stop(); } catch {}
  }
}

function pool(count,geo,mat) {
  return Array.from({length:count},()=>{
    const m = mesh(scene,geo,mat,0,0,0,1,1,1);
    m.visible = false;
    return {m,v:V(),life:0,total:0,size:0,spin:V()};
  });
}
function take(list) {
  return list.find(p=>!p.m.visible) || list.reduce((a,b)=>a.life<b.life?a:b);
}
const debris = pool(48,cube,material(0x646363));
const missiles = pool(4,oct,amber);
const rocks = pool(4,cube,material(0x69615a));
const smoke = pool(48,sphere,amber);
const fire = pool(6,sphere,amber);
for (const p of smoke) p.m.material = new THREE.MeshBasicMaterial({
  color:0x99918a,transparent:true,depthWrite:false,
});
for (const p of fire) p.m.material = new THREE.MeshBasicMaterial({
  color:0xffab42,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
});
function puff(list,p,size,life) {
  const e = take(list);
  e.m.position.copy(p);
  e.m.scale.setScalar(size);
  e.m.material.opacity = list===fire ? 1 : .4;
  e.life = e.total = life;
  e.size = size;
  e.m.visible = true;
}
function line(color) {
  const g = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(new Float32Array(6),3);
  attr.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',attr);
  const m = new THREE.Line(g,new THREE.LineBasicMaterial({color,transparent:true,depthWrite:false}));
  m.visible = false;
  m.frustumCulled = false;
  scene.add(m);
  return {m,attr,life:0};
}
const beams = Array.from({length:32},()=>line(0xffdc81));
const laser = line(0xff3038);
function drawLine(e,a,b) {
  e.attr.setXYZ(0,a.x,a.y,a.z);
  e.attr.setXYZ(1,b.x,b.y,b.z);
  e.attr.needsUpdate = true;
  e.m.visible = true;
}
function trace(a,b,color) {
  const t = take(beams);
  t.m.material.color.setHex(color);
  t.m.material.opacity = 1;
  t.life = .065;
  drawLine(t,a,b);
}
function effects(dt) {
  recoil *= Math.exp(-18*dt);
  shake *= Math.exp(-12*dt);
  slide.position.z = -recoil;
  flash.visible = (flashClock-=dt)>0;
  for (const t of beams) {
    if (!t.m.visible) continue;
    t.m.visible = (t.life-=dt)>0;
    t.m.material.opacity = Math.max(0,t.life/.065);
  }
  for (const list of [smoke,fire]) for (const p of list) {
    if (!p.m.visible) continue;
    const t = clamp((p.life-=dt)/p.total,0,1);
    p.m.visible = t>0;
    p.m.scale.setScalar(p.size+(1-t)*(list===fire?4:2*p.size));
    p.m.material.opacity = list===fire ? t*t : .4*t;
    if (list===smoke) p.m.position.y += .6*dt;
  }
  for (const p of debris) {
    if (!p.m.visible) continue;
    p.m.visible = (p.life-=dt)>0;
    p.v.y -= 10*dt;
    p.m.position.addScaledVector(p.v,dt);
    p.m.rotation.x += p.spin.x*dt;
    p.m.rotation.y += p.spin.y*dt;
    p.m.rotation.z += p.spin.z*dt;
    const floor = p.m.scale.y/2;
    if (p.m.position.y<floor) {
      p.m.position.y = floor;
      p.v.set(p.v.x*.65,Math.abs(p.v.y)*.25,p.v.z*.65);
    }
  }
}

const enemies = [];
const white = glow(0xffe9d9);
const bossEyes = STAGES.map(s=>glow(s.eyes));
function enemy(isBoss=false) {
  const root = group(scene), torso = group(root);
  const shirt = box(torso,0x4c5961,0,1.04,0,.55,.57,.34);
  box(torso,0x858c68,0,1.52,.02,.35,.38,.33);
  const arms = [], legs = [], eyes = [], parts = [];
  for (const s of [-1,1]) {
    const a = group(torso,s*.34,1.23,0);
    const l = group(root,s*.15,.8,0);
    box(a,0x788163,0,-.04,.25,.17,.17,.58);
    box(l,0x373b36,0,-.39,0,.21,.78,.24);
    arms.push(a); legs.push(l);
    if (isBoss) eyes.push(mesh(torso,cube,bossEyes[0],s*.08,1.56,.19,.065,.05,.035));
  }
  const e = {root,torso,shirt,arms,legs,eyes,parts,isBoss,state:'free',push:V()};
  root.traverse(m=>{
    if (!m.isMesh || eyes.includes(m)) return;
    m.userData.target = e;
    m.userData.paint = m.material;
    parts.push(m);
  });
  root.visible = false;
  return e;
}
const boss = enemy(true);
function paint(e,hit) {
  for (const m of e.parts) m.material = hit ? white : m.userData.paint;
}
function hide(e) { e.state = 'free'; e.root.visible = false; }
function activate(e,type,x,z) {
  Object.assign(e,{type,hp:type.hp,speed:type.speed,phase:random(0,6),
    attack:.10,swing:0,blink:0,death:0,state:'alive'});
  e.push.set(0,0,0);
  e.root.visible = true;
  e.root.position.set(x,0,z);
  e.root.rotation.set(0,0,0);
  e.root.scale.setScalar(type.scale);
  e.torso.position.set(0,0,0);
  e.torso.rotation.set(0,0,0);
  for (const limb of e.arms.concat(e.legs)) limb.rotation.set(0,0,0);
  e.shirt.userData.paint = material(type.color);
  paint(e,false);
}
function message(text,time=1.8) { notice.textContent = text; noteClock = time; }
function damagePlayer(value) {
  health = Math.max(0,health-value*(1-.12*upgrades[3]));
  hurt = .24;
  sound('hurt');
}
function damageEnemy(e,value) {
  if (e.state!=='alive') return;
  e.hp = Math.max(0,e.hp-value);
  e.blink = .09;
  paint(e,true);
  if (e.hp>0) return;
  e.state = 'dying';
  e.death = 0;
  score += e.type.points;
  points += e.type.points;
  kills++;
  if (e.isBoss) {
    bossBeaten = true;
    for (const r of rocks) r.m.visible = false;
    message('Boss defeated. Checkpoint opening.',2.5);
  }
}
function fadeEnemy(e,dt) {
  if (e.blink>0 && (e.blink-=dt)<=0) paint(e,false);
  if (e.state==='dying') {
    e.death += dt;
    e.root.rotation.x = -Math.PI/2*Math.min(1,e.death/.4)**2;
    if (e.death>=1) hide(e);
  }
}
function walk(e,dx,dz,speed,dt,stop=0) {
  const d = Math.hypot(dx,dz);
  const p = e.root.position;
  if (d>.001) {
    const k = Math.min(speed*dt,Math.max(0,d-stop))/d;
    p.x += dx*k; p.z += dz*k;
    e.root.rotation.y = Math.atan2(dx,dz);
  }
  e.phase += dt*(3+speed);
  const s = Math.sin(e.phase);
  e.torso.position.set(0,.035*Math.abs(s),0);
  e.torso.rotation.x = 0;
  e.arms[0].rotation.x = .18+.16*s;
  e.arms[1].rotation.x = .18-.16*s;
  e.legs[0].rotation.x = .36*s;
  e.legs[1].rotation.x = -.36*s;
}
function spawnEnemy() {
  let e = enemies.find(z=>z.state==='free');
  if (!e && enemies.length<40) { e = enemy(); enemies.push(e); }
  if (!e) return;
  const r = Math.random();
  const type = TYPES[r<stage.giants?2:r<stage.giants+stage.runners?0:1];
  const z = Math.max(-stage.length+45,body.position.z-random(70,110));
  if (z>=body.position.z) return;
  let x = random(-6.5,6.5);
  const onBridge = stageIndex===1 && -z>stage.length*.28 && -z<stage.length*.73;
  if (sideSpawn && !onBridge) {
    const s = Math.random()<.5?-1:1;
    let edge = 17;
    for (const t of towers) {
      if (!t.gone && Math.sign(t.x)===s && Math.abs(t.z-z)<6) {
        edge = Math.min(edge,Math.abs(t.x)-t.w/2-type.scale/2);
      }
    }
    x = s*random(9,Math.max(9,edge));
  }
  sideSpawn = !sideSpawn;
  activate(e,type,x,z);
}
function updateEnemies(dt) {
  if (!bossStarted && -body.position.z<stage.length-125 && (spawnClock-=dt)<=0) {
    spawnEnemy();
    spawnClock = random(...stage.interval);
  }
  crowd = 0;
  for (const e of enemies) {
    if (e.state==='free') continue;
    const p = e.root.position;
    p.addScaledVector(e.push,dt);
    e.push.multiplyScalar(Math.exp(-7*dt));
    fadeEnemy(e,dt);
    if (e.state!=='alive') continue;
    if (p.z>body.position.z+20) { hide(e); continue; }
    const dx = body.position.x-p.x, dz = body.position.z-p.z;
    const d = Math.hypot(dx,dz);
    if (d<4.5) crowd++;
    if (d>2.5) {
      e.attack = .10;
      walk(e,dx,dz,e.speed,dt);
    } else {
      if (d>.001) e.root.rotation.y = Math.atan2(dx,dz);
      if ((e.attack-=dt)<=0) {
        damagePlayer(e.type.damage*stage.difficulty);
        e.attack += .8;
        e.swing = .22;
      }
      e.swing = Math.max(0,e.swing-dt);
      const lunge = Math.sin(Math.PI*e.swing/.22);
      e.torso.position.set(0,0,.22*lunge);
      e.arms[0].rotation.x = -.5+lunge;
      e.arms[1].rotation.x = -.2+.5*lunge;
      if (health<=0) return;
    }
  }
}

const arena = () => -stage.length+38;
function launchRock(p) {
  const r = rocks.find(e=>!e.m.visible);
  if (!r) return;
  const flight = .75;
  r.m.position.set(p.x,3.1,p.z+1);
  r.v.set((boss.lockX-r.m.position.x)/flight,
    (.8-r.m.position.y)/flight+5*flight,(body.position.z-r.m.position.z)/flight);
  r.m.scale.setScalar(.75);
  r.life = 1.05;
  r.m.visible = true;
}
function updateBoss(dt) {
  if (!bossStarted && body.position.z<=-stage.length+92) {
    bossStarted = true;
    activate(boss,{hp:stage.hp,scale:3+stageIndex*.45,speed:3,
      points:150+stageIndex*75,color:stage.color},0,-stage.length+17);
    boss.action = 'wait'; boss.timer = 1.5;
    for (const e of boss.eyes) e.material = bossEyes[stageIndex];
    message(`${stage.boss} blocks the checkpoint.`,2.5);
  }
  if (!bossStarted) return;
  fadeEnemy(boss,dt);
  if (boss.state!=='alive' || body.position.z>arena()+.5) return;
  const p = boss.root.position;
  const dx = body.position.x-p.x, dz = body.position.z-p.z, d = Math.hypot(dx,dz);
  if (d>.001) boss.root.rotation.y = Math.atan2(dx,dz);
  boss.timer -= dt;
  if (boss.action==='wait') {
    if (stageIndex===2) walk(boss,dx,dz,4,dt,7);
    if (boss.timer>0) return;
    boss.lockX = body.position.x;
    boss.action = 'windup'; boss.timer = .8;
    message(['Charge incoming. Steer sideways.','Debris incoming. Change lanes.',
      'Ground slam incoming. Move away.'][stageIndex],1.1);
  } else if (boss.action==='windup') {
    for (const a of boss.arms) a.rotation.x = -1.25;
    if (boss.timer>0) return;
    for (const a of boss.arms) a.rotation.x = .25;
    if (stageIndex===0) {
      boss.action = 'charge'; boss.timer = 1.5; boss.hit = false;
      return;
    }
    if (stageIndex===1) launchRock(p);
    else {
      puff(smoke,p,1.2,.6); shake = .16; sound('boom');
      if (d<8.2) damagePlayer(20*stage.difficulty);
      for (const e of enemies) {
        if (e.state==='alive' && e.root.position.distanceToSquared(p)<81) {
          e.push.subVectors(e.root.position,p).setY(0).normalize().multiplyScalar(12);
        }
      }
    }
    boss.action = 'wait'; boss.timer = 2.3;
  } else if (boss.action==='charge') {
    walk(boss,boss.lockX-p.x,arena()+.5-p.z,18,dt);
    if (!boss.hit && Math.hypot(body.position.x-p.x,body.position.z-p.z)<3.1) {
      boss.hit = true; damagePlayer(18);
    }
    if (boss.timer<=0) { boss.action='retreat'; boss.timer=2.1; }
  } else {
    walk(boss,-p.x,-stage.length+17-p.z,12,dt);
    if (boss.timer<=0) { boss.action='wait'; boss.timer=1.2; }
  }
}
function updateRocks(dt) {
  for (const r of rocks) {
    if (!r.m.visible) continue;
    const p = r.m.position;
    r.v.y -= 10*dt;
    p.addScaledVector(r.v,dt);
    r.m.rotation.x += 4*dt;
    r.life -= dt;
    if (Math.abs(p.z-body.position.z)<2 && Math.abs(p.x-body.position.x)<1.5 && p.y<2.7 && p.y>=0) {
      damagePlayer(16*stage.difficulty);
      r.m.visible = false;
    } else if (r.life<=0 || p.y<0) r.m.visible = false;
  }
}

const crates = Object.keys(PICKUPS).flatMap(kind=>Array.from({length:3},()=>{
  const g = group(scene);
  const color = {med:0x246440,ammo:0x756134,missile:0x842820}[kind];
  box(g,color,0,0,0,1.15,.8,1);
  mesh(g,cube,pickMaterials[kind],0,.42,0,.28,.05,.88);
  for (const z of [-.51,.51]) {
    mesh(g,cube,pickMaterials[kind],0,0,z,.65,.14,.04);
    if (kind==='med') mesh(g,cube,pickMaterials[kind],0,0,z,.15,.6,.04);
  }
  g.visible = false;
  return {g,kind};
}));
function updatePickups(dt) {
  for (const kind of Object.keys(PICKUPS)) {
    if ((pickClock[kind]-=dt)>0) continue;
    pickClock[kind] = random(...PICKUPS[kind]);
    const z = body.position.z-65;
    const c = crates.find(p=>p.kind===kind && !p.g.visible);
    if (!c || z<-stage.length+50) continue;
    let x = random(-5.8,5.8);
    for (const o of crates) {
      if (o.g.visible && Math.abs(o.g.position.z-z)<3 && Math.abs(o.g.position.x-x)<3) {
        x = o.g.position.x>0?-4:4;
      }
    }
    c.g.position.set(x,.62,z);
    c.g.visible = true;
  }
  for (const c of crates) {
    if (!c.g.visible) continue;
    const p = c.g.position;
    p.y = .62+.12*Math.sin(elapsed*3);
    c.g.rotation.y += .75*dt;
    if (p.z>body.position.z+12) { c.g.visible=false; continue; }
    if (Math.hypot(p.x-body.position.x,p.z-body.position.z)>1.65) continue;
    if (c.kind==='med') {
      health = Math.min(maxHealth(),health+20);
      message('Medical crate collected');
    } else if (c.kind==='missile') {
      const s = ammo[3];
      if (s.rounds===0 && !s.reload) s.rounds = 1;
      else s.reserve = Math.min(capacity(3),s.reserve+1);
      message('Missile crate collected');
    } else {
      for (let i=0;i<3;i++) {
        const s = ammo[i];
        if (selected===i) { s.rounds=magazine(i); s.reserve=capacity(i); s.reload=0; }
        else s.reserve = Math.min(capacity(i),s.reserve+Math.ceil(magazine(i)/4));
      }
      message(selected===3?'Standard ammo added. Missiles unchanged.':'Ammo crate collected');
    }
    c.g.visible = false;
    sound('pickup');
  }
}

const up = V(0,1,0), right = V(1,0,0), forwardAxis = V(0,0,1);
const ground = new THREE.Plane(up,0);
const sight = new THREE.Raycaster();
const ray = new THREE.Raycaster();
sight.far = RANGE;
const meshes = [], hits = [], seen = new Set();
const aim = V(), origin = V(), direction = V(), forward = V(), sx = V(), sy = V();
const end = V(), candidate = V(), dust = V();
function targets() {
  meshes.length = 0;
  for (const e of enemies) addTarget(e);
  addTarget(boss);
}
function addTarget(e) {
  if (e.state!=='alive') return;
  e.root.updateMatrixWorld(true);
  for (const part of e.parts) meshes.push(part);
}
function query(r) {
  hits.length = 0;
  r.intersectObjects(meshes,false,hits);
  return hits;
}
function sceneryHit(r,limit,out) {
  let best = Infinity;
  if (r.intersectPlane(ground,candidate)) {
    const d = r.origin.distanceTo(candidate);
    if (d<=limit) { best=d; out.copy(candidate); }
  }
  for (const t of towers) {
    if (t.gone || Math.abs(t.z-r.origin.z)>Math.min(best,limit)+5) continue;
    if (!r.intersectBox(t.bounds,candidate)) continue;
    const d = r.origin.distanceTo(candidate);
    if (d<=limit && d<best) { best=d; out.copy(candidate); }
  }
  return best;
}
function updateAim() {
  sight.setFromCamera(pointer,camera);
  sight.ray.at(RANGE,aim);
  const block = sceneryHit(sight.ray,RANGE,aim);
  for (const hit of query(sight)) {
    if (hit.distance>=block) break;
    if (hit.object.userData.target.state!=='alive') continue;
    aim.copy(hit.point);
    break;
  }
  mount.lookAt(aim);
  mount.updateWorldMatrix(true,true);
  laser.m.visible = mode==='play' && selected===2 && zoom;
  if (laser.m.visible) {
    muzzle.getWorldPosition(origin);
    drawLine(laser,origin,aim);
  }
}
function destroyTower(t,i) {
  t.gone = true;
  wallBatch.setMatrixAt(i,hiddenMatrix);
  wallBatch.instanceMatrix.needsUpdate = true;
  for (const j of t.owned) windowBatch.setMatrixAt(j,hiddenMatrix);
  windowBatch.instanceMatrix.needsUpdate = true;
  for (let n=0;n<6;n++) {
    const p = take(debris);
    p.m.material = material(stage.wall);
    p.m.position.set(t.x+random(-t.w*.35,t.w*.35),t.h*(n+.5)/6,t.z+random(-3,3));
    p.m.scale.set(random(.8,1.8),random(.7,1.6),random(.8,1.8));
    p.m.rotation.set(0,0,0);
    p.v.set(random(-3,3),random(-1,3),random(-3,3));
    p.spin.set(random(-3,3),random(-3,3),random(-3,3));
    p.life=2.6; p.m.visible=true;
  }
  dust.set(t.x,1.3,t.z);
  puff(smoke,dust,2,1.05);
}
function blastEnemy(e,p) {
  if (e.state!=='alive') return;
  const q = e.root.position;
  const d = Math.hypot(q.x-p.x,q.y+e.type.scale*.8-p.y,q.z-p.z);
  if (d>=BLAST_RADIUS) return;
  const strength = 1-d/BLAST_RADIUS;
  if (!e.isBoss) e.push.subVectors(q,p).setY(0).normalize().multiplyScalar(11*strength);
  damageEnemy(e,WEAPONS[3].damage*strength);
}
function explode(p) {
  puff(fire,p,.45,.4);
  puff(smoke,p,1.4,.9);
  shake = Math.max(shake,.16);
  sound('boom');
  for (const e of enemies) blastEnemy(e,p);
  blastEnemy(boss,p);
  for (let i=0;i<towers.length;i++) {
    const t = towers[i];
    if (!t.gone && t.bounds.distanceToPoint(p)<=BLAST_RADIUS) destroyTower(t,i);
  }
}
function updateMissiles(dt) {
  if (dt<=0) return;
  for (const p of missiles) {
    if (!p.m.visible) continue;
    const segment = Math.min(MISSILE_SPEED*dt,p.life);
    ray.set(p.m.position,p.v);
    ray.far = segment;
    ray.ray.at(segment,end);
    const block = sceneryHit(ray.ray,segment,end);
    let impact = Number.isFinite(block);
    for (const hit of query(ray)) {
      if (hit.distance>=block) break;
      if (hit.object.userData.target.state!=='alive') continue;
      end.copy(hit.point); impact=true; break;
    }
    p.m.position.copy(end);
    p.life -= segment;
    if (impact || p.life<=.0001) {
      p.m.visible = false;
      explode(p.m.position);
    } else if ((p.trail-=dt)<=0) {
      puff(smoke,p.m.position,.13,.45);
      p.trail = .04;
    }
  }
}
function equip(i) {
  selected = (i+WEAPONS.length)%WEAPONS.length;
  firing = tapped = zoom = false;
  laser.m.visible = false;
  barrel.scale.x = barrel.scale.y = [.10,.18,.075,.26][selected];
  slots.forEach((s,j)=>{
    if (j===selected) s.setAttribute('aria-current','true');
    else s.removeAttribute('aria-current');
  });
}
function reload(i=selected) {
  const s = ammo[i];
  if (mode!=='play' || s.reload>0 || s.reserve<=0 || s.rounds>=magazine(i)) return;
  s.reload = WEAPONS[i].reload*(1-.15*upgrades[2]);
  if (i===selected) tapped = false;
}
function shoot() {
  const w = WEAPONS[selected], s = ammo[selected];
  muzzle.getWorldPosition(origin);
  forward.subVectors(aim,origin);
  if (forward.lengthSq()<1e-6) mount.getWorldDirection(forward);
  forward.normalize();
  if (selected===3) {
    const p = missiles.find(m=>!m.m.visible);
    if (!p) return false;
    p.m.position.copy(origin);
    p.m.scale.set(.18,.18,.54);
    p.m.quaternion.setFromUnitVectors(forwardAxis,forward);
    p.v.copy(forward);
    p.life = MISSILE_RANGE; p.trail=0; p.m.visible=true;
  } else {
    sx.crossVectors(forward,Math.abs(forward.y)>.98?right:up).normalize();
    sy.crossVectors(sx,forward).normalize();
    for (let i=0;i<w.pellets;i++) {
      direction.copy(forward).addScaledVector(sx,random(-w.spread,w.spread))
        .addScaledVector(sy,random(-w.spread,w.spread)).normalize();
      ray.set(origin,direction);
      ray.far = RANGE;
      ray.ray.at(RANGE,end);
      const block = sceneryHit(ray.ray,RANGE,end);
      seen.clear();
      for (const hit of query(ray)) {
        if (hit.distance>=block) break;
        const e = hit.object.userData.target;
        if (e.state!=='alive' || seen.has(e)) continue;
        seen.add(e);
        const factor = selected===0 ? 1+.35*upgrades[0]
          : selected===1 ? Math.max(.25,1-hit.distance/55) : 1;
        damageEnemy(e,w.damage*factor);
        if (seen.size>=w.pierce) { end.copy(hit.point); break; }
      }
      trace(origin,end,w.color);
    }
  }
  const size = [.16,.29,.22,.34][selected];
  flash.scale.set(size,size,2*size);
  flash.visible=true; flashClock=.04;
  recoil=w.kick; shake=Math.max(shake,w.kick*.28);
  sound(selected);
  if (--s.rounds===0) reload();
  return true;
}
function updateWeapons(dt) {
  targets();
  updateMissiles(dt);
  updateAim();
  for (let i=0;i<ammo.length;i++) {
    const s = ammo[i];
    if (s.reload>0) {
      s.reload = Math.max(0,s.reload-dt);
      if (s.reload===0) {
        const n = Math.min(magazine(i)-s.rounds,s.reserve);
        s.rounds+=n; s.reserve-=n;
      }
    }
    const active = i===selected && (firing || tapped) && !s.reload && s.rounds>0;
    s.wait = active ? s.wait-dt : Math.max(0,s.wait-dt);
  }
  const s = ammo[selected];
  if ((firing || tapped) && !s.rounds) { tapped=false; reload(); }
  while ((firing || tapped) && s.wait<=0 && s.rounds>0 && !s.reload) {
    if (!shoot()) break;
    tapped=false;
    s.wait+=WEAPONS[selected].interval;
  }
}

function updateCamera(dt,snap=false) {
  const {x,z} = jeep.position;
  if (view===0) { eye.set(x*.88,4.7,z+8); target.set(x,1.3,z-6); }
  else if (view===1) { eye.set(x,21,z+3); target.set(x,0,z-1); }
  else { eye.set(x,2.42,z+.81); target.set(x,2.12,z-18); }
  const t = snap?1:1-Math.exp(-8*dt);
  baseCamera.lerp(eye,t);
  focus.lerp(target,t);
  camera.position.copy(baseCamera);
  if (!reducedMotion && mode==='play') {
    const v = shake+.09*hurt/.24;
    camera.position.x+=random(-v,v);
    camera.position.y+=random(-v,v);
  }
  camera.lookAt(focus);
  const fov = mode==='play' && selected===2 && zoom ? 32 : 65;
  const next = snap ? fov : smooth(camera.fov,fov,14,dt);
  if (Math.abs(next-camera.fov)>.001) {
    camera.fov=next;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld(true);
  gunner.visible = view!==2 && camera.position.distanceToSquared(
    candidate.set(x,2.42,z+.96)
  )>1.35**2;
}
function updateHud() {
  const s = ammo[selected];
  const distance = Math.max(0,Math.ceil(stage.length+jeep.position.z));
  const info = s.reload>0 ? `Reloading ${s.reload.toFixed(1)} s` : `${s.rounds}/${magazine(selected)} + ${s.reserve}`;
  readout.textContent = `Stage ${stageIndex+1}/3 · ${['Chase','Top-down','Gunner'][view]} · `+
    `${Math.round(speed*3.6)} km/h · ${distance} m | ${WEAPONS[selected].name}: ${info} | `+
    `Score ${score} · Kills ${kills} · Points ${points}`;
  const fraction = health/maxHealth();
  healthLabel.textContent = `Health ${Math.ceil(health)}/${maxHealth()}${fraction<.3?' · LOW':''}`;
  healthFill.style.transform = `scaleX(${fraction})`;
  healthFill.style.background = fraction<.3?'#ef534d':fraction<.6?'#f2a24b':'#66cc73';
  const pulse = mode==='play' && fraction<.3 ? (reducedMotion?.17:.18+.1*Math.sin(elapsed*5)) : 0;
  damageOverlay.style.opacity = String(Math.max(.8*hurt/.24,pulse));
  chassis.material = hurt>.14?hurtPaint:chassisPaint;
  cross.hidden = mode!=='play' || !inside;
  bar.hidden = mode!=='play';
  bossHud.hidden = mode!=='play' || boss.state!=='alive';
  if (!bossHud.hidden) {
    bossLabel.textContent = `${stage.boss} · ${Math.ceil(boss.hp)}/${stage.hp}`;
    bossFill.style.transform = `scaleX(${boss.hp/stage.hp})`;
  }
  titleCard.hidden = mode!=='play' || titleClock<=0;
  titleCard.style.opacity = String(clamp(titleClock/.65,0,1));
}

function clearInput() { keys.clear(); firing=tapped=zoom=false; }
function setMode(next) {
  mode=next;
  clearInput();
  laser.m.visible=false;
  if (next!=='play') stopSounds();
}
function screen(title,text) {
  panel.replaceChildren();
  const section = dom(panel,'section');
  dom(section,'h1',title);
  dom(section,'p',text);
  panel.hidden=false;
  canvas.style.cursor='default';
  return section;
}
function button(parent,label,action) {
  const b=dom(parent,'button',label);
  b.type='button';
  b.addEventListener('click',action);
  return b;
}
function mainMenu() {
  setMode('menu');
  const section=screen('Zombie Jeep Shooter',
    'Reach three checkpoints and rescue the survivors.\n'+
    'A/D or ←/→ steer · W boost · S brake · C camera · Esc pause\n'+
    'Mouse aim · Left click fire · R reload · 1–4 or wheel switch · Right click sniper zoom');
  button(section,'Start',()=>{
    enableAudio();
    upgrades.fill(0);
    score=points=kills=0;
    enterStage(0);
  }).focus();
}
function pause() {
  setMode('pause');
  const section=screen('Paused',stage.name);
  button(section,'Resume',resume).focus();
  button(section,'Restart Stage',retry);
  button(section,'Main Menu',mainMenu);
}
function resume() {
  setMode('play');
  panel.hidden=true;
  canvas.style.cursor='none';
  last=performance.now();
}
function retry() {
  [score,points,kills]=checkpoint;
  enterStage(stageIndex);
}
function finishStage() {
  if (stageIndex===STAGES.length-1) {
    setMode('complete');
    const section=screen('Mission Complete',`The survivors were saved.\nScore ${score} · Kills ${kills}`);
    button(section,'Main Menu',mainMenu).focus();
    return;
  }
  setMode('shop');
  const section=screen('Checkpoint Secured',`${stage.name} complete. The survivors here are safe.`);
  const wallet=dom(section,'div');
  const grid=dom(section,'div','','zz-shop');
  const next=button(section,'Continue',()=>enterStage(stageIndex+1));
  function refresh() {
    wallet.textContent=`Spendable points: ${points} · Total score: ${score}`;
    grid.replaceChildren();
    return UPGRADES.map(([name,detail,costs],i)=>{
      const card=dom(grid,'div','','zz-card');
      dom(card,'strong',name);
      const cost=costs[upgrades[i]];
      dom(card,'div',`Level ${upgrades[i]}/${costs.length}. ${detail}.`);
      const buy=button(card,cost===undefined?'Maxed':`Buy · ${cost} points`,()=>{
        if (cost===undefined || points<cost) return;
        points-=cost;
        upgrades[i]++;
        const fresh=refresh()[i];
        (fresh.disabled?next:fresh).focus();
      });
      buy.disabled=cost===undefined || points<cost;
      return buy;
    });
  }
  refresh();
  next.focus();
}
function fail() {
  setMode('failed');
  const distance=clamp(Math.floor(-body.position.z),0,stage.length);
  const section=screen('Mission Failed',`${stage.name} · ${distance}/${stage.length} m\n`+
    `Score ${score} · Kills ${kills}\nRetry keeps purchased upgrades and resets this attempt’s earnings.`);
  button(section,'Retry Stage',retry).focus();
  button(section,'Main Menu',mainMenu);
}
function resetStage(i) {
  stageIndex=i; stage=STAGES[i];
  buildStage();
  for (const e of enemies) hide(e);
  hide(boss);
  bossStarted=bossBeaten=false;
  for (const c of crates) c.g.visible=false;
  for (const list of [debris,missiles,rocks,smoke,fire,beams]) {
    for (const p of list) p.m.visible=false;
  }
  flash.visible=laser.m.visible=false;
  meshes.length=hits.length=0;
  health=maxHealth();
  speed=18;
  lateral=crowd=slowed=hurt=spawnClock=noteClock=elapsed=recoil=shake=flashClock=0;
  view=accumulator=0;
  slide.position.z=0;
  sideSpawn=Math.random()<.5;
  notice.textContent='';
  for (const name of Object.keys(PICKUPS)) pickClock[name]=random(...PICKUPS[name]);
  ammo.forEach((s,j)=>Object.assign(s,{
    rounds:j===3?0:magazine(j),reserve:j===3?0:capacity(j),reload:0,wait:0,
  }));
  equip(0);
  body.position.set(0,.65,0);
  body.velocity.setZero();
  previous.set(0,0,0);
  jeep.position.set(0,0,0);
  for (const w of wheels) w.rotation.x=0;
  pointer.set(0,0);
  cross.style.left=cross.style.top='50%';
  inside=true;
  titleCard.textContent=`Stage ${i+1}: ${stage.name}`;
  titleClock=2.5;
  updateCamera(0,true);
  updateAim();
  updateHud();
}
function enterStage(i) {
  checkpoint=[score,points,kills];
  setMode('play');
  resetStage(i);
  panel.hidden=true;
  canvas.style.cursor='none';
  last=performance.now();
}

function setPointer(e) {
  const r=canvas.getBoundingClientRect();
  pointer.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
  cross.style.left=`${e.clientX}px`;
  cross.style.top=`${e.clientY}px`;
}
canvas.style.touchAction='none';
canvas.addEventListener('pointermove',e=>{inside=true;setPointer(e);});
canvas.addEventListener('pointerdown',e=>{
  if (mode!=='play') return;
  inside=true;
  setPointer(e);
  if (e.button===0) { enableAudio(); firing=true; tapped=!ammo[selected].reload; }
  if (e.button===2) zoom=selected===2;
});
canvas.addEventListener('pointerleave',()=>{inside=false;firing=tapped=zoom=false;});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
  if (mode!=='play' || !e.deltaY) return;
  e.preventDefault();
  equip(selected+Math.sign(e.deltaY));
},{passive:false});
addEventListener('pointerup',e=>{
  if (e.button===0) firing=false;
  if (e.button===2) zoom=false;
});
addEventListener('pointercancel',clearInput);
addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && mode==='play') pause();
  last=performance.now();
});
addEventListener('keydown',e=>{
  if (e.code==='Escape' && !e.repeat) {
    if (mode==='play') pause();
    else if (mode==='pause') resume();
    return;
  }
  if (mode!=='play') return;
  if (e.code==='ArrowLeft' || e.code==='ArrowRight') e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code==='KeyC') view=(view+1)%3;
  if (e.code==='KeyR') reload();
  if (/^Digit[1-4]$/.test(e.code)) equip(Number(e.code.slice(-1))-1);
});
addEventListener('keyup',e=>keys.delete(e.code));

function tick() {
  previous.set(body.position.x,0,body.position.z);
  const steer=Number(keys.has('KeyD')||keys.has('ArrowRight'))-
    Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  let desired=keys.has('KeyS')?6:keys.has('KeyW')?32:18;
  desired*=1-Math.min(.32,.065*crowd);
  if (health<maxHealth()*.3) desired*=.88;
  if (slowed>0) desired*=.55;
  if (!bossBeaten) {
    const gap=body.position.z-arena();
    if (gap<55) desired=Math.min(desired,Math.max(0,gap*.8+2));
  }
  speed=smooth(speed,desired,2.5,STEP);
  lateral=smooth(lateral,steer*7.5,8,STEP);
  body.velocity.set(lateral,0,-speed);
  world.step(STEP);
  body.position.x=clamp(body.position.x,-EDGE,EDGE);
  if (!bossBeaten && body.position.z<=arena()) {
    body.position.z=arena();
    body.velocity.z=speed=0;
  }
  body.position.z=Math.max(-stage.length,body.position.z);
  elapsed+=STEP;
  hurt=Math.max(0,hurt-STEP);
  slowed=Math.max(0,slowed-STEP);
  for (const o of obstacles) {
    if (o.used || Math.abs(body.position.z-o.z)>2.7 ||
        Math.abs(body.position.x-o.x)>o.half+.85) continue;
    o.used=true; slowed=1.35; speed*=.65;
    damagePlayer(7*stage.difficulty);
    message('Obstacle hit. Speed reduced.');
  }
  if (health>0) updateEnemies(STEP);
  if (health>0) updateBoss(STEP);
  if (health>0) updateRocks(STEP);
  if (health<=0) { fail(); return; }
  updatePickups(STEP);
  if (bossBeaten) gate.position.y=Math.min(6,gate.position.y+STEP*5);
  survivors.forEach((arm,i)=>{arm.rotation.z=-.38+.55*Math.sin(elapsed*6+i);});
  if (bossBeaten && body.position.z<=-stage.length) { finishStage(); return; }
  for (const w of wheels) w.rotation.x-=speed*STEP/.44;
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt=clamp((now-last)/1000,0,.08);
  last=now;
  const x=jeep.position.x, z=jeep.position.z;
  if (mode==='play') {
    accumulator+=dt;
    while (accumulator>=STEP && mode==='play') {
      tick();
      accumulator-=STEP;
    }
  }
  const alpha=mode==='play'||mode==='pause'?clamp(accumulator/STEP,0,1):1;
  jeep.position.set(lerp(previous.x,body.position.x,alpha),0,lerp(previous.z,body.position.z,alpha));
  baseCamera.x+=jeep.position.x-x; baseCamera.z+=jeep.position.z-z;
  focus.x+=jeep.position.x-x; focus.z+=jeep.position.z-z;
  if (mode==='play') {
    effects(dt);
    titleClock=Math.max(0,titleClock-dt);
    if (noteClock>0 && (noteClock-=dt)<=0) notice.textContent='';
  }
  updateCamera(mode==='pause'?0:dt);
  if (mode==='play') updateWeapons(dt);
  updateHud();
  renderer.render(scene,camera);
}

resetStage(0);
mainMenu();
requestAnimationFrame(frame);