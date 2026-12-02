// Cinder Coast GP — the four cars and their drivers.
// Each car has its own silhouette, colour and handling character so the
// field reads at a glance on the track and on the minimap.

export const DRIVERS = [
  {
    id: 'player',
    number: 7,
    name: 'Kestrel',
    color: '#19d3e6',
    dark: '#0d7d8c',
    body: 'openwheel', // narrow single-seater, exposed wheels
    topSpeed: 540,
    accel: 300,
    grip: 1.0,
    mistakeRate: 0,
    lineOffset: 0,
    isPlayer: true,
  },
  {
    id: 'bramble',
    number: 3,
    name: 'Bramble',
    color: '#ff7a1a',
    dark: '#a34a08',
    body: 'coupe', // low two-door coupe with a rear wing
    topSpeed: 528,
    accel: 292,
    grip: 0.97,
    mistakeRate: 0.10,
    lineOffset: -14,
    isPlayer: false,
  },
  {
    id: 'mako',
    number: 12,
    name: 'Mako',
    color: '#2f6bff',
    dark: '#173a94',
    body: 'hatchback', // short hatchback, tall roof
    topSpeed: 522,
    accel: 305,
    grip: 1.02,
    mistakeRate: 0.16,
    lineOffset: 12,
    isPlayer: false,
  },
  {
    id: 'juno',
    number: 21,
    name: 'Juno',
    color: '#ffd21a',
    dark: '#a37f00',
    body: 'pickup', // long pickup silhouette with an open bed
    topSpeed: 516,
    accel: 285,
    grip: 0.94,
    mistakeRate: 0.22,
    lineOffset: -6,
    isPlayer: false,
  },
];

// Fresh race state for one car. `slot` is the grid position (0 = pole).
export function makeCar(driver, slot) {
  return {
    driver,
    slot,
    x: 0,
    y: 0,
    angle: 0,
    vx: 0,
    vy: 0,
    speed: 0, // forward speed along the heading, px/s
    lateral: 0, // sideways slip, px/s (drifting shows here)
    lap: 1,
    progress: 0, // total distance raced along the track, px
    trackIndex: 0,
    offTrack: false,
    drifting: false,
    lapStartTime: 0,
    lastLapMs: null,
    bestLapMs: null,
    lapTimes: [],
    finished: false,
    finishMs: null,
    place: 0,
    // AI only
    aiMistakeUntil: 0,
    aiMistakeSteer: 0,
    aiNextMistake: 6 + Math.random() * 10,
  };
}

// Grid layout: two cars per row, staggered, pole on the inside.
export const GRID_SLOTS = [
  { back: 30, lateral: -26 },
  { back: 30, lateral: 26 },
  { back: 78, lateral: -26 },
  { back: 78, lateral: 26 },
];
