import * as THREE from 'three';
import { cloneScene } from './assets.js';

function leather(color, maps, extras = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    map: maps?.diff ?? null,
    normalMap: maps?.nor ?? null,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: extras.roughness ?? 0.46,
    metalness: extras.metalness ?? 0.12,
    envMapIntensity: 1.05,
  });
}

function mesh(geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function limb(from, to, r0, r1, mat) {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = Math.max(0.05, dir.length());
  const geo = new THREE.CylinderGeometry(r1, r0, len, 12, 1);
  const m = mesh(geo, mat);
  m.position.copy(from).add(to).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

function joint(pos, r, mat) {
  const m = mesh(new THREE.SphereGeometry(r, 12, 10), mat);
  m.position.copy(pos);
  return m;
}

function torsoGeometry() {
  const pts = [
    new THREE.Vector2(0.02, 0),
    new THREE.Vector2(0.13, 0.02),
    new THREE.Vector2(0.15, 0.12),
    new THREE.Vector2(0.145, 0.24),
    new THREE.Vector2(0.12, 0.34),
    new THREE.Vector2(0.07, 0.4),
    new THREE.Vector2(0.02, 0.42),
  ];
  return new THREE.LatheGeometry(pts, 18);
}

export function createRacingRider(assets, { suit = 0x1a2744, accent = 0xd6dde8 } = {}) {
  if (assets?.models?.riderPosed) {
    const root = new THREE.Group();
    root.name = 'rider';
    const posed = assets.models.riderPosed.scene.clone(true);
    posed.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (o.material) {
          o.material = o.material.clone();
          o.material.envMapIntensity = 1.1;
        }
      }
    });
    // Blender export: rider faces -Y in Blender, which becomes +Z in glTF.
    root.add(posed);
    return root;
  }
  const root = new THREE.Group();
  root.name = 'rider';

  const maps = {
    diff: assets?.textures?.leatherDiff ?? null,
    nor: assets?.textures?.leatherNor ?? null,
  };
  if (maps.diff) {
    maps.diff = maps.diff.clone();
    maps.diff.repeat.set(2, 2);
    maps.diff.needsUpdate = true;
  }
  if (maps.nor) {
    maps.nor = maps.nor.clone();
    maps.nor.repeat.set(2, 2);
    maps.nor.needsUpdate = true;
  }

  const suitM = leather(0x243656, maps, { roughness: 0.4 });
  const accentM = leather(0xe8eef6, maps, { roughness: 0.34, metalness: 0.16 });
  const darkM = leather(0x101218, maps, { roughness: 0.5 });
  const bootM = leather(0x0c0d11, maps, { roughness: 0.4, metalness: 0.2 });
  const gloveM = leather(0x16181f, maps, { roughness: 0.44 });
  const padM = leather(0x2a3140, maps, { roughness: 0.35, metalness: 0.25 });

  const hips = new THREE.Vector3(0, 0.76, -0.16);
  const chest = new THREE.Vector3(0, 1.00, 0.14);
  const neck = new THREE.Vector3(0, 1.12, 0.26);
  const head = new THREE.Vector3(0, 1.22, 0.32);

  const pelvis = mesh(new THREE.SphereGeometry(0.125, 16, 12), suitM);
  pelvis.scale.set(1.2, 0.72, 0.95);
  pelvis.position.copy(hips);
  root.add(pelvis);

  const torso = mesh(torsoGeometry(), suitM);
  torso.position.set(0, 0.74, -0.12);
  torso.rotation.x = 0.72;
  root.add(torso);

  const stripe = mesh(new THREE.BoxGeometry(0.05, 0.32, 0.025), accentM);
  stripe.position.set(0, 0.94, 0.10);
  stripe.rotation.x = 0.72;
  root.add(stripe);
  const chestPlate = mesh(new THREE.BoxGeometry(0.2, 0.16, 0.04), accentM);
  chestPlate.position.set(0, 0.98, 0.16);
  chestPlate.rotation.x = 0.55;
  root.add(chestPlate);
  const shoulderL = mesh(new THREE.SphereGeometry(0.07, 12, 10), padM);
  shoulderL.scale.set(1.15, 0.7, 1);
  shoulderL.position.set(-0.16, 1.05, 0.1);
  root.add(shoulderL);
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = 0.16;
  root.add(shoulderR);

  const hump = mesh(new THREE.SphereGeometry(0.09, 12, 10), padM);
  hump.scale.set(1.1, 0.55, 1.3);
  hump.position.set(0, 1.02, -0.02);
  root.add(hump);

  root.add(limb(chest, neck, 0.055, 0.048, suitM));

  const addArm = (side) => {
    const s = side;
    const shoulder = new THREE.Vector3(0.17 * s, 1.03, 0.12);
    const elbow = new THREE.Vector3(0.24 * s, 0.96, 0.30);
    const wrist = new THREE.Vector3(0.23 * s, 0.93, 0.42);
    root.add(joint(shoulder, 0.062, padM));
    root.add(limb(shoulder, elbow, 0.052, 0.044, suitM));
    root.add(joint(elbow, 0.046, padM));
    root.add(limb(elbow, wrist, 0.042, 0.036, suitM));
    const glove = mesh(new THREE.SphereGeometry(0.042, 10, 8), gloveM);
    glove.scale.set(0.9, 0.7, 1.15);
    glove.position.copy(wrist);
    root.add(glove);
    for (let i = 0; i < 4; i++) {
      const finger = mesh(new THREE.CapsuleGeometry(0.008, 0.028, 3, 6), gloveM);
      finger.position.set(wrist.x + (i - 1.5) * 0.014, wrist.y - 0.01, wrist.z + 0.035);
      finger.rotation.x = 1.1;
      root.add(finger);
    }
  };
  addArm(-1);
  addArm(1);

  const addLeg = (side) => {
    const s = side;
    const hip = new THREE.Vector3(0.09 * s, 0.72, -0.12);
    const knee = new THREE.Vector3(0.20 * s, 0.60, 0.02);
    const ankle = new THREE.Vector3(0.20 * s, 0.38, -0.02);
    root.add(limb(hip, knee, 0.068, 0.055, suitM));
    root.add(joint(knee, 0.058, padM));
    const slider = mesh(new THREE.SphereGeometry(0.04, 10, 8), accentM);
    slider.scale.set(0.7, 0.45, 1.1);
    slider.position.copy(knee).add(new THREE.Vector3(0.03 * s, -0.01, 0.02));
    root.add(slider);
    root.add(limb(knee, ankle, 0.05, 0.042, suitM));
    const shaft = mesh(new THREE.CylinderGeometry(0.046, 0.05, 0.16, 12), bootM);
    shaft.position.copy(ankle).add(new THREE.Vector3(0, 0.02, 0.01));
    root.add(shaft);
    const foot = mesh(new THREE.CapsuleGeometry(0.038, 0.11, 4, 8), bootM);
    foot.rotation.x = Math.PI / 2;
    foot.position.copy(ankle).add(new THREE.Vector3(0, -0.03, 0.06));
    root.add(foot);
    const sole = mesh(new THREE.BoxGeometry(0.07, 0.018, 0.16), darkM);
    sole.position.copy(ankle).add(new THREE.Vector3(0, -0.055, 0.05));
    root.add(sole);
  };
  addLeg(-1);
  addLeg(1);

  if (assets?.models?.helmet) {
    const helmet = cloneScene(assets.models.helmet);
    helmet.name = 'helmet';
    helmet.scale.setScalar(0.145);
    helmet.position.copy(head);
    // Source visor faces glTF +Z, the same direction as the bike nose.
    helmet.rotation.set(-0.18, 0, 0);
    helmet.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        if (o.material) {
          o.material = o.material.clone();
          o.material.envMapIntensity = 1.45;
          o.material.roughness = Math.min(o.material.roughness ?? 0.3, 0.28);
        }
      }
    });
    root.add(helmet);
  }

  root.traverse((o) => {
    if (o.isMesh) o.frustumCulled = false;
  });
  return root;
}
