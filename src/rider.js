import * as THREE from 'three';

const SUIT_COLORS = {
  player: 0x3d6cb0,
};

export function createRacingRider(assets, { suit = SUIT_COLORS.player, lod = false } = {}) {
  const source = lod ? (assets?.models?.riderLod || assets?.models?.riderPosed) : assets?.models?.riderPosed;
  if (!source) {
    const empty = new THREE.Group();
    empty.name = 'rider';
    return empty;
  }

  const root = new THREE.Group();
  root.name = 'rider';
  const posed = source.scene.clone(true);
  const suitColor = new THREE.Color(suit);
  posed.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const cloned = mats.map((mat) => {
      if (!mat) return mat;
      const next = mat.clone();
      next.envMapIntensity = next.name === 'Helmet' || next.name === 'Visor' ? 1.7 : 1.15;
      if (next.normalMap) next.normalScale = new THREE.Vector2(0.85, 0.85);
      if (next.name === 'Suit') {
        // Keep the leather albedo so panels and wear stay visible, then tint the suit.
        next.color = suitColor.clone();
        next.roughness = 0.46;
        next.metalness = 0.04;
      }
      if (next.name === 'Visor') {
        next.map = null;
        next.roughness = 0.06;
        next.metalness = 0.55;
        next.color = new THREE.Color(0x05070c);
      }
      if (next.name === 'Helmet') {
        next.roughness = 0.16;
        next.metalness = 0.28;
      }
      if (next.name === 'Glove' || next.name === 'Boot') {
        next.roughness = next.name === 'Boot' ? 0.4 : 0.5;
        next.metalness = 0.05;
      }
      return next;
    });
    o.material = Array.isArray(o.material) ? cloned : cloned[0];
  });
  // Blender bake is already in bike space: nose +Z after glTF conversion.
  posed.position.set(0, 0, 0);
  posed.rotation.set(0, 0, 0);
  root.add(posed);
  return root;
}
