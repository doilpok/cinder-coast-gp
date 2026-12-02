// Cinder Coast Circuit — track geometry and racing line.
// The circuit is a closed Catmull-Rom spline through hand-placed control
// points: a long straight along the coast, a tight hairpin at the east end,
// two S-bends across the north, and a sweeping left-hand return.
// World coordinates: x right, y down, 2600 x 1700.

import { mulberry32, TRACK_HALF_WIDTH, WORLD_W, WORLD_H } from './config.js';

// Control points, in driving order. Point 0 is the start/finish line.
const CONTROL_POINTS = [
  [500, 1420], // start/finish, on the coastal straight
  [950, 1420],
  [1450, 1420],
  [1980, 1420], // long straight along the sea
  [2240, 1390],
  [2360, 1220], // hairpin entry
  [2330, 1030], // hairpin apex (tight 180)
  [2160, 950], // hairpin exit
  [1960, 1010],
  [1780, 870], // S-bend, left
  [1580, 960], // S-bend, right
  [1380, 830], // S-bend, left
  [1160, 930], // S-bend, right
  [940, 800], // north sweeper
  [680, 780],
  [460, 900], // west return
  [350, 1120],
  [340, 1300],
];

const SAMPLES_PER_SEGMENT = 26;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const n = CONTROL_POINTS.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      pts.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  return pts;
}

const SAMPLES = buildSamples();
const COUNT = SAMPLES.length;

// Cumulative distance along the centreline, dist[i] = distance to sample i.
const DIST = new Float64Array(COUNT + 1);
for (let i = 1; i <= COUNT; i++) {
  const a = SAMPLES[i - 1];
  const b = SAMPLES[i % COUNT];
  DIST[i] = DIST[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
}
const TOTAL_LENGTH = DIST[COUNT];

// Heading (tangent) at every sample, for the racing line and grid slots.
const HEADING = new Float64Array(COUNT);
for (let i = 0; i < COUNT; i++) {
  const a = SAMPLES[(i - 1 + COUNT) % COUNT];
  const b = SAMPLES[(i + 1) % COUNT];
  HEADING[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
}

export const track = {
  samples: SAMPLES,
  count: COUNT,
  dist: DIST,
  totalLength: TOTAL_LENGTH,
  heading: HEADING,
  startIndex: 0,
};

// Nearest centreline sample to a world point. Full scan is cheap
// (a few hundred samples, four cars) and stays robust after spins.
export function nearestSample(x, y, hint = -1) {
  let best = hint >= 0 ? hint : 0;
  let bestD = Infinity;
  const start = hint >= 0 ? hint : 0;
  for (let k = 0; k < COUNT; k++) {
    const i = (start + k) % COUNT;
    const dx = SAMPLES[i][0] - x;
    const dy = SAMPLES[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
    // Early exit: once we have passed the neighbourhood of the hint and
    // distances are growing again for a while, the minimum is behind us.
    if (hint >= 0 && k > 40 && d > bestD * 4 && k > 120) break;
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Signed progress delta (in world px) between two sample indices.
export function progressDelta(prevIndex, nextIndex) {
  let d = DIST[nextIndex] - DIST[prevIndex];
  const half = TOTAL_LENGTH / 2;
  if (d > half) d -= TOTAL_LENGTH;
  if (d < -half) d += TOTAL_LENGTH;
  return d;
}

// Point on the centreline a given distance ahead of a sample index,
// plus the heading there. Used by the AI racing line.
export function pointAhead(index, distanceAhead) {
  let target = DIST[index] + distanceAhead;
  target = ((target % TOTAL_LENGTH) + TOTAL_LENGTH) % TOTAL_LENGTH;
  // Binary search the sample whose cumulative distance brackets target.
  let lo = 0;
  let hi = COUNT;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (DIST[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, COUNT - 1);
  const prev = DIST[i - 1] ?? 0;
  const frac = (target - prev) / Math.max(1e-6, DIST[i] - prev);
  const a = SAMPLES[(i - 1 + COUNT) % COUNT];
  const b = SAMPLES[i % COUNT];
  return {
    x: a[0] + (b[0] - a[0]) * frac,
    y: a[1] + (b[1] - a[1]) * frac,
    heading: HEADING[i % COUNT],
    index: i % COUNT,
  };
}

// Curvature ahead: heading change over a look-ahead window, in radians.
// Positive = turning left. AI brakes when this is large.
export function curvatureAhead(index, windowPx) {
  const ahead = pointAhead(index, windowPx);
  let d = ahead.heading - HEADING[index];
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// World position of a grid slot: `back` px behind the start line,
// `lateral` px across the track (positive = left of driving direction).
export function gridSlot(back, lateral) {
  const p = pointAhead(0, -back);
  const nx = -Math.sin(p.heading);
  const ny = Math.cos(p.heading);
  return {
    x: p.x + nx * lateral,
    y: p.y + ny * lateral,
    angle: p.heading,
  };
}

// ---- Scenery (deterministic, seeded) -------------------------------------
// Trees, bushes and rocks scattered off-track; grandstands along the
// start straight; the cliff edge, sand and sea hug the south coast.

function distanceToTrack(x, y) {
  return nearestSample(x, y).dist;
}

export function buildScenery() {
  const rng = mulberry32(20261203);
  const trees = [];
  const bushes = [];
  const rocks = [];
  let guard = 0;
  while (trees.length < 90 && guard++ < 4000) {
    const x = 80 + rng() * (WORLD_W - 160);
    const y = 80 + rng() * (WORLD_H - 160);
    if (y > 1490) continue; // beach / sea stay clear
    if (distanceToTrack(x, y) < TRACK_HALF_WIDTH + 55) continue;
    // Keep the grandstand strip and the pit lane clear.
    if (y > 1240 && y < 1360 && x > 420 && x < 2100) continue;
    trees.push({ x, y, r: 13 + rng() * 9, shade: rng() });
  }
  guard = 0;
  while (bushes.length < 140 && guard++ < 4000) {
    const x = 60 + rng() * (WORLD_W - 120);
    const y = 60 + rng() * (WORLD_H - 120);
    if (y > 1490) continue;
    if (distanceToTrack(x, y) < TRACK_HALF_WIDTH + 30) continue;
    bushes.push({ x, y, r: 5 + rng() * 6 });
  }
  guard = 0;
  while (rocks.length < 40 && guard++ < 2000) {
    // Rocky outcrops hug the cliff edge just south of the straight.
    const x = 300 + rng() * 1900;
    const y = 1478 + rng() * 22;
    rocks.push({ x, y, r: 6 + rng() * 10 });
  }
  // Grandstands: three blocks north of the start straight.
  const stands = [
    { x: 620, y: 1295, w: 260, h: 46 },
    { x: 1080, y: 1295, w: 260, h: 46 },
    { x: 1540, y: 1295, w: 260, h: 46 },
  ];
  // Crowd dots inside each stand, seeded so they never move.
  const crowd = [];
  for (const s of stands) {
    for (let i = 0; i < 90; i++) {
      crowd.push({
        x: s.x + 8 + rng() * (s.w - 16),
        y: s.y + 8 + rng() * (s.h - 16),
        c: Math.floor(rng() * 6),
      });
    }
  }
  return { trees, bushes, rocks, stands, crowd };
}

export const scenery = buildScenery();

// Start/finish line world position (sample 0) and gantry anchor.
export const startLine = {
  x: SAMPLES[0][0],
  y: SAMPLES[0][1],
  angle: HEADING[0],
};
