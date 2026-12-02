// Cinder Coast GP — deterministic screenshot poses.
// `?shot=<pose>&seed=1` freezes the game in a staged, repeatable frame so
// screenshots are real renders of the game's own code: fixed seed, fixed
// car positions, fixed moment. Poses: start, action, drift, finish.

import { pointAhead, gridSlot, track } from './track.js';
import { GRID_SLOTS } from './cars.js';
import { mulberry32 } from './config.js';

// Put a car at a centreline distance (px from the start line), with a
// lateral offset and an optional heading offset (for slides).
function placeAt(car, distance, lateral, headingOffset = 0) {
  const p = pointAhead(0, distance);
  const nx = -Math.sin(p.heading);
  const ny = Math.cos(p.heading);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.heading + headingOffset;
  car.trackIndex = p.index;
  car._prevIndex = p.index;
  car.progress = distance;
  car.vx = Math.cos(car.angle) * car.speed;
  car.vy = Math.sin(car.angle) * car.speed;
}

// Centreline distance of the sample nearest a world point.
function distanceAtNearestPoint(x, y) {
  let best = 0;
  let bestD = Infinity;
  track.samples.forEach(([sx, sy], i) => {
    const d = (sx - x) * (sx - x) + (sy - y) * (sy - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return track.dist[best];
}

function lapMs(minutes, seconds, millis) {
  return minutes * 60000 + seconds * 1000 + millis;
}

// Seed a curved trail of skid marks behind a car, as if it just slid.
function seedSkidTrail(world, car, count, spread) {
  const rng = mulberry32(7);
  let x = car.x;
  let y = car.y;
  let a = car.angle + 0.5;
  for (let i = 0; i < count; i++) {
    const step = 14 + rng() * 8;
    const nx = x - Math.cos(a) * step;
    const ny = y - Math.sin(a) * step;
    a += (rng() - 0.5) * 0.16;
    const px = -Math.sin(a);
    const py = Math.cos(a);
    world.skidMarks.push({
      x1: x + px * spread,
      y1: y + py * spread,
      x2: nx + px * spread,
      y2: ny + py * spread,
      alpha: 0.55,
    });
    world.skidMarks.push({
      x1: x - px * spread,
      y1: y - py * spread,
      x2: nx - px * spread,
      y2: ny - py * spread,
      alpha: 0.55,
    });
    x = nx;
    y = ny;
  }
}

function seedDust(world, car, count) {
  const rng = mulberry32(11);
  for (let i = 0; i < count; i++) {
    world.dust.push({
      x: car.x + (rng() - 0.5) * 90,
      y: car.y + (rng() - 0.5) * 90,
      vx: (rng() - 0.5) * 20,
      vy: (rng() - 0.5) * 20,
      size: 5 + rng() * 9,
      life: 0.6 + rng() * 0.5,
      maxLife: 1.1,
    });
  }
}

// Apply a pose to a freshly reset world. Returns true when a pose matched.
export function applyShot(world, name) {
  const L = track.totalLength;
  const cars = world.cars;
  const player = cars[0];

  if (name === 'start') {
    // On the grid, two red lights lit, countdown at "2".
    world.state = 'countdown';
    world.countdownText = '2';
    world.lightsLit = 2;
    world.lightsGo = false;
    cars.forEach((car, i) => {
      const slot = gridSlot(GRID_SLOTS[i].back, GRID_SLOTS[i].lateral);
      car.x = slot.x;
      car.y = slot.y;
      car.angle = slot.angle;
      car.trackIndex = 0;
      car._prevIndex = 0;
      car.progress = -GRID_SLOTS[i].back;
      car.speed = 0;
      car.vx = 0;
      car.vy = 0;
    });
    return true;
  }

  if (name === 'action') {
    // Lap 2, just past the line and flat out down the coastal straight:
    // the chequered finish line, the sea, the grandstands and the whole
    // pack stay in frame, with the full HUD on top.
    world.state = 'racing';
    world.raceTimeMs = lapMs(1, 24, 310);
    world.lightsLit = 0;
    world.lightsGo = true;
    const base = L + 300; // lap 2, accelerating out of the final corner
    player.lap = 2;
    player.lapStartTime = lapMs(1, 24, 310);
    player.lastLapMs = lapMs(0, 41, 820);
    player.bestLapMs = lapMs(0, 41, 820);
    player.speed = 430;
    placeAt(player, base, -10);
    player.speed = 430;
    placeAt(cars[1], base + 70, 16);
    cars[1].speed = 422;
    placeAt(cars[2], base - 60, -20);
    cars[2].speed = 436;
    placeAt(cars[3], base - 170, 12);
    cars[3].speed = 415;
    cars.forEach((car) => {
      car.vx = Math.cos(car.angle) * car.speed;
      car.vy = Math.sin(car.angle) * car.speed;
    });
    return true;
  }

  if (name === 'drift') {
    // Hairpin, lap 2: the player slides wide with the tail out, tyre
    // marks curling behind and dust in the air. The hairpin apex is the
    // centreline sample nearest the hairpin control point, so the pose
    // tracks the real geometry instead of a guessed fraction.
    world.state = 'racing';
    world.raceTimeMs = lapMs(0, 58, 940);
    world.lightsLit = 0;
    world.lightsGo = true;
    const hairpin = distanceAtNearestPoint(2330, 1030);
    player.lap = 2;
    player.lastLapMs = lapMs(0, 42, 105);
    player.bestLapMs = lapMs(0, 42, 105);
    player.speed = 300;
    player.drifting = true;
    player.lateral = 190;
    placeAt(player, hairpin, 20, 0.5);
    player.vx = Math.cos(player.angle) * 300 - Math.sin(player.angle) * 190;
    player.vy = Math.sin(player.angle) * 300 + Math.cos(player.angle) * 190;
    placeAt(cars[1], hairpin - 130, -16);
    cars[1].speed = 260;
    placeAt(cars[2], hairpin + 100, 12);
    cars[2].speed = 240;
    placeAt(cars[3], hairpin - 280, -10);
    cars[3].speed = 285;
    cars.forEach((car, i) => {
      if (i === 0) return;
      car.vx = Math.cos(car.angle) * car.speed;
      car.vy = Math.sin(car.angle) * car.speed;
    });
    seedSkidTrail(world, player, 16, 9);
    seedDust(world, player, 14);
    return true;
  }

  if (name === 'finish') {
    // Chequered flag: results screen, player wins by a nose.
    world.state = 'finished';
    world.raceTimeMs = lapMs(2, 6, 480);
    world.lightsLit = 0;
    world.lightsGo = true;
    const results = [
      { car: cars[0], best: lapMs(0, 41, 620), total: lapMs(2, 6, 480) },
      { car: cars[1], best: lapMs(0, 42, 130), total: lapMs(2, 7, 210) },
      { car: cars[2], best: lapMs(0, 42, 540), total: lapMs(2, 8, 905) },
      { car: cars[3], best: lapMs(0, 43, 260), total: lapMs(2, 10, 340) },
    ];
    results.forEach(({ car, best, total }, i) => {
      car.finished = true;
      car.bestLapMs = best;
      car.finishMs = total;
      car.lap = 3;
      car.lapTimes = [best - 400, best + 900, best - 500];
      car.speed = i === 0 ? 210 : 0;
      placeAt(car, L * 3 + 40 - i * 55, i % 2 === 0 ? -14 : 14);
      car.vx = Math.cos(car.angle) * car.speed;
      car.vy = Math.sin(car.angle) * car.speed;
    });
    return true;
  }

  return false;
}
