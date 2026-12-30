import * as THREE from 'three';

function bodyMat(color, extras = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: extras.metalness ?? 0.62,
    roughness: extras.roughness ?? 0.26,
    clearcoat: extras.clearcoat ?? 0.7,
    clearcoatRoughness: 0.18,
    emissive: extras.emissive ?? 0x000000,
    emissiveIntensity: extras.emissiveIntensity ?? 0,
    envMapIntensity: 1.35,
  });
}

function add(kit, mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  kit.add(mesh);
  return mesh;
}

function panel(w, h, d, mat) {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  shape.moveTo(-hw * 0.7, -hh);
  shape.quadraticCurveTo(-hw, -hh * 0.2, -hw * 0.85, hh * 0.7);
  shape.quadraticCurveTo(0, hh, hw * 0.85, hh * 0.7);
  shape.quadraticCurveTo(hw, -hh * 0.2, hw * 0.7, -hh);
  shape.quadraticCurveTo(0, -hh * 1.05, -hw * 0.7, -hh);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  return new THREE.Mesh(geo, mat);
}

export function buildBodyKit(kitId, paintColor) {
  const kit = new THREE.Group();
  kit.name = 'bodykit';
  const paint = bodyMat(paintColor);
  const dark = bodyMat(0x141820, { metalness: 0.4, roughness: 0.34, clearcoat: 0.35 });
  const carbon = bodyMat(0x1b1f28, { metalness: 0.45, roughness: 0.32, clearcoat: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xa9cbe4,
    transparent: true,
    opacity: 0.34,
    roughness: 0.05,
    metalness: 0.02,
    transmission: 0.45,
    envMapIntensity: 1.5,
  });

  if (kitId === 'razor') {
    const wing = (side) => {
      const w = panel(0.34, 0.08, 0.03, carbon);
      w.position.set(0.28 * side, 0.73, 0.56);
      w.rotation.set(0.2, 0.35 * side, 0.7 * side);
      return w;
    };
    add(kit, wing(-1));
    add(kit, wing(1));

    const screen = panel(0.26, 0.16, 0.015, glass);
    screen.position.set(0, 1.00, 0.50);
    screen.rotation.x = -0.55;
    add(kit, screen);

    const splitter = panel(0.46, 0.1, 0.04, carbon);
    splitter.rotation.x = -Math.PI / 2;
    splitter.position.set(0, 0.23, 0.90);
    add(kit, splitter);

    const cheek = (side) => {
      const c = panel(0.16, 0.28, 0.05, paint);
      c.position.set(0.25 * side, 0.60, 0.46);
      c.rotation.y = 0.55 * side;
      return c;
    };
    add(kit, cheek(-1));
    add(kit, cheek(1));
  } else if (kitId === 'ronin') {
    const cowl = add(kit, new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), paint));
    cowl.scale.set(1.05, 0.82, 0.95);
    cowl.position.set(0, 0.79, 0.76);
    cowl.rotation.x = 0.4;

    const lamp = add(kit, new THREE.Mesh(new THREE.CircleGeometry(0.078, 24), new THREE.MeshStandardMaterial({
      color: 0xfff1c9, emissive: 0xffe0a0, emissiveIntensity: 2.1, roughness: 0.18,
    })));
    lamp.position.set(0, 0.77, 0.90);

    const screen = panel(0.2, 0.1, 0.012, glass);
    screen.position.set(0, 0.93, 0.62);
    screen.rotation.x = -0.55;
    add(kit, screen);

    const pipe = (x) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.5, 12), dark);
      p.rotation.x = Math.PI / 2.2;
      p.position.set(x, 0.45, -0.34);
      return add(kit, p);
    };
    pipe(-0.15);
    pipe(0.15);

    const tail = panel(0.22, 0.16, 0.18, paint);
    tail.position.set(0, 0.74, -0.80);
    tail.rotation.x = -0.35;
    add(kit, tail);

    const plate = add(kit, new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.012), bodyMat(0xf3efe2, { metalness: 0.05, roughness: 0.55, clearcoat: 0.1 })));
    plate.position.set(0, 0.57, -0.93);
  } else if (kitId === 'phantom') {
    const side = (x) => {
      const p = panel(0.46, 0.28, 0.035, paint);
      p.position.set(x, 0.52, 0.06);
      p.rotation.y = x < 0 ? -Math.PI / 2 : Math.PI / 2;
      return add(kit, p);
    };
    side(-0.28);
    side(0.28);

    const brow = add(kit, new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.016, 8, 22, Math.PI), new THREE.MeshStandardMaterial({
      color: 0x66f0ff, emissive: 0x33d6ff, emissiveIntensity: 2.2, roughness: 0.22,
    })));
    brow.rotation.x = Math.PI / 2;
    brow.position.set(0, 0.87, 0.78);

    const tail = panel(0.24, 0.14, 0.22, carbon);
    tail.position.set(0, 0.76, -0.78);
    tail.rotation.x = -0.4;
    add(kit, tail);

    const belly = panel(0.34, 0.5, 0.03, carbon);
    belly.rotation.x = -Math.PI / 2;
    belly.position.set(0, 0.24, 0.02);
    add(kit, belly);

    const nose = panel(0.28, 0.2, 0.06, paint);
    nose.position.set(0, 0.68, 0.80);
    nose.rotation.x = 0.25;
    add(kit, nose);
  } else {
    const lip = panel(0.26, 0.08, 0.06, carbon);
    lip.position.set(0, 0.73, -0.86);
    lip.rotation.x = -0.2;
    add(kit, lip);
    const belly = panel(0.3, 0.42, 0.025, dark);
    belly.rotation.x = -Math.PI / 2;
    belly.position.set(0, 0.25, 0.0);
    add(kit, belly);
  }

  return kit;
}
