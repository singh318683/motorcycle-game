import * as THREE from 'three';
import { makeCarbonNormal } from './textures.js';

const CARBON = makeCarbonNormal();

function bodyMat(color, extras = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: extras.metalness ?? 0.58,
    roughness: extras.roughness ?? 0.28,
    normalMap: extras.normalMap ?? null,
    normalScale: new THREE.Vector2(extras.n ?? 0.25, extras.n ?? 0.25),
    emissive: extras.emissive ?? 0x000000,
    emissiveIntensity: extras.emissiveIntensity ?? 0,
    envMapIntensity: 1.25,
  });
}

function extrude(shape, depth, material, bevel = 0.012) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function wingletShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(0.18, 0.02, 0.34, -0.01);
  s.quadraticCurveTo(0.22, -0.05, 0.04, -0.035);
  s.quadraticCurveTo(-0.02, -0.02, 0, 0);
  return s;
}

function fairingShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.08, -0.16);
  s.quadraticCurveTo(-0.16, 0.02, -0.1, 0.2);
  s.quadraticCurveTo(0.0, 0.28, 0.12, 0.18);
  s.quadraticCurveTo(0.16, 0.0, 0.1, -0.18);
  s.quadraticCurveTo(0.0, -0.24, -0.08, -0.16);
  return s;
}

function tailShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.12, 0);
  s.quadraticCurveTo(-0.1, 0.08, 0, 0.1);
  s.quadraticCurveTo(0.16, 0.06, 0.22, 0);
  s.quadraticCurveTo(0.1, -0.05, 0, -0.04);
  s.quadraticCurveTo(-0.08, -0.03, -0.12, 0);
  return s;
}

function bellyShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.16, -0.28);
  s.quadraticCurveTo(-0.2, 0, -0.14, 0.3);
  s.lineTo(0.14, 0.3);
  s.quadraticCurveTo(0.2, 0, 0.16, -0.28);
  s.quadraticCurveTo(0, -0.34, -0.16, -0.28);
  return s;
}

export function buildBodyKit(kitId, paintColor) {
  const kit = new THREE.Group();
  kit.name = 'bodykit';
  const paint = bodyMat(paintColor);
  const dark = bodyMat(0x12151c, { metalness: 0.45, roughness: 0.34 });
  const carbon = bodyMat(0x1a1e27, { metalness: 0.38, roughness: 0.3, n: 0.9 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x9ec4e0,
    transparent: true,
    opacity: 0.38,
    roughness: 0.06,
    metalness: 0.05,
    transmission: 0.35,
    envMapIntensity: 1.4,
  });

  if (kitId === 'razor') {
    const wingL = extrude(wingletShape(), 0.035, carbon, 0.008);
    wingL.rotation.set(0.15, 0.15, 0.55);
    wingL.position.set(-0.30, 0.74, 0.58);
    const wingR = wingL.clone();
    wingR.rotation.z = -0.55;
    wingR.rotation.y = -0.15;
    wingR.position.x = 0.30;

    const screen = extrude((() => {
      const s = new THREE.Shape();
      s.moveTo(-0.13, 0);
      s.quadraticCurveTo(0, 0.2, 0.13, 0);
      s.quadraticCurveTo(0, -0.02, -0.13, 0);
      return s;
    })(), 0.02, glass, 0.004);
    screen.position.set(0, 1.00, 0.50);
    screen.rotation.x = -0.45;

    const splitter = extrude((() => {
      const s = new THREE.Shape();
      s.moveTo(-0.24, -0.04);
      s.quadraticCurveTo(0, -0.08, 0.24, -0.04);
      s.lineTo(0.2, 0.05);
      s.quadraticCurveTo(0, 0.02, -0.2, 0.05);
      return s;
    })(), 0.08, carbon, 0.01);
    splitter.rotation.x = -Math.PI / 2;
    splitter.scale.set(0.85, 0.7, 0.55);
    splitter.position.set(0, 0.24, 0.92);

    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), paint);
    cheekL.scale.set(0.22, 0.55, 0.95);
    cheekL.position.set(-0.26, 0.62, 0.48);
    cheekL.castShadow = true;
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.24;

    kit.add(wingL, wingR, screen, splitter, cheekL, cheekR);
  } else if (kitId === 'ronin') {
    const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), paint);
    cowl.scale.set(1.05, 0.85, 0.9);
    cowl.position.set(0, 0.80, 0.74);
    cowl.rotation.x = 0.35;
    cowl.castShadow = true;

    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24), new THREE.MeshStandardMaterial({
      color: 0xfff1c9, emissive: 0xffe0a0, emissiveIntensity: 2.4, roughness: 0.18,
    }));
    lamp.position.set(0, 0.78, 0.90);

    const screen = extrude((() => {
      const s = new THREE.Shape();
      s.moveTo(-0.1, 0);
      s.quadraticCurveTo(0, 0.1, 0.1, 0);
      s.lineTo(0.08, -0.02);
      s.quadraticCurveTo(0, 0.04, -0.08, -0.02);
      return s;
    })(), 0.015, glass, 0.003);
    screen.position.set(0, 0.94, 0.62);
    screen.rotation.x = -0.5;

    const pipe = (x) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.52, 12), dark);
      p.rotation.x = Math.PI / 2.15;
      p.position.set(x, 0.46, -0.32);
      p.castShadow = true;
      return p;
    };

    const tail = extrude(tailShape(), 0.16, paint, 0.012);
    tail.rotation.x = -0.2;
    tail.position.set(0, 0.74, -0.78);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.015), bodyMat(0xf3efe2, { metalness: 0.05, roughness: 0.55 }));
    plate.position.set(0, 0.58, -0.92);

    kit.add(cowl, lamp, screen, pipe(-0.15), pipe(0.15), tail, plate);
  } else if (kitId === 'phantom') {
    const sideL = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), paint);
    sideL.scale.set(0.09, 0.34, 1.05);
    sideL.position.set(-0.33, 0.52, 0.06);
    sideL.castShadow = true;
    const sideR = sideL.clone();
    sideR.position.x = 0.27;

    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 20, Math.PI), new THREE.MeshStandardMaterial({
      color: 0x66f0ff, emissive: 0x33d6ff, emissiveIntensity: 2.6, roughness: 0.22,
    }));
    brow.rotation.x = Math.PI / 2;
    brow.position.set(0, 0.88, 0.78);

    const tail = extrude(tailShape(), 0.2, carbon, 0.014);
    tail.scale.set(1.15, 1.1, 1);
    tail.rotation.x = -0.28;
    tail.position.set(0, 0.76, -0.76);

    const belly = extrude(bellyShape(), 0.04, carbon, 0.01);
    belly.rotation.x = -Math.PI / 2;
    belly.position.set(0, 0.25, 0.04);

    const nose = extrude(fairingShape(), 0.05, paint, 0.012);
    nose.scale.set(0.9, 0.7, 1);
    nose.position.set(0, 0.70, 0.78);
    nose.rotation.x = 0.2;

    kit.add(sideL, sideR, brow, tail, belly, nose);
  } else {
    const lip = extrude(tailShape(), 0.08, carbon, 0.01);
    lip.scale.set(0.85, 0.7, 1);
    lip.position.set(0, 0.73, -0.84);
    lip.rotation.x = -0.15;
    const belly = extrude(bellyShape(), 0.03, dark, 0.008);
    belly.rotation.x = -Math.PI / 2;
    belly.scale.set(0.85, 0.8, 1);
    belly.position.set(0, 0.26, 0.02);
    kit.add(lip, belly);
  }

  kit.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return kit;
}
