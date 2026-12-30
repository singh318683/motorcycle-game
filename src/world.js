import * as THREE from 'three';
import { cloneScene } from './assets.js';
import { makeNeonSign } from './textures.js';

const ROAD_LEN = 12;
const ROAD_COUNT = 18;
const SIGNS = [
  ['NOXLINE', '#39f0ff'],
  ['NIGHT MARKET', '#ff4ec8'],
  ['APEX FUEL', '#ffd24a'],
  ['VOLT CAFE', '#9dff4a'],
  ['CIRCUIT 9', '#8b7bff'],
];

function prep(root) {
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m) return;
        m.envMapIntensity = 0.85;
        if (m.map) {
          m.map.anisotropy = 8;
          m.map.minFilter = THREE.LinearMipmapLinearFilter;
        }
        if (m.normalMap) m.normalScale = new THREE.Vector2(1.1, 1.1);
      });
    }
  });
  return root;
}

export class World {
  constructor(scene, assets, quality) {
    this.scene = scene;
    this.assets = assets;
    this.quality = quality;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.roads = [];
    this.walks = [];
    this.buildings = [];
    this.lamps = [];
    this.signs = [];
    this.traffic = [];
    this.rivals = [];
    this.buildRoadSurface();
    this.buildTiles();
    this.buildCity();
    this.buildTraffic();
  }

  buildRoadSurface() {
    const diff = this.assets.textures.asphaltDiff;
    const nor = this.assets.textures.asphaltNor;
    const rough = this.assets.textures.asphaltRough;
    diff.repeat.set(8, 80);
    nor.repeat.set(8, 80);
    rough.repeat.set(8, 80);
    const ao = this.assets.textures.asphaltAo;
    if (ao) ao.repeat.set(8, 80);
    this.roadMat = new THREE.MeshStandardMaterial({
      map: diff,
      normalMap: nor,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: rough,
      aoMap: ao || null,
      roughness: 0.58,
      metalness: 0.14,
      envMapIntensity: 0.9,
    });
    const mat = this.roadMat;
    this.roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 240, 1, 40), mat);
    this.roadMesh.geometry.setAttribute('uv2', this.roadMesh.geometry.attributes.uv);
    this.roadMesh.rotation.x = -Math.PI / 2;
    this.roadMesh.receiveShadow = true;
    this.group.add(this.roadMesh);

    const lineMat = new THREE.MeshStandardMaterial({
      color: 0xc8c0a4,
      roughness: 0.7,
      metalness: 0.02,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    this.laneMarks = new THREE.Group();
    for (let z = -110; z < 130; z += 6) {
      for (const x of [-3.6, 0, 3.6]) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 2.4), lineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.015, z);
        this.laneMarks.add(dash);
      }
    }
    this.group.add(this.laneMarks);

    const cRough = this.assets.textures.concreteRough;
    const cAo = this.assets.textures.concreteAo;
    this.walkMat = new THREE.MeshStandardMaterial({
      map: this.assets.textures.concreteDiff,
      normalMap: this.assets.textures.concreteNor,
      roughnessMap: cRough || null,
      aoMap: cAo || null,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.78,
      metalness: 0.04,
      color: 0x6f7278,
      envMapIntensity: 0.4,
    });
    const conc = this.walkMat;
    this.assets.textures.concreteDiff.repeat.set(20, 80);
    this.assets.textures.concreteNor.repeat.set(20, 80);
    if (cRough) cRough.repeat.set(20, 80);
    if (cAo) cAo.repeat.set(20, 80);
    for (const side of [-1, 1]) {
      const walk = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 240), conc);
      walk.rotation.x = -Math.PI / 2;
      walk.position.set(side * 10.8, 0.04, 0);
      walk.receiveShadow = true;
      walk.geometry.setAttribute('uv2', walk.geometry.attributes.uv);
      this.group.add(walk);
    }

    this.puddles = [];
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x1a2430,
      roughness: 0.08,
      metalness: 0.85,
      envMapIntensity: 1.6,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 10; i++) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.45 + (i % 3) * 0.25, 16), puddleMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set((i % 2 === 0 ? -1 : 1) * (1.2 + (i % 4)), 0.02, -40 + i * 14);
      this.group.add(p);
      this.puddles.push(p);
    }
  }

  buildTiles() {
    const roadSrc = this.assets.models.road;
    for (let i = 0; i < ROAD_COUNT; i++) {
      const tile = prep(cloneScene(roadSrc));
      tile.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (m.color) m.color.multiplyScalar(0.78);
          if (m.emissive) m.emissive.multiplyScalar(0.35);
          m.envMapIntensity = 0.55;
          if (m.map) m.map.anisotropy = 8;
        });
      });
      tile.position.set(0, 0.002, (i - ROAD_COUNT / 2) * ROAD_LEN);
      this.group.add(tile);
      this.roads.push(tile);
    }
  }

  buildCity() {
    const apt = this.assets.models.apartment;
    const office = this.assets.models.office;
    const shop = this.assets.models.storefront;
    const lamp = this.assets.models.lamp;
    const signal = this.assets.models.signal;
    const density = this.quality.cityDensity;
    const count = Math.round(10 * density) + 4;

    for (let i = 0; i < count; i++) {
      const z = (i - count / 2) * 28;
      const leftKind = i % 3;
      const rightKind = (i + 1) % 3;
      const left = prep(cloneScene(leftKind === 0 ? apt : leftKind === 1 ? shop : office));
      const right = prep(cloneScene(rightKind === 0 ? office : rightKind === 1 ? apt : shop));
      left.position.set(-24, 0, z);
      left.rotation.y = Math.PI / 2;
      right.position.set(24, 0, z + 8);
      right.rotation.y = -Math.PI / 2;
      this.group.add(left, right);
      this.buildings.push(left, right);

      const [text, color] = SIGNS[i % SIGNS.length];
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 1.05),
        new THREE.MeshStandardMaterial({
          map: makeNeonSign(text, color),
          emissive: new THREE.Color(color),
          emissiveIntensity: 1.6,
          emissiveMap: makeNeonSign(text, color),
          roughness: 0.4,
        }),
      );
      sign.position.set(i % 2 === 0 ? -13.4 : 13.4, 4.6, z + 4);
      sign.scale.setScalar(1.15);
      sign.rotation.y = i % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(sign);
      this.signs.push(sign);
    }

    const lampCount = this.quality.lamps;
    for (let i = 0; i < lampCount; i++) {
      const z = (i - lampCount / 2) * 22;
      for (const side of [-1, 1]) {
        const l = prep(cloneScene(lamp));
        l.position.set(side * 9.1, 0, z);
        l.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        this.group.add(l);
        this.lamps.push(l);
        const light = new THREE.PointLight(0xffd9a0, 2.4, 22, 2);
        light.position.set(side * 7.4, 7.6, z);
        this.group.add(light);
        this.lamps.push(light);
      }
    }

    for (let i = 0; i < 4; i++) {
      const s = prep(cloneScene(signal));
      s.position.set(i % 2 === 0 ? -8.6 : 8.6, 0, (i - 1.5) * 48);
      this.group.add(s);
    }

    this.skyline = new THREE.Group();
    const skyMat = new THREE.MeshStandardMaterial({
      color: 0x0b1020,
      roughness: 0.85,
      metalness: 0.1,
      emissive: 0x1a2744,
      emissiveIntensity: 0.35,
    });
    for (let i = 0; i < 18; i++) {
      const h = 18 + (i * 17) % 46;
      const w = 8 + (i * 5) % 10;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 8), skyMat);
      b.position.set(-70 + i * 8.2, h / 2, 0);
      this.skyline.add(b);
      if (i % 2 === 0) {
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(w * 0.7, h * 0.55),
          new THREE.MeshBasicMaterial({ color: i % 4 === 0 ? 0xffc27a : 0x7ad7ff }),
        );
        win.material.toneMapped = false;
        win.position.set(b.position.x, h * 0.45, 4.05);
        this.skyline.add(win);
      }
    }
    this.group.add(this.skyline);
  }

  makeCar(kind) {
    const src = this.assets.models[kind];
    const root = prep(cloneScene(src));
    const colors = [0xb91c1c, 0x1d4ed8, 0xe5e7eb, 0x111827, 0x0f766e, 0xf59e0b];
    const tint = colors[Math.floor(Math.random() * colors.length)];
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m?.name && (m.name.includes('paint') || m.name === 'paint_body')) {
          m.color = new THREE.Color(tint);
        }
      });
    });
    return {
      root,
      kind,
      lane: 0,
      speed: 12 + Math.random() * 8,
      wheels: ['wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR'].map((n) => root.getObjectByName(n)),
    };
  }

  buildTraffic() {
    const kinds = ['hatchback', 'suv', 'estate', 'taxi'];
    const lanes = [-5.2, -1.75, 1.75, 5.2];
    for (let i = 0; i < this.quality.traffic; i++) {
      const car = this.makeCar(kinds[i % kinds.length]);
      car.lane = lanes[i % lanes.length];
      car.root.position.set(car.lane, 0, 30 + i * 28);
      car.root.rotation.y = 0;
      this.group.add(car.root);
      this.traffic.push(car);
    }
  }

  follow(playerZ) {
    this.roadMesh.position.z = playerZ;
    this.laneMarks.position.z = playerZ % 6;
    const span = ROAD_COUNT * ROAD_LEN;
    this.roads.forEach((tile) => {
      while (tile.position.z < playerZ - span / 2) tile.position.z += span;
      while (tile.position.z > playerZ + span / 2) tile.position.z -= span;
    });
    const bSpan = this.buildings.length * 14;
    this.buildings.forEach((b, i) => {
      while (b.position.z < playerZ - 80) b.position.z += Math.max(160, bSpan);
      while (b.position.z > playerZ + 140) b.position.z -= Math.max(160, bSpan);
    });
    this.signs.forEach((s) => {
      while (s.position.z < playerZ - 70) s.position.z += 160;
      while (s.position.z > playerZ + 140) s.position.z -= 160;
    });
    this.lamps.forEach((l) => {
      if (!l.position) return;
      while (l.position.z < playerZ - 70) l.position.z += 180;
      while (l.position.z > playerZ + 140) l.position.z -= 180;
    });
    if (this.skyline) this.skyline.position.z = playerZ + 108;
    this.puddles?.forEach((p) => {
      while (p.position.z < playerZ - 20) p.position.z += 140;
      while (p.position.z > playerZ + 120) p.position.z -= 140;
    });
  }

  setWet(wet) {
    if (this.roadMat) {
      this.roadMat.roughness = wet ? 0.22 : 0.62;
      this.roadMat.metalness = wet ? 0.38 : 0.12;
      this.roadMat.envMapIntensity = wet ? 1.35 : 0.75;
    }
    if (this.walkMat) {
      this.walkMat.roughness = wet ? 0.38 : 0.82;
      this.walkMat.envMapIntensity = wet ? 0.9 : 0.45;
    }
    this.puddles?.forEach((p) => { p.visible = wet; });
  }

  updateTraffic(dt, player) {
    const lanes = [-5.2, -1.75, 1.75, 5.2];
    for (const car of this.traffic) {
      car.root.position.z += car.speed * dt;
      if (car.root.position.z < player.z - 36) {
        car.root.position.z = player.z + 70 + Math.random() * 50;
        car.lane = lanes[Math.floor(Math.random() * lanes.length)];
        car.root.position.x = car.lane;
        car.speed = 12 + Math.random() * 10;
      }
      if (car.root.position.z > player.z + 140) {
        car.root.position.z = player.z + 40 + Math.random() * 30;
      }
      const spin = car.speed * dt * 2.2;
      car.wheels.forEach((w) => w && w.rotateX(spin));
    }
  }
}

export function roadBump(z, x) {
  return Math.sin(z * 0.37) * 0.012 + Math.sin(z * 1.7 + x) * 0.006 + Math.sin(z * 4.1) * 0.003;
}
