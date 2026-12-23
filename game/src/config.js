// Duskline Kart GP — shared constants, the eight racers, and small math helpers.
// One sunset-harbor circuit, three laps, eight karts, items that reward comebacks.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const ROAD_WIDTH = 2100;
export const CAMERA_HEIGHT = 1120;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const DRAW_DISTANCE = 190;
export const FOG_DENSITY = 2.5;
export const MAX_SPEED = 9800;
export const BOOST_SPEED = 12200;
export const OFFROAD_SPEED = 4300;
export const TOTAL_LAPS = 3;
export const KART_WORLD_WIDTH = 780;

// Distinct by colour, helmet pattern and number so every rival reads at a glance.
export const RACERS = [
  { name: 'YOU',   color: '#ff5a4e', dark: '#c93327', accent: '#ffd166', helmet: '#fff3e2', pattern: 'stripe', number: 7 },
  { name: 'NOVA',  color: '#7c5cff', dark: '#4b2fb8', accent: '#7ef0d4', helmet: '#2b2350', pattern: 'stars',  number: 3 },
  { name: 'KIKO',  color: '#ff9f1c', dark: '#c96a00', accent: '#fff3e2', helmet: '#ff5a4e', pattern: 'dots',   number: 5 },
  { name: 'ZARA',  color: '#00b4a2', dark: '#00796d', accent: '#ffd166', helmet: '#eafffb', pattern: 'wave',   number: 9 },
  { name: 'BRAM',  color: '#3e7bfa', dark: '#21499e', accent: '#ffffff', helmet: '#ffd166', pattern: 'stripe', number: 2 },
  { name: 'MILO',  color: '#ef476f', dark: '#b51f47', accent: '#7ef0d4', helmet: '#fff3e2', pattern: 'dots',   number: 8 },
  { name: 'PICO',  color: '#8ac926', dark: '#55840d', accent: '#ff9f1c', helmet: '#23401a', pattern: 'wave',   number: 4 },
  { name: 'SABLE', color: '#f4f1de', dark: '#b8b09a', accent: '#ff5a4e', helmet: '#23233a', pattern: 'stars',  number: 6 },
];

export const PALETTE = {
  ink: '#1d1b36',
  cream: '#fff3e2',
  coral: '#ff5a4e',
  gold: '#ffd166',
  teal: '#00b4a2',
  sea: '#128091',
  seaDeep: '#0b5e73',
  sand: '#e8b478',
  grass: '#3f9d63',
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeIn = (a, b, t) => a + (b - a) * t * t;
export const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half = (w1 + w2) * pct / 2;
  return Math.abs(x1 - x2) < half;
};

/** Deterministic random source so scenery and screenshot scenes are stable. */
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const tenth = Math.floor((seconds % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenth}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
