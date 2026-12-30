import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAmount: { value: 0 },
    uDir: { value: new THREE.Vector2(0, 0.012) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uAmount;
    uniform vec2 uDir;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      if (uAmount < 0.001) {
        gl_FragColor = color;
        return;
      }
      vec2 dir = uDir * uAmount;
      color += texture2D(tDiffuse, vUv - dir * 0.25);
      color += texture2D(tDiffuse, vUv - dir * 0.5);
      color += texture2D(tDiffuse, vUv - dir * 0.75);
      color += texture2D(tDiffuse, vUv - dir);
      color += texture2D(tDiffuse, vUv + dir * 0.2);
      gl_FragColor = color / 6.0;
    }
  `,
};

const BlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uDir: { value: new THREE.Vector2(1, 0) },
    uRes: { value: new THREE.Vector2(256, 256) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uDir;
    uniform vec2 uRes;
    varying vec2 vUv;
    void main() {
      vec2 px = uDir / uRes;
      vec4 c = texture2D(tDiffuse, vUv) * 0.227;
      c += texture2D(tDiffuse, vUv + px * 1.384) * 0.316;
      c += texture2D(tDiffuse, vUv - px * 1.384) * 0.316;
      c += texture2D(tDiffuse, vUv + px * 3.230) * 0.070;
      c += texture2D(tDiffuse, vUv - px * 3.230) * 0.070;
      gl_FragColor = c;
    }
  `,
};

export class ContactShadows {
  constructor(renderer, size = 256) {
    this.renderer = renderer;
    this.size = size;
    this.rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true });
    this.blur = new THREE.WebGLRenderTarget(size, size);
    this.halfW = 2.3;
    this.halfL = 2.8;
    this.cam = new THREE.OrthographicCamera(-this.halfW, this.halfW, this.halfL, -this.halfL, 0.05, 5);
    this.darkMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.hidden = [];
    this.plane = new THREE.Mesh(
      new THREE.PlaneGeometry(this.halfW * 2, this.halfL * 2),
      new THREE.ShaderMaterial({
        uniforms: {
          tShadow: { value: this.rt.texture },
          uOpacity: { value: 0.5 },
        },
        transparent: true,
        depthWrite: false,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D tShadow;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
            float s = texture2D(tShadow, uv).r;
            float shade = 1.0 - s;
            vec2 edge = smoothstep(vec2(0.0), vec2(0.28), vUv) * smoothstep(vec2(0.0), vec2(0.28), 1.0 - vUv);
            float fade = edge.x * edge.y;
            float tire = 0.0;
            tire += smoothstep(0.11, 0.0, length((vUv - vec2(0.5, 0.70)) * vec2(1.8, 1.0)));
            tire += smoothstep(0.11, 0.0, length((vUv - vec2(0.5, 0.30)) * vec2(1.8, 1.0)));
            float a = clamp(shade * 0.7 + tire * 0.28, 0.0, 1.0) * fade * uOpacity;
            if (a < 0.015) discard;
            gl_FragColor = vec4(0.0, 0.0, 0.0, a);
          }
        `,
      }),
    );
    this.plane.rotation.x = -Math.PI / 2;
    this.plane.renderOrder = 2;
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.blurMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(BlurShader.uniforms),
      vertexShader: BlurShader.vertexShader,
      fragmentShader: BlurShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    this.blurMat.uniforms.uRes.value.set(size, size);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blurMat);
    this.quadScene.add(this.quad);
  }

  resize(size) {
    this.size = size;
    this.rt.setSize(size, size);
    this.blur.setSize(size, size);
    this.blurMat.uniforms.uRes.value.set(size, size);
  }

  update(scene, bikeRoot, follow) {
    this.cam.up.set(0, 0, -1);
    this.cam.position.set(follow.x, 2.4, follow.z);
    this.cam.lookAt(follow.x, 0, follow.z);
    this.cam.updateMatrixWorld();

    const prev = scene.overrideMaterial;
    const bg = scene.background;
    const fog = scene.fog;
    scene.overrideMaterial = this.darkMat;
    scene.background = new THREE.Color(0xffffff);
    scene.fog = null;

    const restore = [];
    const planeWasVisible = this.plane.visible;
    this.plane.visible = false;
    scene.traverse((obj) => {
      if (obj.isMesh && obj !== this.plane) {
        let p = obj;
        let underBike = false;
        while (p) {
          if (p === bikeRoot) underBike = true;
          p = p.parent;
        }
        if (!underBike) {
          restore.push([obj, obj.visible]);
          obj.visible = false;
        }
      }
    });

    const prevRT = this.renderer.getRenderTarget();
    const prevClear = this.renderer.getClearColor(new THREE.Color()).clone();
    const prevAlpha = this.renderer.getClearAlpha();
    this.renderer.setRenderTarget(this.rt);
    this.renderer.setClearColor(0xffffff, 1);
    this.renderer.clear(true, true, true);
    this.renderer.render(scene, this.cam);

    for (let i = 0; i < 3; i++) {
      this.blurMat.uniforms.tDiffuse.value = this.rt.texture;
      this.blurMat.uniforms.uDir.value.set(1.4 + i, 0);
      this.renderer.setRenderTarget(this.blur);
      this.renderer.render(this.quadScene, this.quadCam);
      this.blurMat.uniforms.tDiffuse.value = this.blur.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1.4 + i);
      this.renderer.setRenderTarget(this.rt);
      this.renderer.render(this.quadScene, this.quadCam);
    }
    this.plane.material.uniforms.tShadow.value = this.rt.texture;

    restore.forEach(([obj, vis]) => { obj.visible = vis; });
    this.plane.visible = planeWasVisible;
    scene.overrideMaterial = prev;
    scene.background = bg;
    scene.fog = fog;
    this.renderer.setRenderTarget(prevRT);
    this.renderer.setClearColor(prevClear, prevAlpha);
    this.plane.position.set(follow.x, 0.03, follow.z);
  }
}

export function createComposer(renderer, scene, camera, quality) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let bloom = null;
  if (quality.bloom) {
    bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.28, 0.45, 0.92);
    composer.addPass(bloom);
  }
  const blur = new ShaderPass(MotionBlurShader);
  blur.enabled = quality.motionBlur;
  composer.addPass(blur);
  let grade = null;
  if (quality.grade) {
    grade = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(tDiffuse, vUv);
          vec3 col = c.rgb;
          col = pow(col, vec3(0.96));
          col.r *= 1.04;
          col.b *= 1.08;
          col.g *= 0.98;
          float vig = smoothstep(1.15, 0.35, length(vUv - 0.5));
          col *= mix(0.78, 1.0, vig);
          gl_FragColor = vec4(col, c.a);
        }
      `,
    });
    composer.addPass(grade);
  }
  composer.addPass(new OutputPass());
  return { composer, bloom, blur, grade };
}

export function setMotionBlur(blurPass, speed, enabled) {
  if (!blurPass) return;
  blurPass.enabled = enabled;
  const t = THREE.MathUtils.clamp((speed - 8) / 42, 0, 1);
  blurPass.uniforms.uAmount.value = enabled ? t * t * 1.35 : 0;
  blurPass.uniforms.uDir.value.set(0, 0.008 + t * 0.02);
}
