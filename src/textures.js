import * as THREE from 'three';

function canvasTex(draw, size = 256, srgb = false) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function makeTireNormal() {
  return canvasTex((ctx, s) => {
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 10) {
      ctx.fillStyle = y % 20 === 0 ? '#6a6aff' : '#9696ff';
      ctx.fillRect(0, y, s, 5);
      ctx.fillStyle = '#7070f0';
      for (let x = 0; x < s; x += 18) ctx.fillRect(x + ((y / 10) % 2) * 8, y, 8, 5);
    }
  }, 256);
}

export function makeCarbonNormal() {
  return canvasTex((ctx, s) => {
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 8) {
      for (let x = 0; x < s; x += 8) {
        const odd = ((x + y) / 8) % 2 === 0;
        ctx.fillStyle = odd ? '#6e6ef2' : '#9292ff';
        ctx.fillRect(x, y, 8, 8);
      }
    }
  }, 256);
}

export function makePaintNormal() {
  return canvasTex((ctx, s) => {
    const img = ctx.createImageData(s, s);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 118 + Math.random() * 20;
      img.data[i] = n;
      img.data[i + 1] = n;
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, 256);
}

export function makeGlowSprite() {
  return canvasTex((ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, 128);
}

export function makeLaneTexture() {
  return canvasTex((ctx, s) => {
    ctx.fillStyle = '#00000000';
    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = '#e8e2c8';
    ctx.fillRect(s * 0.48, 0, s * 0.04, s * 0.42);
    ctx.fillRect(s * 0.48, s * 0.58, s * 0.04, s * 0.42);
  }, 256, true);
}

export function makeNeonSign(text, color) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#070910';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 108);
  ctx.font = '700 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
