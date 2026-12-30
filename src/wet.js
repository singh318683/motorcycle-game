import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export function createPlanarProbe(geometry, size) {
  const reflector = new Reflector(geometry, {
    textureWidth: size,
    textureHeight: size,
    color: 0x8899aa,
    clipBias: 0.003,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.material.colorWrite = false;
  reflector.material.depthWrite = false;
  reflector.frustumCulled = false;
  return reflector;
}

export function makeReflectionOverlay(probe, normalMap) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tReflect: { value: probe.getRenderTarget().texture },
      tMatrix: { value: probe.material.uniforms.textureMatrix.value },
      tNormal: { value: normalMap },
      uWet: { value: 1 },
      uOpacity: { value: 0.38 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform mat4 tMatrix;
      varying vec4 vCoord;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vec4 mv = viewMatrix * world;
        vView = -mv.xyz;
        vCoord = tMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D tReflect;
      uniform sampler2D tNormal;
      uniform float uWet;
      uniform float uOpacity;
      varying vec4 vCoord;
      varying vec2 vUv;
      varying vec3 vWorld;
      varying vec3 vView;
      void main() {
        if (uWet < 0.5) discard;
        vec3 n = texture2D(tNormal, vUv * 8.0).xyz * 2.0 - 1.0;
        vec4 coord = vCoord;
        coord.xy += n.xy * 0.035 * coord.w;
        vec3 refl = texture2DProj(tReflect, coord).rgb;
        float fres = pow(1.0 - clamp(dot(normalize(vec3(0.0, 1.0, 0.0)), normalize(vView)), 0.0, 1.0), 2.2);
        float a = clamp(fres * uOpacity, 0.0, 0.4);
        gl_FragColor = vec4(refl, a);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(16.2, 90), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.028;
  mesh.renderOrder = 1;
  return mesh;
}
