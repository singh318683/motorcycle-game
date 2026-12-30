import * as THREE from 'three';

export class RainSystem {
  constructor(scene, quality) {
    this.scene = scene;
    this.enabled = true;
    this.count = quality.rainCount ?? 900;
    this.group = new THREE.Group();
    this.group.name = 'rain';
    scene.add(this.group);

    const positions = new Float32Array(this.count * 6);
    this.positions = positions;
    this.seeds = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) this.seeds[i] = Math.random();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.lines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({
        color: 0xb9d4ea,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
    );
    this.lines.frustumCulled = false;
    this.group.add(this.lines);

    this.splashes = [];
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xcfe6f7,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const splashCount = quality.rainSplashes ?? 18;
    for (let i = 0; i < splashCount; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.08, 12), splashMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      ring.userData.life = 0;
      this.group.add(ring);
      this.splashes.push(ring);
    }

    this.spray = new THREE.Points(
      new THREE.BufferGeometry(),
      new THREE.PointsMaterial({
        color: 0xd5e7f5,
        size: 0.045,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    const sprayN = quality.rainSpray ?? 40;
    const sp = new Float32Array(sprayN * 3);
    this.spray.geometry.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.spray.frustumCulled = false;
    this.spray.userData.vel = Array.from({ length: sprayN }, () => new THREE.Vector3());
    this.group.add(this.spray);
    this.sprayN = sprayN;
  }

  setEnabled(on) {
    this.enabled = on;
    this.group.visible = on;
  }

  update(dt, focus, speed) {
    if (!this.enabled) return;
    const pos = this.positions;
    const span = 18;
    for (let i = 0; i < this.count; i++) {
      const i6 = i * 6;
      let x = pos[i6];
      let y = pos[i6 + 1];
      let z = pos[i6 + 2];
      if (y <= 0.05 || z < focus.z - 8 || z > focus.z + span) {
        x = focus.x + (Math.random() - 0.5) * 16;
        y = 4 + Math.random() * 8;
        z = focus.z + Math.random() * span - 2;
      } else {
        y -= (14 + speed * 0.15) * dt;
        z -= speed * dt * 0.35;
        x += Math.sin(this.seeds[i] * 20 + y) * dt * 0.4;
      }
      pos[i6] = x;
      pos[i6 + 1] = y;
      pos[i6 + 2] = z;
      pos[i6 + 3] = x + 0.02;
      pos[i6 + 4] = y - 0.38;
      pos[i6 + 5] = z - 0.08;
    }
    this.lines.geometry.attributes.position.needsUpdate = true;

    if (Math.random() < 0.35) {
      const ring = this.splashes.find((s) => !s.visible);
      if (ring) {
        ring.visible = true;
        ring.userData.life = 0.35;
        ring.position.set(focus.x + (Math.random() - 0.5) * 8, 0.03, focus.z + Math.random() * 10);
        ring.scale.setScalar(0.4);
      }
    }
    for (const ring of this.splashes) {
      if (!ring.visible) continue;
      ring.userData.life -= dt;
      ring.scale.addScalar(dt * 2.2);
      ring.material.opacity = Math.max(0, ring.userData.life * 1.4);
      if (ring.userData.life <= 0) ring.visible = false;
    }

    const sp = this.spray.geometry.attributes.position;
    for (let i = 0; i < this.sprayN; i++) {
      let x = sp.getX(i);
      let y = sp.getY(i);
      let z = sp.getZ(i);
      const v = this.spray.userData.vel[i];
      if (y <= 0.02 || z < focus.z - 3) {
        x = focus.x + (Math.random() - 0.5) * 0.35;
        y = 0.08;
        z = focus.z - 0.7;
        v.set((Math.random() - 0.5) * 1.2, 0.6 + Math.random() * 0.8, -1.5 - speed * 0.04);
      } else {
        v.y -= 4 * dt;
        x += v.x * dt;
        y += v.y * dt;
        z += v.z * dt;
      }
      sp.setXYZ(i, x, y, z);
    }
    sp.needsUpdate = true;
    this.spray.material.opacity = speed > 4 ? 0.4 : 0.12;
  }
}
