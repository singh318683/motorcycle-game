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
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 280);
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
const fill = new THREE.DirectionalLight(0xff7ad9, 0.18);
fill.position.set(12, 8, 16);
scene.add(fill);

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
let garageAngle = 0.6;
let garageDrag = null;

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
  if (kind === 'studio') {
    scene.background = new THREE.Color(0x0b0d14);
    scene.fog = new THREE.FogExp2(0x0b0d14, 0.045);
  } else {
    scene.background = quality.hdriBg ? src : new THREE.Color(0x070914);
    scene.fog = new THREE.FogExp2(0x070914, 0.012);
  }
  scene.environmentIntensity = kind === 'studio' ? 0.85 : 0.8;
  renderer.toneMappingExposure = kind === 'studio' ? 0.78 : 0.95;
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
        </div>
        <p class="muted">Desktop: WASD / arrows drive, Shift nitro, P pause, M mute. Mobile: on-screen pads.</p>
      </div>
    </div>
  `);
}

function garageScreen() {
  mode = 'garage';
  setEnv('studio');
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
        <div class="row">
          <button class="icon-btn interactive" data-act="mute">${save.muted ? '🔇' : '🔊'}</button>
          <button class="icon-btn interactive" data-act="pause">II</button>
        </div>
      </div>
      <div class="hud-bottom" style="position:absolute;left:calc(12px + var(--safe-l));right:calc(12px + var(--safe-r));bottom:calc(108px + var(--safe-b));align-items:end">
        <div>
          <div class="muted">NITRO</div>
          <div class="nitro"><i id="nitro"></i></div>
        </div>
        <div class="stat"><span>Distance</span><b id="dst">0 m</b></div>
      </div>
      <div class="touch ${input.usingTouch ? 'show' : ''}" id="touch">
        <div class="pad left">
          <button data-ctrl="left">◀</button>
          <button data-ctrl="right">▶</button>
        </div>
        <div class="pad right">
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
      new THREE.CircleGeometry(8, 48),
      new THREE.MeshStandardMaterial({
        map: assets.textures.concreteDiff,
        normalMap: assets.textures.concreteNor,
        roughness: 0.7,
        metalness: 0.15,
        envMapIntensity: 1,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = 'garageFloor';
    scene.add(floor);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.04, 8, 48),
      new THREE.MeshStandardMaterial({ color: 0x3ce7ff, emissive: 0x3ce7ff, emissiveIntensity: 2 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    ring.name = 'garageRing';
    scene.add(ring);
  }
  scene.getObjectByName('garageFloor').visible = true;
  scene.getObjectByName('garageRing').visible = true;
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
  if (scene.getObjectByName('garageFloor')) scene.getObjectByName('garageFloor').visible = false;
  if (scene.getObjectByName('garageRing')) scene.getObjectByName('garageRing').visible = false;
  if (garageBike) garageBike.root.visible = false;
  if (!world) world = new World(scene, assets, quality);
  world.group.visible = true;
  if (playerBike) scene.remove(playerBike.root);
  playerBike = createBike(assets, { paintId: save.paint, kitId: save.kit, glowId: save.glow, withRider: true });
  scene.add(playerBike.root);
  race.rivals.forEach((r) => scene.remove(r.root));
  const colors = [0xff3355, 0x33ff99, 0xffcc33];
  race.rivals = colors.map((c, i) => {
    const rival = createRival(assets, c, i === 2 ? 'cruiser' : 'sport');
    rival.z = -8 - i * 6;
    rival.x = [-2.2, 2.2, 0][i];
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

  const bump = Math.abs(roadBump(race.z, race.x)) * (race.speed / 20);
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

  camera.fov = 60 + Math.min(18, race.speed * 0.28);
  camera.updateProjectionMatrix();
  const camTarget = new THREE.Vector3(race.x * 0.45, 1.72 + bump * 2, race.z - 4.6);
  camera.position.lerp(camTarget, 1 - Math.pow(0.001, dt));
  camera.lookAt(race.x * 0.25, 0.95, race.z + 10);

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
  garageAngle += dt * 0.25;
  if (garageBike) {
    garageBike.root.rotation.y = garageAngle;
    updateBikeVisual(garageBike, dt, { speed: 0, throttle: 0, brake: 0, steer: 0, bump: 0.01 });
  }
  camera.position.set(3.6, 1.45, 3.1);
  camera.lookAt(0, 0.72, 0);
  camera.fov = 50;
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
  const dt = Math.min(0.05, rawDt);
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
    const floor = scene.getObjectByName('garageFloor');
    if (floor) floor.visible = true;
  }
  if (mode === 'race' && !paused && !race.finished) updateRace(dt, ctl, rawDt);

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

  if (quality.bloom || quality.motionBlur) composerPack.composer.render();
  else renderer.render(scene, camera);
}

boot().catch((err) => {
  console.error(err);
  show(`<div class="loading"><div class="panel"><h2>Failed to start</h2><p class="muted">${err.message}</p></div></div>`);
});
