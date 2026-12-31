import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const BASE = import.meta.env.BASE_URL || './';

export function assetUrl(path) {
  return `${BASE}${path}`.replace(/([^:]\/)\/+/g, '$1');
}

export class Assets {
  constructor(renderer) {
    this.renderer = renderer;
    this.gltf = new GLTFLoader();
    this.ktx2 = new KTX2Loader().setTranscoderPath(assetUrl('basis/')).detectSupport(renderer);
    this.gltf.setKTX2Loader(this.ktx2);
    this.gltf.setMeshoptDecoder(MeshoptDecoder);
    this.rgbe = new RGBELoader();
    this.tex = new THREE.TextureLoader();
    this.models = {};
    this.textures = {};
    this.hdr = {};
  }

  async loadTexture(key, path, { srgb = false, repeat = 1, anisotropy = 4 } = {}) {
    const t = await this.tex.loadAsync(assetUrl(path));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = anisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    this.textures[key] = t;
    return t;
  }

  async loadModel(key, path) {
    const gltf = await this.gltf.loadAsync(assetUrl(path));
    this.models[key] = gltf;
    return gltf;
  }

  async loadHdr(key, path) {
    const tex = await this.rgbe.loadAsync(assetUrl(path));
    tex.mapping = THREE.EquirectangularReflectionMapping;
    this.hdr[key] = tex;
    return tex;
  }

  async loadAll(quality, onProgress) {
    const jobs = [
      ['hdr-night', () => this.loadHdr('night', 'assets/hdri/neuer_zollhof_1k.hdr')],
      ['hdr-studio', () => this.loadHdr('studio', 'assets/hdri/studio_small_09_1k.hdr')],
      ['asphalt-d', () => this.loadTexture('asphaltDiff', 'assets/textures/asphalt_diff.jpg', { srgb: true, anisotropy: quality.anisotropy })],
      ['asphalt-n', () => this.loadTexture('asphaltNor', 'assets/textures/asphalt_nor.jpg', { anisotropy: quality.anisotropy })],
      ['asphalt-r', () => this.loadTexture('asphaltRough', 'assets/textures/asphalt_rough.jpg', { anisotropy: quality.anisotropy })],
      ['asphalt-ao', () => this.loadTexture('asphaltAo', 'assets/textures/asphalt_ao.jpg', { anisotropy: quality.anisotropy })],
      ['metal-d', () => this.loadTexture('metalDiff', 'assets/textures/metal_diff.jpg', { srgb: true, anisotropy: quality.anisotropy })],
      ['metal-n', () => this.loadTexture('metalNor', 'assets/textures/metal_nor.jpg', { anisotropy: quality.anisotropy })],
      ['metal-r', () => this.loadTexture('metalRough', 'assets/textures/metal_rough.jpg', { anisotropy: quality.anisotropy })],
      ['conc-d', () => this.loadTexture('concreteDiff', 'assets/textures/concrete_diff.jpg', { srgb: true, anisotropy: quality.anisotropy })],
      ['conc-n', () => this.loadTexture('concreteNor', 'assets/textures/concrete_nor.jpg', { anisotropy: quality.anisotropy })],
      ['conc-r', () => this.loadTexture('concreteRough', 'assets/textures/concrete_rough.jpg', { anisotropy: quality.anisotropy })],
      ['conc-ao', () => this.loadTexture('concreteAo', 'assets/textures/concrete_ao.jpg', { anisotropy: quality.anisotropy })],
      ['leather-d', () => this.loadTexture('leatherDiff', 'assets/textures/leather_diff.jpg', { srgb: true, anisotropy: quality.anisotropy })],
      ['leather-n', () => this.loadTexture('leatherNor', 'assets/textures/leather_nor.jpg', { anisotropy: quality.anisotropy })],
      ['bike', () => this.loadModel('bike', quality.id === 'low' ? 'assets/models/sport-motorcycle-lod1.glb' : 'assets/models/sport-motorcycle.glb')],
      ['bike-lod', () => this.loadModel('bikeLod', 'assets/models/sport-motorcycle-lod1.glb')],
      ['cruiser', () => this.loadModel('cruiser', 'assets/models/cruiser-motorcycle.glb')],
      ['helmet', () => this.loadModel('helmet', 'assets/models/helmet.glb')],
      ['rider-posed', () => this.loadModel('riderPosed', quality.id === 'low' ? 'assets/models/rider-human-lod.glb' : 'assets/models/rider-human.glb')],
      ['rider-lod', () => this.loadModel('riderLod', 'assets/models/rider-human-lod.glb')],
      ['hatch', () => this.loadModel('hatchback', 'assets/models/hatchback.glb')],
      ['suv', () => this.loadModel('suv', 'assets/models/suv.glb')],
      ['estate', () => this.loadModel('estate', 'assets/models/estate-car.glb')],
      ['taxi', () => this.loadModel('taxi', 'assets/models/yellow-taxi.glb')],
      ['apt', () => this.loadModel('apartment', 'assets/models/apartment-block.glb')],
      ['office', () => this.loadModel('office', 'assets/models/office-tower.glb')],
      ['shop', () => this.loadModel('storefront', 'assets/models/storefront-module.glb')],
      ['lamp', () => this.loadModel('lamp', 'assets/models/city-street-lamp.glb')],
      ['road', () => this.loadModel('road', 'assets/models/four-lane-city-road.glb')],
      ['walk', () => this.loadModel('sidewalk', 'assets/models/city-sidewalk.glb')],
      ['signal', () => this.loadModel('signal', 'assets/models/traffic-light.glb')],
    ];
    let done = 0;
    for (const [, fn] of jobs) {
      await fn();
      done += 1;
      onProgress?.(done / jobs.length);
    }
  }
}

export function cloneScene(gltf) {
  const root = gltf.scene.clone(true);
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (Array.isArray(obj.material)) obj.material = obj.material.map((m) => m.clone());
      else if (obj.material) obj.material = obj.material.clone();
    }
  });
  return root;
}

export function enableShadows(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}
