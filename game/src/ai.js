// Cinder Coast GP — AI drivers.
// Each AI follows the racing line (centreline + its own lateral offset),
// brakes for corners by reading the curvature ahead, and carries a small
// rubber band so the field stays in a fight all race. Every driver has a
// different pace and makes occasional small mistakes.

import { pointAhead, curvatureAhead, track } from './track.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

// Rubber band: a car far behind the player gets a little extra pace,
// a car far ahead gets a little less. Keeps the pack together.
function rubberBandFactor(car, playerProgress) {
  const gap = playerProgress - car.progress; // >0 means the AI trails
  return clamp(1 + gap / track.totalLength * 0.9, 0.95, 1.10);
}

// Compute one AI car's input for this frame. `now` is race time in seconds.
export function aiInput(car, player, now, dt) {
  const d = car.driver;
  const speed = Math.abs(car.speed);

  // --- occasional mistake: a wobble on the wheel for a moment -----------
  if (now > car.aiNextMistake) {
    car.aiMistakeUntil = now + 0.45 + Math.random() * 0.4;
    car.aiMistakeSteer = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.3);
    car.aiNextMistake = now + 7 + Math.random() * 14 / Math.max(0.05, d.mistakeRate + 0.05);
  }
  const mistake = now < car.aiMistakeUntil ? car.aiMistakeSteer : 0;

  // --- steering: aim at a point ahead on the racing line ------------------
  const lookAhead = 70 + speed * 0.42;
  const target = pointAhead(car.trackIndex, lookAhead);
  // Lateral offset: the driver's own line, eased toward the corner side.
  const corner = curvatureAhead(car.trackIndex, 260);
  const offset = d.lineOffset - clamp(corner * 60, -26, 26);
  const nx = -Math.sin(target.heading);
  const ny = Math.cos(target.heading);
  const tx = target.x + nx * offset;
  const ty = target.y + ny * offset;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  let steer = clamp(angleDiff(desired, car.angle) * 2.4, -1, 1);

  // If the car is well off the racing line, steer back harder.
  const centre = pointAhead(car.trackIndex, 30);
  const offLine = (car.x - centre.x) * -Math.sin(centre.heading) + (car.y - centre.y) * Math.cos(centre.heading);
  steer = clamp(steer - offLine * 0.004, -1, 1);
  steer = clamp(steer + mistake, -1, 1);

  // --- throttle / brake: read the corner ahead ----------------------------
  const cornerAhead = Math.abs(curvatureAhead(car.trackIndex, 200));
  // Corner speed: tighter corner -> slower. Tuned so the hairpin is a
  // genuine braking zone and the S-bends reward lifting early, while the
  // field still laps within a few seconds of a clean player lap.
  const cornerSpeed = 580 - cornerAhead * 600;
  const band = rubberBandFactor(car, player.progress);
  const targetSpeed = Math.min(d.topSpeed * band, Math.max(280, cornerSpeed));
  let throttle = 0;
  let brake = 0;
  if (speed < targetSpeed) throttle = 1;
  else if (speed > targetSpeed + 25) brake = 0.85;
  else if (speed > targetSpeed) throttle = 0.25;

  // Recovering from a wall scrape or a spin: ease back on gently.
  if (car.offTrack && speed < 140) throttle = 0.7;

  void dt;
  return { throttle, brake, steer, handbrake: false };
}
