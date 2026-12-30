import * as THREE from 'three';
import { cloneScene } from './assets.js';

function suitMat(color, extras = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: extras.metalness ?? 0.18,
    roughness: extras.roughness ?? 0.48,
    envMapIntensity: 0.9,
  });
}

function limb(from, to, radius, material) {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = Math.max(0.04, dir.length());
  const cyl = Math.max(0.02, len - radius * 2);
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, cyl, 5, 10), material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createRacingRider(assets, { suit = 0x141820, accent = 0x3ce7ff } = {}) {
  const root = new THREE.Group();
  root.name = 'rider';

  const suitM = suitMat(suit);
  const accentM = suitMat(accent, { metalness: 0.35, roughness: 0.32 });
  const bootM = suitMat(0x0c0d12, { roughness: 0.55 });
  const gloveM = suitMat(0x1a1d24, { roughness: 0.42 });

  const hips = new THREE.Vector3(0, 0.78, -0.18);
  const chest = new THREE.Vector3(0, 1.02, 0.16);
  const neck = new THREE.Vector3(0, 1.14, 0.28);
  const head = new THREE.Vector3(0, 1.24, 0.34);
  const shoulderL = new THREE.Vector3(-0.16, 1.04, 0.14);
  const shoulderR = new THREE.Vector3(0.16, 1.04, 0.14);
  const elbowL = new THREE.Vector3(-0.22, 0.97, 0.30);
  const elbowR = new THREE.Vector3(0.22, 0.97, 0.30);
  const handL = new THREE.Vector3(-0.22, 0.94, 0.44);
  const handR = new THREE.Vector3(0.22, 0.94, 0.44);
  const kneeL = new THREE.Vector3(-0.20, 0.62, 0.02);
  const kneeR = new THREE.Vector3(0.20, 0.62, 0.02);
  const footL = new THREE.Vector3(-0.20, 0.36, -0.04);
  const footR = new THREE.Vector3(0.20, 0.36, -0.04);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), suitM);
  pelvis.scale.set(1.15, 0.75, 0.95);
  pelvis.position.copy(hips);
  pelvis.castShadow = true;

  root.add(
    pelvis,
    limb(hips.clone().add(new THREE.Vector3(0, 0.04, 0.02)), chest, 0.125, suitM),
    limb(hips.clone().lerp(chest, 0.4), chest.clone().lerp(neck, 0.2), 0.035, accentM),
    limb(chest, neck, 0.05, suitM),
    limb(shoulderL, elbowL, 0.055, suitM),
    limb(elbowL, handL, 0.045, suitM),
    limb(shoulderR, elbowR, 0.055, suitM),
    limb(elbowR, handR, 0.045, suitM),
    limb(new THREE.Vector3(-0.09, 0.74, -0.14), kneeL, 0.07, suitM),
    limb(kneeL, footL, 0.055, suitM),
    limb(new THREE.Vector3(0.09, 0.74, -0.14), kneeR, 0.07, suitM),
    limb(kneeR, footR, 0.055, suitM),
  );

  for (const hand of [handL, handR]) {
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), gloveM);
    glove.position.copy(hand);
    glove.castShadow = true;
    root.add(glove);
  }
  for (const foot of [footL, footR]) {
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.12, 4, 8), bootM);
    boot.rotation.x = Math.PI / 2;
    boot.position.copy(foot).add(new THREE.Vector3(0, -0.01, 0.05));
    boot.castShadow = true;
    root.add(boot);
  }

  if (assets?.models?.helmet) {
    const helmet = cloneScene(assets.models.helmet);
    helmet.scale.setScalar(0.148);
    helmet.position.copy(head);
    helmet.rotation.set(-0.35, Math.PI, 0);
    helmet.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        if (o.material) {
          o.material = o.material.clone();
          o.material.envMapIntensity = 1.3;
        }
      }
    });
    root.add(helmet);
  } else {
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 16, 12),
      suitMat(0x111318, { metalness: 0.4, roughness: 0.25 }),
    );
    helm.position.copy(head);
    helm.castShadow = true;
    root.add(helm);
  }

  root.traverse((o) => {
    if (o.isMesh) o.frustumCulled = false;
  });
  return root;
}
