// Cinder Coast GP — main loop, race state machine and effects.
// States: menu -> countdown -> racing -> finished (P pauses anywhere in
// a race, R restarts). Skid marks and dust are spawned here from the
// physics events; lap times and places are tracked here.

import { VIEW_W, VIEW_H, TOTAL_LAPS, COLORS } from './config.js';
import { DRIVERS, makeCar, GRID_SLOTS } from './cars.js';
import { track, gridSlot, pointAhead } from './track.js';
import { stepCar } from './physics.js';
import { aiInput } from './ai.js';
import { renderWorld, cameraFor } from './render.js';
import { drawHud, drawMenu } from './hud.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const audio = new GameAudio();

// ---- world ---------------------------------------------------------------
function freshWorld() {
  return {
    state: 'menu', // menu | countdown | racing | paused | finished
    cars: DRIVERS.map((d, i) => makeCar(d, i)),
    raceTimeMs: 0,
    raceTime: 0, // seconds, for AI mistake timers
    countdownT: 0,
    countdownStage: 0,
    countdownText: '3',
    lightsLit: 0,
    lightsGo: false,
    skidMarks: [],
    dust: [],
    lastLapFlashUntil: 0,
    startButton: null,
    menuHover: false,
    shotMode: false,
    finishedAtMs: 0,
    cam: { x: 1300, y: 850 },
  };
}

let world = freshWorld();
let prevState = null; // for pause/resume

// ---- race setup ------------------------------------------------------------
function placeOnGrid() {
  world.cars.forEach((car, i) => {
    const slot = gridSlot(GRID_SLOTS[i].back, GRID_SLOTS[i].lateral);
    car.x = slot.x;
    car.y = slot.y;
    car.angle = slot.angle;
    car.vx = 0;
    car.vy = 0;
    car.speed = 0;
    car.lateral = 0;
    car.trackIndex = 0;
    car._prevIndex = 0;
    car.progress = -GRID_SLOTS[i].back;
    car.lap = 1;
    car.lapStartTime = 0;
    car.lastLapMs = null;
    car.bestLapMs = null;
    car.lapTimes = [];
    car.finished = false;
    car.finishMs = null;
    car.drifting = false;
    car.offTrack = false;
    car.aiNextMistake = 6 + Math.random() * 10;
  });
}

function startCountdown() {
  placeOnGrid();
  world.skidMarks = [];
  world.dust = [];
  world.raceTimeMs = 0;
  world.raceTime = 0;
  world.state = 'countdown';
  world.countdownT = 0;
  world.countdownStage = 0;
  world.countdownText = '3';
  world.lightsLit = 0;
  world.lightsGo = false;
  world.finishedAtMs = 0;
  audio.ensure();
}

function restartRace() {
  if (world.state === 'menu') return;
  startCountdown();
}

// ---- input -----------------------------------------------------------------
const input = new Input(canvas, {
  onStart: () => {
    audio.ensure();
    if (world.state === 'menu') startCountdown();
    else if (world.state === 'finished') startCountdown();
  },
  onPause: () => {
    if (world.state === 'racing' || world.state === 'countdown') {
      prevState = world.state;
      world.state = 'paused';
    } else if (world.state === 'paused') {
      world.state = prevState || 'racing';
    }
  },
  onRestart: () => restartRace(),
  onMute: () => audio.toggleMute(),
});

// ---- lap / finish bookkeeping ----------------------------------------------
function updateLap(car, nowMs) {
  const lap = Math.floor(car.progress / track.totalLength) + 1;
  if (lap > car.lap) {
    const lapMs = nowMs - car.lapStartTime;
    car.lapTimes.push(lapMs);
    car.lastLapMs = lapMs;
    if (car.bestLapMs == null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    car.lap = lap;
    car.lapStartTime = nowMs;
    if (car.driver.isPlayer) {
      world.lastLapFlashUntil = performance.now() + 2500;
    }
  }
  if (!car.finished && car.progress >= track.totalLength * TOTAL_LAPS) {
    car.finished = true;
    car.finishMs = nowMs;
  }
}

// ---- effects -----------------------------------------------------------------
function spawnEffects(car, events, dt) {
  // Skid marks from the rear wheels while sliding.
  if (events.drifting) {
    const bx = car.x - Math.cos(car.angle) * 14;
    const by = car.y - Math.sin(car.angle) * 14;
    const px = -Math.sin(car.angle);
    const py = Math.cos(car.angle);
    const prevX = bx - car.vx * dt;
    const prevY = by - car.vy * dt;
    for (const s of [-9, 9]) {
      world.skidMarks.push({
        x1: prevX + px * s,
        y1: prevY + py * s,
        x2: bx + px * s,
        y2: by + py * s,
        alpha: 0.6,
      });
    }
    if (world.skidMarks.length > 900) world.skidMarks.splice(0, world.skidMarks.length - 900);
    if (Math.random() < 0.6) spawnDust(bx, by, 2);
  }
  // Dust when bouncing off a wall or running wide on grass.
  if (events.hitWall) spawnDust(car.x, car.y, 8);
  if (events.offTrack && Math.abs(car.speed) > 120 && Math.random() < 0.5) {
    spawnDust(car.x, car.y, 1);
  }
}

function spawnDust(x, y, n) {
  for (let i = 0; i < n; i++) {
    world.dust.push({
      x: x + (Math.random() - 0.5) * 24,
      y: y + (Math.random() - 0.5) * 24,
      vx: (Math.random() - 0.5) * 40,
      vy: (Math.random() - 0.5) * 40,
      size: 4 + Math.random() * 8,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
    });
  }
  if (world.dust.length > 240) world.dust.splice(0, world.dust.length - 240);
}

function updateDust(dt) {
  for (let i = world.dust.length - 1; i >= 0; i--) {
    const p = world.dust[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) world.dust.splice(i, 1);
  }
  for (const m of world.skidMarks) m.alpha = Math.max(0.12, m.alpha - dt * 0.004);
}

// ---- per-frame update ---------------------------------------------------------
function update(dt) {
  if (world.state === 'countdown') {
    world.countdownT += dt;
    const stage = Math.floor(world.countdownT / 0.75);
    if (stage !== world.countdownStage) {
      world.countdownStage = stage;
      if (stage < 3) {
        world.countdownText = String(3 - stage);
        world.lightsLit = stage + 1;
        audio.beep(false);
      } else {
        world.countdownText = 'GO!';
        world.lightsLit = 0;
        world.lightsGo = true;
        audio.beep(true);
        world.state = 'racing';
        world.cars.forEach((c) => (c.lapStartTime = 0));
      }
    }
    return;
  }
  if (world.state !== 'racing') return;

  world.raceTime += dt;
  world.raceTimeMs = world.raceTime * 1000;

  const player = world.cars[0];
  const playerInput = input.driveInput();
  const events = stepCar(player, playerInput, dt);
  spawnEffects(player, events, dt);
  updateLap(player, world.raceTimeMs);

  for (let i = 1; i < world.cars.length; i++) {
    const car = world.cars[i];
    const ai = aiInput(car, player, world.raceTime, dt);
    const ev = stepCar(car, ai, dt);
    spawnEffects(car, ev, dt);
    updateLap(car, world.raceTimeMs);
  }

  updateDust(dt);
  audio.update(player.speed, player.drifting, true);

  // The player crossing the line ends the race once every car is placed.
  if (player.finished && world.state === 'racing') {
    world.state = 'finished';
    world.finishedAtMs = world.raceTimeMs;
  }
}

// ---- render -------------------------------------------------------------------
function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Camera: snap in shot mode, smooth-follow while racing.
  const target = cameraFor(world.cars[0]);
  if (world.shotMode) {
    world.cam = target;
  } else {
    const k = 1 - Math.exp(-6 * 0.016);
    world.cam.x += (target.x - world.cam.x) * k;
    world.cam.y += (target.y - world.cam.y) * k;
  }
  renderWorld(ctx, world, world.cam);
  if (world.state === 'menu') drawMenu(ctx, world);
  else drawHud(ctx, world);
}

// ---- menu mouse ---------------------------------------------------------------
function updateMenuHover() {
  if (world.state !== 'menu' || !world.startButton) return;
  const b = world.startButton;
  const m = input.mouse;
  world.menuHover = m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
  if (input.consumeClick() && world.menuHover) {
    audio.ensure();
    startCountdown();
  }
}

// ---- main loop ------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
  last = now;
  if (!world.shotMode) {
    updateMenuHover();
    update(dt);
  }
  render();
  requestAnimationFrame(frame);
}

// ---- screenshot poses -----------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  placeOnGrid();
  world.shotMode = applyShot(world, shotName);
  // Centre the camera on the staged action for the shot.
  const target = cameraFor(world.cars[0]);
  world.cam = target;
  window.__cinderShotReady = true;
}

// Test / automation handle: read-only inspection of live race state.
window.__cinder = {
  world,
  startCountdown,
  restartRace,
  input,
  state: () => world.state,
  playerLap: () => world.cars[0].lap,
  playerProgress: () => world.cars[0].progress,
  places: () =>
    [...world.cars]
      .sort((a, b) => b.progress - a.progress)
      .map((c) => `#${c.driver.number} ${c.driver.name}`),
  // Steering hint for automated driving: signed angle to a point ahead.
  steerHint: () => {
    const p = world.cars[0];
    const target = pointAhead(p.trackIndex, 70 + Math.abs(p.speed) * 0.42);
    const desired = Math.atan2(target.y - p.y, target.x - p.x);
    let d = desired - p.angle;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return d;
  },
};

requestAnimationFrame(frame);
