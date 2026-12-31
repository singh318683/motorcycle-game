import * as THREE from 'three';
import './style.css';
import { Assets } from './assets.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { resolveQuality } from './quality.js';
import { loadSave, writeSave, PAINTS, KITS, GLOWS, isUnlocked, unlockItem } from './save.js';
import { createBike, applyCustomization, updateBikeVisual, createRival } from './bike.js';
import { World, roadBump } from './world.js';
import { ContactShadows, createComposer, setMotionBlur } from './fx.js';
import { RainSystem } from './rain.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createPlanarProbe, makeReflectionOverlay } from './wet.js';

const canvas = document.getElementById('view');
const ui = document.getElementById('ui');
const save = loadSave();
const audio = new GameAudio();
audio.setMuted(save.muted);
const input = new Input();

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

let quality = resolveQuality(save.quality);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x070914, 0.012);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 420);
camera.position.set(0, 2.4, -6);

const hemi = new THREE.HemisphereLight(0x8fb4ff, 0x1a1020, 0.35);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0xc9d7ff, 1.15);
moon.position.set(-18, 28, -10);
moon.castShadow = quality.shadows;
moon.shadow.mapSize.set(1024, 1024);
moon.shadow.camera.near = 2;
moon.shadow.camera.far = 80;
moon.shadow.camera.left = -18;
moon.shadow.camera.right = 18;
moon.shadow.camera.top = 18;
moon.shadow.camera.bottom = -18;
scene.add(moon);
const fill = new THREE.DirectionalLight(0xff7ad9, 0.08);
fill.position.set(12, 8, 16);
scene.add(fill);

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(380, 24, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x050814) },
      uHorizon: { value: new THREE.Color(0x24365c) },
      uGlow: { value: new THREE.Color(0x5a2a62) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      varying vec3 vPos;
      void main() {
        float h = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, smoothstep(0.42, 0.95, h));
        col = mix(col, uGlow, smoothstep(0.38, 0.5, h) * (1.0 - smoothstep(0.5, 0.62, h)));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }),
);
sky.name = 'nightSky';
scene.add(sky);

const pmrem = new THREE.PMREMGenerator(renderer);
const assets = new Assets(renderer);
const contacts = new ContactShadows(renderer, quality.id === 'low' ? 128 : 256);

let composerPack = null;
let world = null;
let playerBike = null;
let garageBike = null;
let envNight = null;
let envStudio = null;
let mode = 'loading';
let paused = false;
let clock = new THREE.Clock();
let garageAngle = 0.55;
let garageDrag = null;
let rain = null;
let roadProbe = null;
let roadOverlay = null;
let garageProbe = null;
let garageOverlay = null;
if (save.rain === undefined) save.rain = true;

const race = {
  z: 0,
  x: 0,
  speed: 0,
  nitro: 1,
  time: 0,
  dist: 0,
  target: 1600,
  place: 1,
  rivals: [],
  finished: false,
  countdown: 3,
};

function setEnv(kind) {
  const src = kind === 'studio' ? assets.hdr.studio : assets.hdr.night;
  const env = kind === 'studio' ? envStudio : envNight;
  scene.environment = env;
  const skyMesh = scene.getObjectByName('nightSky');
  if (kind === 'studio') {
    scene.background = new THREE.Color(0x080a12);
    scene.fog = new THREE.FogExp2(0x080a12, 0.03);
    if (skyMesh) skyMesh.visible = false;
  } else {
    scene.background = new THREE.Color(0x050814);
    scene.fog = new THREE.FogExp2(0x070b16, 0.0065);
    if (skyMesh) skyMesh.visible = true;
  }
  scene.environmentIntensity = kind === 'studio' ? 0.9 : 0.72;
  renderer.toneMappingExposure = kind === 'studio' ? 0.78 : 0.68;
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composerPack?.composer.setSize(w, h);
}
window.addEventListener('resize', resize);

function show(html) {
  ui.innerHTML = html;
}

function loadingScreen(p = 0) {
  show(`
    <div class="loading">
      <div style="text-align:center">
        <p class="tag">Ikshana Solutions</p>
        <h1 class="brand">NOXLINE</h1>
        <p class="muted">Lighting the night circuit…</p>
        <div class="bar"><i style="width:${Math.round(p * 100)}%"></i></div>
      </div>
    </div>
  `);
}

function menuScreen() {
  mode = 'menu';
  paused = false;
  setEnv('night');
  show(`
    <div class="screen interactive">
      <p class="tag">Night Circuit</p>
      <h1 class="brand">NOXLINE</h1>
      <p class="muted">Arcade street racing through a neon city. Credits unlock kits, paint, and underglow.</p>
      <div class="menu-wrap">
        <div class="menu-card">
          <div class="row" style="justify-content:space-between">
            <div><div class="muted">CREDITS</div><b>${save.credits}</b></div>
            <div><div class="muted">WINS</div><b>${save.wins}</b></div>
            <div><div class="muted">BEST</div><b>${save.bestTime ? save.bestTime.toFixed(1) + 's' : '—'}</b></div>
          </div>
        </div>
        <button class="primary" data-act="race">Race</button>
        <button data-act="garage">Garage</button>
        <div class="row">
          <button class="ghost" data-act="mute">${save.muted ? 'Unmute' : 'Mute'}</button>
          <button class="ghost" data-act="quality">Quality: ${save.quality}</button>
        <button class="ghost" data-act="rain">Rain: ${save.rain ? 'On' : 'Off'}</button>
        </div>
        <p class="muted">Desktop: WASD / arrows drive, Shift nitro, P pause, M mute. Mobile: on-screen pads.</p>
      </div>
    </div>
  `);
}

function garageScreen() {
  mode = 'garage';
  setEnv('studio');
  rain?.setEnabled(false);
  const kit = KITS.find((k) => k.id === save.kit);
  show(`
    <div class="screen">
      <div class="garage-layout">
        <div class="garage-side interactive">
          <div class="panel">
            <p class="tag">Garage</p>
            <h2 style="margin:4px 0 8px">${kit.name}</h2>
            <p class="muted">${kit.blurb}</p>
            <p class="muted">Credits: ${save.credits}</p>
          </div>
          <div class="panel">
            <div class="muted">BODY KIT</div>
            <div class="chips" id="kits"></div>
          </div>
          <div class="panel">
            <div class="muted">PAINT</div>
            <div class="chips" id="paints"></div>
          </div>
          <div class="panel">
            <div class="muted">NEON UNDERGLOW</div>
            <div class="chips" id="glows"></div>
          </div>
          <div class="row">
            <button class="primary" data-act="race">Race</button>
            <button class="ghost" data-act="menu">Menu</button>
          </div>
        </div>
        <div></div>
      </div>
    </div>
  `);
  const kits = ui.querySelector('#kits');
  KITS.forEach((k) => {
    const b = document.createElement('button');
    const locked = !isUnlocked(save, 'kit', k.id);
    b.className = `chip ${save.kit === k.id ? 'active' : ''} ${locked ? 'locked' : ''}`;
    b.textContent = locked ? `${k.name} · ${k.cost}` : k.name;
    b.onclick = () => pickItem('kit', k);
    kits.appendChild(b);
  });
  const paints = ui.querySelector('#paints');
  PAINTS.forEach((p) => {
    const b = document.createElement('button');
    const locked = !isUnlocked(save, 'paint', p.id);
    b.className = `swatch ${save.paint === p.id ? 'active' : ''} ${locked ? 'locked' : ''}`;
    b.style.background = `#${p.color.toString(16).padStart(6, '0')}`;
    b.title = locked ? `${p.name} · ${p.cost}` : p.name;
    b.onclick = () => pickItem('paint', p);
    paints.appendChild(b);
  });
  const glows = ui.querySelector('#glows');
  GLOWS.forEach((g) => {
    const b = document.createElement('button');
    const locked = !isUnlocked(save, 'glow', g.id);
    b.className = `chip ${save.glow === g.id ? 'active' : ''} ${locked ? 'locked' : ''}`;
    b.textContent = locked ? `${g.name} · ${g.cost}` : g.name;
    glows.appendChild(b);
    b.onclick = () => pickItem('glow', g);
  });
}

function pickItem(kind, item) {
  audio.blip(640);
  if (!isUnlocked(save, kind, item.id)) {
    if (!unlockItem(save, kind, item.id, item.cost)) {
      audio.blip(180, 0.12, 'sawtooth');
      return;
    }
  }
  save[kind] = item.id;
  writeSave(save);
  applyCustomization(garageBike, { paintId: save.paint, kitId: save.kit, glowId: save.glow });
  garageScreen();
}

function hudScreen() {
  show(`
    <div class="hud">
      <div class="hud-top">
        <div class="stat"><span>Speed</span><b id="spd">0</b></div>
        <div class="stat"><span>Place</span><b id="plc">1/4</b></div>
        <div class="stat"><span>Time</span><b id="tm">0.0</b></div>
        <div class="stat"><span>Left</span><b id="dst">1600 m</b></div>
        <div class="hud-actions">
          <button class="icon-btn interactive" data-act="rain" title="Rain">${save.rain ? '☔' : '☀'}</button>
          <button class="icon-btn interactive" data-act="mute">${save.muted ? '🔇' : '🔊'}</button>
          <button class="icon-btn interactive" data-act="pause">II</button>
        </div>
      </div>
      <div class="hud-nitro">
        <div class="muted">NITRO</div>
        <div class="nitro"><i id="nitro"></i></div>
      </div>
      <div class="touch ${input.usingTouch ? 'show' : ''}" id="touch">
        <div class="steer-col">
          <button data-ctrl="left">◀</button>
          <button data-ctrl="right">▶</button>
        </div>
        <div class="action-col">
          <button data-ctrl="brake">BRK</button>
          <button data-ctrl="nitro" class="nitro-btn">NOS</button>
          <button data-ctrl="gas">GAS</button>
        </div>
      </div>
      <div id="count" class="overlay-center" style="display:none;background:transparent;pointer-events:none"><h1 class="brand" id="countn">3</h1></div>
    </div>
  `);
  input.bindTouch(ui);
}

function pauseScreen() {
  const el = document.createElement('div');
  el.className = 'overlay-center';
  el.id = 'pause';
  el.innerHTML = `
    <div class="panel" style="min-width:min(360px,86vw);text-align:center">
      <h2>Paused</h2>
      <div class="menu-wrap" style="margin:16px auto 0">
        <button class="primary" data-act="resume">Resume</button>
        <button data-act="garage">Garage</button>
        <button class="ghost" data-act="menu">Quit to Menu</button>
      </div>
    </div>
  `;
  ui.appendChild(el);
}

function resultsScreen(result) {
  mode = 'results';
  show(`
    <div class="screen interactive" style="justify-content:center;align-items:center">
      <div class="panel" style="width:min(440px,92vw);text-align:center">
        <p class="tag">Finish</p>
        <h2 style="margin:6px 0">${result.place === 1 ? 'Victory' : 'Race Complete'}</h2>
        <p>Place ${result.place} / 4 · ${result.time.toFixed(1)}s</p>
        <p class="muted">Reward +${result.reward} credits</p>
        <div class="menu-wrap" style="margin:16px auto 0">
          <button class="primary" data-act="race">Race Again</button>
          <button data-act="garage">Garage</button>
          <button class="ghost" data-act="menu">Menu</button>
        </div>
      </div>
    </div>
  `);
}

ui.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  await audio.unlock();
  const act = btn.dataset.act;
  audio.blip();
  if (act === 'race') startRace();
  if (act === 'garage') enterGarage();
  if (act === 'menu') menuScreen();
  if (act === 'resume') {
    paused = false;
    document.getElementById('pause')?.remove();
  }
  if (act === 'pause') togglePause(true);
  if (act === 'mute') {
    save.muted = !save.muted;
    writeSave(save);
    audio.setMuted(save.muted);
    if (mode === 'menu') menuScreen();
    else if (mode === 'race') hudScreen();
  }
  if (act === 'rain') {
    save.rain = !save.rain;
    writeSave(save);
    applyRain();
    if (mode === 'menu') menuScreen();
    else if (mode === 'race') hudScreen();
    else if (mode === 'garage') garageScreen();
  }
  if (act === 'quality') {
    const order = ['auto', 'low', 'medium', 'high'];
    save.quality = order[(order.indexOf(save.quality) + 1) % order.length];
    writeSave(save);
    quality = resolveQuality(save.quality);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatio));
    moon.castShadow = quality.shadows;
    composerPack = createComposer(renderer, scene, camera, quality);
    menuScreen();
  }
});

function applyRain() {
  rain?.setEnabled(!!save.rain && mode !== 'garage');
  world?.setWet(!!save.rain);
  if (roadOverlay) roadOverlay.visible = !!save.rain && quality.reflections && mode === 'race';
  if (roadProbe) roadProbe.visible = !!save.rain && quality.reflections && mode === 'race';
}

function togglePause(force) {
  if (mode !== 'race' || race.finished) return;
  paused = force ?? !paused;
  if (paused) pauseScreen();
  else document.getElementById('pause')?.remove();
}

function enterGarage() {
  if (world) world.group.visible = false;
  if (playerBike) playerBike.root.visible = false;
  race.rivals.forEach((r) => { r.root.visible = false; });
  if (!garageBike) {
    garageBike = createBike(assets, { paintId: save.paint, kitId: save.kit, glowId: save.glow, withRider: true });
    scene.add(garageBike.root);
  } else {
    applyCustomization(garageBike, { paintId: save.paint, kitId: save.kit, glowId: save.glow });
  }
  garageBike.root.visible = true;
  garageBike.root.position.set(0, 0, 0);
  garageBike.root.rotation.set(0, 0, 0);
  if (!scene.getObjectByName('garageFloor')) {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(9, 64),
      new THREE.MeshStandardMaterial({
        map: assets.textures.concreteDiff,
        normalMap: assets.textures.concreteNor,
        roughness: 0.38,
        metalness: 0.28,
        envMapIntensity: 1.15,
        color: 0x4a5160,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = 'garageFloor';
    scene.add(floor);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.15, 0.035, 8, 64),
      new THREE.MeshStandardMaterial({ color: 0x3ce7ff, emissive: 0x3ce7ff, emissiveIntensity: 1.6 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    ring.name = 'garageRing';
    scene.add(ring);
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(9.2, 9.2, 5.2, 40, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x10141f, roughness: 0.7, metalness: 0.2, side: THREE.BackSide }),
    );
    wall.position.y = 2.6;
    wall.name = 'garageWall';
    scene.add(wall);
    const ceil = new THREE.Mesh(
      new THREE.CircleGeometry(9.2, 40),
      new THREE.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.8, metalness: 0.1 }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 5.1;
    ceil.name = 'garageCeil';
    scene.add(ceil);
    for (const x of [-2.4, 2.4]) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.04, 4.2),
        new THREE.MeshStandardMaterial({ color: 0xdff7ff, emissive: 0xbfefff, emissiveIntensity: 2.2 }),
      );
      bar.position.set(x, 4.85, 0);
      bar.name = 'garageLight';
      scene.add(bar);
    }
  }
  ['garageFloor', 'garageRing', 'garageWall', 'garageCeil', 'garageLight'].forEach((n) => {
    scene.traverse((o) => { if (o.name === n) o.visible = true; });
  });
  contacts.plane.visible = quality.contact;
  garageScreen();
}

function startRace() {
  mode = 'race';
  paused = false;
  race.z = 0;
  race.x = 0;
  race.speed = 0;
  race.nitro = 1;
  race.time = 0;
  race.dist = 0;
  race.finished = false;
  race.countdown = 3.2;
  race.place = 1;
  setEnv('night');
  ['garageFloor', 'garageRing', 'garageWall', 'garageCeil', 'garageLight'].forEach((n) => {
    scene.traverse((o) => { if (o.name === n) o.visible = false; });
  });
  if (garageBike) garageBike.root.visible = false;
  if (!world) world = new World(scene, assets, quality);
  world.group.visible = true;
  world.setWet(!!save.rain);
  applyRain();
  if (playerBike) scene.remove(playerBike.root);
  playerBike = createBike(assets, { paintId: save.paint, kitId: save.kit, glowId: save.glow, withRider: true });
  scene.add(playerBike.root);
  race.rivals.forEach((r) => scene.remove(r.root));
  const colors = [0xff3355, 0x33ff99, 0xffcc33];
  race.rivals = colors.map((c, i) => {
    const rival = createRival(assets, c, i === 2 ? 'cruiser' : 'sport');
    rival.z = 16 + i * 11;
    rival.x = [-2.2, 2.2, 0.2][i];
    rival.speed = 0;
    rival.skill = 0.86 + i * 0.05;
    scene.add(rival.root);
    return rival;
  });
  contacts.plane.visible = quality.contact;
  if (!contacts.plane.parent) scene.add(contacts.plane);
  hudScreen();
}

function finishRace() {
  race.finished = true;
  const ranked = [{ z: race.z, player: true }, ...race.rivals.map((r) => ({ z: r.z }))].sort((a, b) => b.z - a.z);
  const place = ranked.findIndex((r) => r.player) + 1;
  const reward = [900, 600, 400, 250][place - 1] + Math.round(race.nitro * 50);
  save.credits += reward;
  save.races += 1;
  if (place === 1) save.wins += 1;
  if (!save.bestTime || race.time < save.bestTime) save.bestTime = race.time;
  writeSave(save);
  resultsScreen({ place, time: race.time, reward });
}

function updateRace(dt, ctl, rawDt = dt) {
  if (race.countdown > 0) {
    race.countdown -= rawDt;
    race.speed = 0;
  } else {
    const nitroOn = ctl.nitro && race.nitro > 0.02 && ctl.throttle;
    const accel = (ctl.throttle ? 18 : 0) + (nitroOn ? 16 : 0) - ctl.brake * 28 - 4.2;
    race.speed = THREE.MathUtils.clamp(race.speed + accel * dt, 0, nitroOn ? 62 : 48);
    if (nitroOn) race.nitro = Math.max(0, race.nitro - dt * 0.38);
    else race.nitro = Math.min(1, race.nitro + dt * 0.08);
    race.x = THREE.MathUtils.clamp(race.x + ctl.steer * (8 + race.speed * 0.08) * dt, -6.4, 6.4);
    race.z += race.speed * dt;
    race.dist = race.z;
    race.time += dt;
  }

  const bump = Math.abs(roadBump(race.z, race.x)) * Math.min(1, race.speed / 40);
  playerBike.root.position.set(race.x, 0, race.z);
  updateBikeVisual(playerBike, dt, {
    speed: race.speed,
    throttle: ctl.throttle,
    brake: ctl.brake,
    steer: ctl.steer,
    bump,
  });

  for (const car of world.traffic) {
    const dz = Math.abs(car.root.position.z - race.z);
    const dx = Math.abs(car.root.position.x - race.x);
    if (dz < 3.4 && dx < 1.5 && race.speed > 6) {
      race.speed *= 0.55;
      audio.thud();
    }
  }

  race.rivals.forEach((r, i) => {
    if (race.countdown <= 0) {
      const target = 34 * r.skill + Math.sin(race.time * 0.7 + i) * 3;
      r.speed += (target - r.speed) * dt * 0.8;
      r.z += r.speed * dt;
      r.x += Math.sin(race.time * 0.5 + i) * dt * 0.6;
      r.x = THREE.MathUtils.clamp(r.x, -5.5, 5.5);
    }
    r.root.position.set(r.x, 0, r.z);
    const dSpin = (r.speed / 0.31) * dt;
    r.wheelF?.rotateX(dSpin);
    r.wheelR?.rotateX(dSpin);
  });

  const ranked = [{ z: race.z, player: true }, ...race.rivals.map((r) => ({ z: r.z }))].sort((a, b) => b.z - a.z);
  race.place = ranked.findIndex((x) => x.player) + 1;

  world.follow(race.z);
  world.updateTraffic(dt, { z: race.z, speed: race.speed });

  const nitroOn = ctl.nitro && race.nitro > 0.02 && ctl.throttle && race.countdown <= 0;
  const fovTarget = 62 + Math.min(3.2, race.speed * 0.045) + (nitroOn ? 0.8 : 0);
  camera.fov += (fovTarget - camera.fov) * (1 - Math.exp(-dt * 3));
  camera.updateProjectionMatrix();
  const camTarget = new THREE.Vector3(race.x * 0.35, 1.78, race.z - 4.8);
  camera.position.lerp(camTarget, 1 - Math.exp(-dt * 6));
  camera.lookAt(race.x * 0.2, 0.95, race.z + 9);

  sky.position.set(race.x, 0, race.z);
  moon.position.set(race.x - 16, 26, race.z - 8);
  moon.target.position.set(race.x, 0, race.z + 6);
  moon.target.updateMatrixWorld();
  if (!moon.target.parent) scene.add(moon.target);

  const spd = document.getElementById('spd');
  if (spd) {
    spd.textContent = `${Math.round(race.speed * 3.6)}`;
    document.getElementById('plc').textContent = `${race.place}/4`;
    document.getElementById('tm').textContent = race.time.toFixed(1);
    document.getElementById('dst').textContent = `${Math.max(0, Math.round(race.target - race.dist))} m`;
    document.getElementById('nitro').style.width = `${Math.round(race.nitro * 100)}%`;
  }

  const count = document.getElementById('count');
  const countn = document.getElementById('countn');
  if (count && countn) {
    if (race.countdown > 0) {
      count.style.display = 'grid';
      countn.textContent = race.countdown > 0.4 ? String(Math.ceil(race.countdown - 0.2)) : 'GO';
    } else {
      count.style.display = 'none';
    }
  }

  if (!race.finished && race.dist >= race.target) finishRace();
}

function updateGarage(dt) {
  if (!window.__nox?.freezeGarageCam) garageAngle += dt * 0.12;
  if (garageBike) {
    garageBike.root.rotation.y = garageAngle;
    updateBikeVisual(garageBike, dt, { speed: 0, throttle: 0, brake: 0, steer: 0, bump: 0.01 });
  }
  if (window.__nox?.freezeGarageCam && window.__nox._cam) {
    const c = window.__nox._cam;
    camera.position.set(...c.pos);
    camera.lookAt(...c.look);
    camera.fov = c.fov;
  } else {
    camera.position.set(2.35, 1.22, 2.7);
    camera.lookAt(0.0, 0.68, 0.15);
    camera.fov = 38;
  }
  camera.updateProjectionMatrix();
}

canvas.addEventListener('pointerdown', (e) => {
  if (mode === 'garage') garageDrag = e.clientX;
});
window.addEventListener('pointermove', (e) => {
  if (mode === 'garage' && garageDrag != null) {
    garageAngle += (e.clientX - garageDrag) * 0.01;
    garageDrag = e.clientX;
  }
});
window.addEventListener('pointerup', () => { garageDrag = null; });

function onBackground() {
  if (mode === 'race' && !paused && !race.finished) togglePause(true);
  audio.suspend();
}
function onForeground() {
  audio.resume();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) onBackground();
  else onForeground();
});
window.addEventListener('pagehide', onBackground);
window.addEventListener('blur', () => {
  if (document.hidden && mode === 'race') togglePause(true);
});

async function boot() {
  loadingScreen(0);
  await assets.loadAll(quality, (p) => loadingScreen(p));
  envNight = pmrem.fromEquirectangular(assets.hdr.night).texture;
  envStudio = pmrem.fromEquirectangular(assets.hdr.studio).texture;
  setEnv('night');
  composerPack = createComposer(renderer, scene, camera, quality);
  scene.add(contacts.plane);
  contacts.plane.visible = false;
  rain = new RainSystem(scene, quality);
  if (quality.reflections) {
    roadProbe = createPlanarProbe(new THREE.PlaneGeometry(16.2, 90), quality.reflectSize);
    roadProbe.position.y = 0.02;
    scene.add(roadProbe);
    roadOverlay = makeReflectionOverlay(roadProbe, assets.textures.asphaltNor);
    scene.add(roadOverlay);
    garageProbe = createPlanarProbe(new THREE.CircleGeometry(8.6, 40), quality.reflectSize);
    garageProbe.position.y = 0.015;
    garageProbe.visible = false;
    scene.add(garageProbe);
    garageOverlay = makeReflectionOverlay(garageProbe, assets.textures.concreteNor);
    garageOverlay.scale.set(0.55, 1, 0.2);
    garageOverlay.material.uniforms.uOpacity.value = 0.22;
    garageOverlay.visible = false;
    scene.add(garageOverlay);
  }
  applyRain();
  menuScreen();
  clock.start();
  renderer.setAnimationLoop(tick);
}

function tick() {
  try {
    tickInner();
  } catch (err) {
    console.error('tick failed', err);
    window.__tickError = String(err?.stack || err);
  }
}

function tickInner() {
  const rawDt = clock.getDelta();
  const dt = Math.min(1 / 30, rawDt);
  const ctl = input.sample();
  if (ctl.mute) {
    save.muted = !save.muted;
    writeSave(save);
    audio.setMuted(save.muted);
  }
  if (ctl.pause) togglePause();

  if (mode === 'garage') updateGarage(dt);
  if (mode === 'menu') {
    camera.position.set(Math.sin(clock.elapsedTime * 0.15) * 8, 2.4, Math.cos(clock.elapsedTime * 0.15) * 8);
    camera.lookAt(0, 0.8, 0);
    if (!garageBike) {
      garageBike = createBike(assets, { paintId: save.paint, kitId: save.kit, glowId: save.glow, withRider: true });
      scene.add(garageBike.root);
    }
    garageBike.root.visible = true;
    if (world) world.group.visible = false;
    ['garageFloor', 'garageRing', 'garageWall', 'garageCeil'].forEach((n) => {
      const obj = scene.getObjectByName(n);
      if (obj) obj.visible = true;
    });
  }
  if (mode === 'race' && !paused && !race.finished) updateRace(dt, ctl, rawDt);

  if (rain) {
    const focus = mode === 'race' && playerBike ? playerBike.root.position : camera.position;
    rain.update(dt, focus, mode === 'race' ? race.speed : 0);
  }
  if (roadProbe && roadOverlay) {
    const racing = mode === 'race' && world?.group.visible;
    const on = !!racing && !!save.rain && quality.reflections;
    roadProbe.visible = on;
    roadOverlay.visible = on;
    roadOverlay.material.uniforms.uWet.value = save.rain ? 1 : 0;
    if (on && playerBike) {
      roadProbe.position.z = playerBike.root.position.z + 8;
      roadOverlay.position.z = playerBike.root.position.z + 8;
    }
  }
  if (garageProbe && garageOverlay) {
    const on = mode === 'garage' || mode === 'menu';
    garageProbe.visible = on && quality.reflections;
    garageOverlay.visible = on && quality.reflections;
  }

  const follow = mode === 'race' && playerBike ? playerBike.root.position : (garageBike?.root.position || new THREE.Vector3());
  const bikeRoot = mode === 'race' ? playerBike?.root : garageBike?.root;
  if (quality.contact && bikeRoot && (mode === 'race' || mode === 'garage' || mode === 'menu')) {
    contacts.plane.visible = true;
    contacts.update(scene, bikeRoot, follow);
  }

  const speedForBlur = mode === 'race' && !paused ? race.speed : 0;
  setMotionBlur(composerPack?.blur, speedForBlur, quality.motionBlur && mode === 'race');

  audio.update({
    speed: mode === 'race' ? race.speed : 0,
    throttle: mode === 'race' ? ctl.throttle : 0,
    nitro: mode === 'race' && ctl.nitro,
    racing: mode === 'race' && !paused,
  });

  if (quality.bloom || quality.motionBlur || quality.grade) composerPack.composer.render();
  else renderer.render(scene, camera);
}

window.__nox = {
  setGarageAngle(a) { garageAngle = a; },
  freezeGarageCam: false,
  setCamera(pos, look, fov = 38) {
    this.freezeGarageCam = true;
    this._cam = { pos, look, fov };
  },
  clearCamera() {
    this.freezeGarageCam = false;
    this._cam = null;
  },
  mode() { return mode; },
  scene,
  camera,
};

boot().catch((err) => {
  console.error(err);
  show(`<div class="loading"><div class="panel"><h2>Failed to start</h2><p class="muted">${err.message}</p></div></div>`);
});
