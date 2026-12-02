// Cinder Coast GP — shared constants.
// All tuning numbers for the coastal cliff circuit live here.
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const WORLD_W = 2600;
export const WORLD_H = 1700;

export const TRACK_HALF_WIDTH = 58; // asphalt half-width in world px
export const WALL_MARGIN = 16; // extra run-off before the wall bites
export const TOTAL_LAPS = 3;

// Display speed: world px/s -> km/h shown on the HUD.
export const SPEED_SCALE = 0.36;

// Physics tuning (arcade grip model, see physics.js).
export const PHYS = {
  accel: 300, // px/s^2 full throttle
  brake: 560, // px/s^2 braking
  reverseAccel: 170,
  topSpeed: 540, // px/s on asphalt (~194 km/h)
  offTrackTopSpeed: 260,
  drag: 0.22, // 1/s aerodynamic drag
  rollingDrag: 14, // px/s^2 rolling resistance
  steerRate: 2.55, // rad/s at full lock, scaled by speed
  steerSpeedFalloff: 320, // steering authority fades above this speed
  gripNormal: 7.0, // lateral velocity decay 1/s
  gripDrift: 1.6, // lateral decay while handbraking / hard sliding
  driftSlipThreshold: 95, // lateral px/s that counts as a slide
  wallBounce: 0.45, // speed kept after a wall hit
};

// Colours used across render / HUD.
export const COLORS = {
  grass: '#4d8f3f',
  grassDark: '#437f36',
  sand: '#d9c184',
  cliff: '#8a6b4a',
  sea: '#1d6f8e',
  seaDeep: '#155a75',
  asphalt: '#3a3d42',
  asphaltEdge: '#e8e8e8',
  curbRed: '#c8352c',
  curbWhite: '#f2f2f2',
  hudPanel: 'rgba(8, 18, 28, 0.78)',
  hudText: '#f4f7f8',
  hudAccent: '#19d3e6',
};

export const LAP_LINE_COLORS = ['#ffffff', '#111111'];

// Seeded RNG (mulberry32) — deterministic poses and decor.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
