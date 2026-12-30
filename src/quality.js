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
