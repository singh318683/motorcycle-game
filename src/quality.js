export const QUALITY = {
  low: {
    id: 'low',
    pixelRatio: 1,
    shadows: false,
    bloom: false,
    motionBlur: false,
    contact: true,
    hdriBg: false,
    cityDensity: 0.55,
    traffic: 4,
    lamps: 6,
    anisotropy: 1,
    reflections: false,
    reflectSize: 256,
    rainCount: 420,
    rainSplashes: 8,
    rainSpray: 18,
    grade: true,
  },
  medium: {
    id: 'medium',
    pixelRatio: 1.25,
    shadows: true,
    bloom: true,
    motionBlur: true,
    contact: true,
    hdriBg: true,
    cityDensity: 0.8,
    traffic: 6,
    lamps: 8,
    anisotropy: 4,
    reflections: true,
    reflectSize: 384,
    rainCount: 900,
    rainSplashes: 16,
    rainSpray: 36,
    grade: true,
  },
  high: {
    id: 'high',
    pixelRatio: 1.75,
    shadows: true,
    bloom: true,
    motionBlur: true,
    contact: true,
    hdriBg: true,
    cityDensity: 1,
    traffic: 8,
    lamps: 10,
    anisotropy: 8,
    reflections: true,
    reflectSize: 640,
    rainCount: 1400,
    rainSplashes: 24,
    rainSpray: 56,
    grade: true,
  },
};

export function detectQuality() {
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 820;
  const mem = navigator.deviceMemory || (mobile ? 4 : 8);
  const cores = navigator.hardwareConcurrency || 4;
  if (mobile || mem <= 4 || cores <= 4) return 'medium';
  if (mem <= 6) return 'medium';
  return 'high';
}

export function resolveQuality(setting) {
  if (setting && setting !== 'auto' && QUALITY[setting]) return QUALITY[setting];
  return QUALITY[detectQuality()];
}
