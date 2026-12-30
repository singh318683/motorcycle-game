const KEY = 'noxline-save-v1';

export const PAINTS = [
  { id: 'pearl', name: 'Pearl White', color: 0xf2f4f8, cost: 0 },
  { id: 'midnight', name: 'Midnight', color: 0x12141c, cost: 0 },
  { id: 'crimson', name: 'Crimson', color: 0xb1122a, cost: 250 },
  { id: 'ion', name: 'Ion Blue', color: 0x1d4ed8, cost: 250 },
  { id: 'volt', name: 'Volt Lime', color: 0x65d60f, cost: 400 },
  { id: 'ember', name: 'Ember', color: 0xf97316, cost: 400 },
  { id: 'orchid', name: 'Orchid', color: 0xa21caf, cost: 600 },
  { id: 'gold', name: 'Solar Gold', color: 0xd4a017, cost: 800 },
];

export const KITS = [
  { id: 'stock', name: 'Stock', blurb: 'Factory fairing, clean and balanced.', cost: 0 },
  { id: 'razor', name: 'Razor Aero', blurb: 'Winglets, splitter, and a tall race screen.', cost: 350 },
  { id: 'ronin', name: 'Ronin Street', blurb: 'Round cowl, high pipes, number plate.', cost: 350 },
  { id: 'phantom', name: 'Phantom Wide', blurb: 'Wide body, LED brow, carbon tail.', cost: 700 },
];

export const GLOWS = [
  { id: 'off', name: 'Off', color: 0x000000, cost: 0 },
  { id: 'cyan', name: 'Cyan', color: 0x22e0ff, cost: 0 },
  { id: 'magenta', name: 'Magenta', color: 0xff3db5, cost: 200 },
  { id: 'lime', name: 'Lime', color: 0x9dff3d, cost: 200 },
  { id: 'amber', name: 'Amber', color: 0xffb020, cost: 300 },
  { id: 'violet', name: 'Violet', color: 0x8b5cff, cost: 450 },
];

const DEFAULT = {
  credits: 0,
  paint: 'pearl',
  kit: 'stock',
  glow: 'cyan',
  unlockedPaints: ['pearl', 'midnight'],
  unlockedKits: ['stock'],
  unlockedGlows: ['off', 'cyan'],
  bestTime: null,
  wins: 0,
  races: 0,
  muted: false,
  quality: 'auto',
  rain: true,
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, unlockedPaints: [...DEFAULT.unlockedPaints], unlockedKits: [...DEFAULT.unlockedKits], unlockedGlows: [...DEFAULT.unlockedGlows] };
    return { ...DEFAULT, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT };
  }
}

export function writeSave(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function isUnlocked(save, kind, id) {
  if (kind === 'paint') return save.unlockedPaints.includes(id);
  if (kind === 'kit') return save.unlockedKits.includes(id);
  return save.unlockedGlows.includes(id);
}

export function unlockItem(save, kind, id, cost) {
  if (save.credits < cost) return false;
  save.credits -= cost;
  if (kind === 'paint' && !save.unlockedPaints.includes(id)) save.unlockedPaints.push(id);
  if (kind === 'kit' && !save.unlockedKits.includes(id)) save.unlockedKits.push(id);
  if (kind === 'glow' && !save.unlockedGlows.includes(id)) save.unlockedGlows.push(id);
  writeSave(save);
  return true;
}
