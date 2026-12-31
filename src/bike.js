import * as THREE from 'three';
import { cloneScene } from './assets.js';
import { PAINTS, GLOWS } from './save.js';
import { makeCarbonNormal, makePaintNormal, makeTireNormal, makeGlowSprite } from './textures.js';
import { createRacingRider } from './rider.js';
import { buildBodyKit } from './kits.js';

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

function addKitMeshes(group, kitId, paintColor) {
  const kit = buildBodyKit(kitId, paintColor);
  group.add(kit);
  return kit;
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

  addKitMeshes(chassis, kitId || 'stock', paint.color);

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
    new THREE.CircleGeometry(1.15, 32),
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: glowColor.clone() },
        uOpacity: { value: glow.id === 'off' ? 0 : 0.28 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float d = length(p);
          float a = smoothstep(0.98, 0.12, d) * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.04;
  under.add(stripL, stripR, glowLight, blob);
  chassis.add(under);

  if (withRider) {
    chassis.add(createRacingRider(assets, { suit: 0xffffff }));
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
  addKitMeshes(bike.chassis, kitId || 'stock', paint.color);
  const glow = GLOWS.find((g) => g.id === glowId) || GLOWS[1];
  const c = new THREE.Color(glow.color);
  bike.glowLight.color.copy(c);
  bike.glowLight.intensity = glow.id === 'off' ? 0 : 3.4;
  bike.stripMat.color.copy(c);
  bike.stripMat.emissive.copy(c);
  bike.stripMat.emissiveIntensity = glow.id === 'off' ? 0 : 4.5;
  bike.blob.material.uniforms.uColor.value.copy(c);
  bike.blob.material.uniforms.uOpacity.value = glow.id === 'off' ? 0 : 0.28;
}

export function updateBikeVisual(bike, dt, { speed, throttle, brake, steer, bump }) {
  const dSpin = (speed / 0.31) * dt;
  bike.spin += dSpin;
  if (bike.wheelF) bike.wheelF.rotateX(dSpin);
  if (bike.wheelR) bike.wheelR.rotateX(dSpin);

  const rideBump = bump * 0.15;
  const frontTarget = THREE.MathUtils.clamp(brake * 0.045 + rideBump - throttle * 0.008, 0, 0.06);
  const rearTarget = THREE.MathUtils.clamp(throttle * 0.035 + rideBump + brake * 0.006, 0, 0.055);
  const follow = 1 - Math.exp(-dt * 8);
  bike.frontComp += (frontTarget - bike.frontComp) * follow;
  bike.rearComp += (rearTarget - bike.rearComp) * follow;

  if (bike.fork) bike.fork.position.y = bike.restForkY - bike.frontComp;
  bike.chassis.position.y = bike.restChassisY - (bike.frontComp + bike.rearComp) * 0.35;
  const pitchTarget = bike.frontComp * 1.1 - bike.rearComp * 0.9;
  bike.pitch += (pitchTarget - bike.pitch) * follow;
  bike.chassis.rotation.x = bike.pitch;
  bike.lean.rotation.z = THREE.MathUtils.lerp(bike.lean.rotation.z, -steer * 0.38, Math.min(1, dt * 8));
  const rider = bike.chassis.getObjectByName('rider');
  if (rider) {
    const tuck = THREE.MathUtils.clamp(throttle * 0.07 + Math.min(speed, 48) * 0.0011, 0, 0.11);
    rider.rotation.x += (tuck - rider.rotation.x) * follow;
    rider.position.y = -tuck * 0.04;
  }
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
  const suit = kind === 'cruiser' ? 0x3a2a18 : color;
  root.add(createRacingRider(assets, { suit, lod: true }));
  return { root, visual, wheelF: visual.getObjectByName('wheel_F'), wheelR: visual.getObjectByName('wheel_R') };
}
