import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { cloneScene } from './assets.js';
import { PAINTS, GLOWS } from './save.js';
import { makeCarbonNormal, makePaintNormal, makeTireNormal, makeGlowSprite } from './textures.js';

const TIRE_NOR = makeTireNormal();
const CARBON_NOR = makeCarbonNormal();
const PAINT_NOR = makePaintNormal();
const GLOW_SPR = makeGlowSprite();

function mat(color, extras = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: extras.metalness ?? 0.35,
    roughness: extras.roughness ?? 0.4,
    normalMap: extras.normalMap ?? CARBON_NOR,
    normalScale: extras.normalScale ?? new THREE.Vector2(0.6, 0.6),
    emissive: extras.emissive ?? 0x000000,
    emissiveIntensity: extras.emissiveIntensity ?? 0,
    envMapIntensity: extras.envMapIntensity ?? 1.1,
  });
}

function addKitMeshes(group, kitId) {
  const kit = new THREE.Group();
  kit.name = 'bodykit';
  const dark = mat(0x111318, { metalness: 0.55, roughness: 0.32 });
  const carbon = mat(0x1a1d24, { metalness: 0.4, roughness: 0.28, normalMap: CARBON_NOR, normalScale: new THREE.Vector2(1.1, 1.1) });
  const accent = mat(0x22262f, { metalness: 0.7, roughness: 0.25 });

  if (kitId === 'razor') {
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.16), carbon);
    wingL.position.set(-0.38, 0.78, 0.62);
    wingL.rotation.z = 0.35;
    const wingR = wingL.clone();
    wingR.position.x = 0.38;
    wingR.rotation.z = -0.35;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.03), new THREE.MeshPhysicalMaterial({
      color: 0x88aacc, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.1, transmission: 0.4,
    }));
    screen.position.set(0, 1.02, 0.52);
    screen.rotation.x = -0.35;
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.03, 0.18), carbon);
    splitter.position.set(0, 0.28, 0.92);
    const canardL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.1), accent);
    canardL.position.set(-0.28, 0.5, 0.84);
    const canardR = canardL.clone();
    canardR.position.x = 0.28;
    kit.add(wingL, wingR, screen, splitter, canardL, canardR);
  } else if (kitId === 'ronin') {
    const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), dark);
    cowl.scale.set(1.1, 0.9, 0.7);
    cowl.position.set(0, 0.78, 0.78);
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), new THREE.MeshStandardMaterial({
      color: 0xfff2cc, emissive: 0xffe6a0, emissiveIntensity: 2.2, roughness: 0.2,
    }));
    lamp.position.set(0, 0.78, 0.9);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.02), mat(0xf4f0e0, { roughness: 0.6, metalness: 0.05 }));
    plate.position.set(0, 0.62, -0.92);
    const pipeL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.55, 10), accent);
    pipeL.rotation.x = Math.PI / 2;
    pipeL.position.set(-0.16, 0.42, -0.35);
    const pipeR = pipeL.clone();
    pipeR.position.x = 0.16;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 8), accent);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.98, 0.28);
    kit.add(cowl, lamp, plate, pipeL, pipeR, bar);
  } else if (kitId === 'phantom') {
    const skirtL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.9), carbon);
    skirtL.position.set(-0.34, 0.38, 0.05);
    const skirtR = skirtL.clone();
    skirtR.position.x = 0.34;
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.06), new THREE.MeshStandardMaterial({
      color: 0x66f0ff, emissive: 0x33d6ff, emissiveIntensity: 3.2, roughness: 0.2,
    }));
    brow.position.set(0, 0.9, 0.78);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.34), carbon);
    tail.position.set(0, 0.78, -0.78);
    tail.rotation.x = -0.25;
    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.7), carbon);
    belly.position.set(0, 0.26, 0.05);
    const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.4), dark);
    cheekL.position.set(-0.3, 0.62, 0.45);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.3;
    kit.add(skirtL, skirtR, brow, tail, belly, cheekL, cheekR);
  } else {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.08), carbon);
    lip.position.set(0, 0.74, -0.86);
    kit.add(lip);
  }
  kit.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  group.add(kit);
  return kit;
}

function poseRider(root) {
  const bones = {};
  root.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
  });
  const set = (n, x, y, z) => {
    const b = bones[n];
    if (b) b.rotation.set(x, y, z);
  };
  // Riding tuck: hips drop, torso leans to the bars, legs wrap the tank.
  set('hips', 0.85, 0, 0);
  set('spine', 0.55, 0, 0);
  set('spine1', 0.28, 0, 0);
  set('chest', 0.12, 0, 0);
  set('neck', -0.55, 0, 0);
  set('head', -0.25, 0, 0);
  set('thigh_L', -1.7, 0.05, 0.55);
  set('thigh_R', -1.7, -0.05, -0.55);
  set('calf_L', 1.85, 0, 0);
  set('calf_R', 1.85, 0, 0);
  set('foot_L', 0.35, 0.15, 0);
  set('foot_R', 0.35, -0.15, 0);
  set('shoulder_L', 0.2, 0.1, 0.15);
  set('shoulder_R', 0.2, -0.1, -0.15);
  set('upperarm_L', -1.35, 0.05, 0.35);
  set('upperarm_R', -1.35, -0.05, -0.35);
  set('forearm_L', -0.85, 0.1, 0.15);
  set('forearm_R', -0.85, -0.1, -0.15);
  set('hand_L', 0.1, 0, 0.2);
  set('hand_R', 0.1, 0, -0.2);
  if (bones.hips) bones.hips.position.y -= 0.12;
}

export function createBike(assets, { paintId, kitId, glowId, withRider = true, lod = false } = {}) {
  const gltf = lod ? assets.models.bikeLod : assets.models.bike;
  const visual = cloneScene(gltf);
  const root = new THREE.Group();
  root.name = 'bikeRoot';
  const lean = new THREE.Group();
  lean.name = 'lean';
  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  chassis.add(visual);
  lean.add(chassis);
  root.add(lean);

  const paint = PAINTS.find((p) => p.id === paintId) || PAINTS[0];
  visual.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      m.envMapIntensity = 1.25;
      if (m.name && m.name.includes('body')) {
        m.color = new THREE.Color(paint.color);
        m.metalness = 0.55;
        m.roughness = 0.28;
        m.normalMap = PAINT_NOR;
        m.normalScale = new THREE.Vector2(0.35, 0.35);
      }
      if (m.name && (m.name.includes('alloy') || m.name.includes('gold') || m.name.includes('disc'))) {
        m.normalMap = assets.textures.metalNor;
        m.normalScale = new THREE.Vector2(0.45, 0.45);
        m.envMapIntensity = 1.4;
      }
    });
    if (obj.name.toLowerCase().includes('wheel')) {
      mats.forEach((m) => {
        if (m && m.roughness > 0.4) {
          m.normalMap = TIRE_NOR;
          m.normalScale = new THREE.Vector2(0.9, 0.9);
        }
      });
    }
  });

  const kick = visual.getObjectByName('kickstand');
  if (kick) kick.visible = false;

  addKitMeshes(chassis, kitId || 'stock');

  const glow = GLOWS.find((g) => g.id === glowId) || GLOWS[1];
  const glowColor = new THREE.Color(glow.color);
  const under = new THREE.Group();
  under.name = 'underglow';
  const stripMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: glowColor,
    emissiveIntensity: glow.id === 'off' ? 0 : 4.5,
    roughness: 0.3,
  });
  const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 1.15), stripMat);
  stripL.position.set(-0.16, 0.2, 0.02);
  const stripR = stripL.clone();
  stripR.position.x = 0.16;
  const glowLight = new THREE.PointLight(glowColor, glow.id === 'off' ? 0 : 3.4, 7, 2);
  glowLight.position.set(0, 0.18, 0.05);
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 3.2),
    new THREE.MeshBasicMaterial({
      map: GLOW_SPR,
      color: glowColor,
      transparent: true,
      opacity: glow.id === 'off' ? 0 : 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.04;
  under.add(stripL, stripR, glowLight, blob);
  chassis.add(under);

  if (withRider && assets.models.rider) {
    const rider = cloneSkinned(assets.models.rider.scene);
    rider.name = 'rider';
    poseRider(rider);
    rider.position.set(0, 0.34, -0.16);
    rider.scale.setScalar(0.84);
    rider.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
      }
    });
    const helmet = cloneScene(assets.models.helmet);
    helmet.scale.setScalar(0.155);
    helmet.position.set(0, 1.18, 0.02);
    helmet.rotation.y = Math.PI;
    const head = rider.getObjectByName('head');
    if (head) {
      helmet.position.set(0, 0.08, 0.02);
      head.add(helmet);
    } else {
      rider.add(helmet);
    }
    chassis.add(rider);
  }

  const wheelF = visual.getObjectByName('wheel_F');
  const wheelR = visual.getObjectByName('wheel_R');
  const fork = visual.getObjectByName('fork');
  const restForkY = fork ? fork.position.y : 0;
  const restChassisY = chassis.position.y;

  const state = {
    root,
    lean,
    chassis,
    visual,
    wheelF,
    wheelR,
    fork,
    restForkY,
    restChassisY,
    glowLight,
    blob,
    stripMat,
    spin: 0,
    frontComp: 0,
    rearComp: 0,
    frontVel: 0,
    rearVel: 0,
    pitch: 0,
  };
  return state;
}

export function applyCustomization(bike, { paintId, kitId, glowId }) {
  const paint = PAINTS.find((p) => p.id === paintId) || PAINTS[0];
  bike.visual.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (m?.name && m.name.includes('body')) m.color = new THREE.Color(paint.color);
    });
  });
  const old = bike.chassis.getObjectByName('bodykit');
  if (old) bike.chassis.remove(old);
  addKitMeshes(bike.chassis, kitId || 'stock');
  const glow = GLOWS.find((g) => g.id === glowId) || GLOWS[1];
  const c = new THREE.Color(glow.color);
  bike.glowLight.color.copy(c);
  bike.glowLight.intensity = glow.id === 'off' ? 0 : 3.4;
  bike.stripMat.color.copy(c);
  bike.stripMat.emissive.copy(c);
  bike.stripMat.emissiveIntensity = glow.id === 'off' ? 0 : 4.5;
  bike.blob.material.color.copy(c);
  bike.blob.material.opacity = glow.id === 'off' ? 0 : 0.55;
}

export function updateBikeVisual(bike, dt, { speed, throttle, brake, steer, bump }) {
  const dSpin = (speed / 0.31) * dt;
  bike.spin += dSpin;
  if (bike.wheelF) bike.wheelF.rotateX(dSpin);
  if (bike.wheelR) bike.wheelR.rotateX(dSpin);

  const frontTarget = THREE.MathUtils.clamp(brake * 0.09 + bump * 0.04 - throttle * 0.015, 0, 0.12);
  const rearTarget = THREE.MathUtils.clamp(throttle * 0.07 + bump * 0.05 + brake * 0.01, 0, 0.11);
  const k = 38;
  const d = 9;
  bike.frontVel += (frontTarget - bike.frontComp) * k * dt - bike.frontVel * d * dt;
  bike.rearVel += (rearTarget - bike.rearComp) * k * dt - bike.rearVel * d * dt;
  bike.frontComp += bike.frontVel * dt * 12;
  bike.rearComp += bike.rearVel * dt * 12;
  bike.frontComp = THREE.MathUtils.clamp(bike.frontComp, 0, 0.14);
  bike.rearComp = THREE.MathUtils.clamp(bike.rearComp, 0, 0.13);

  if (bike.fork) bike.fork.position.y = bike.restForkY - bike.frontComp;
  bike.chassis.position.y = bike.restChassisY - (bike.frontComp + bike.rearComp) * 0.45;
  const pitchTarget = bike.frontComp * 1.8 - bike.rearComp * 1.6;
  bike.pitch += (pitchTarget - bike.pitch) * Math.min(1, dt * 10);
  bike.chassis.rotation.x = bike.pitch;
  bike.lean.rotation.z = THREE.MathUtils.lerp(bike.lean.rotation.z, -steer * 0.38, Math.min(1, dt * 8));
}

export function createRival(assets, color, kind = 'sport') {
  const gltf = kind === 'cruiser' ? assets.models.cruiser : assets.models.bikeLod;
  const visual = cloneScene(gltf);
  visual.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (m?.name && m.name.includes('body')) m.color = new THREE.Color(color);
    });
  });
  const kick = visual.getObjectByName('kickstand');
  if (kick) kick.visible = false;
  const root = new THREE.Group();
  root.add(visual);
  return { root, visual, wheelF: visual.getObjectByName('wheel_F'), wheelR: visual.getObjectByName('wheel_R') };
}
