// Cinder Coast GP — arcade car physics and collisions.
// Model: forward speed along the heading plus a sideways slip velocity.
// Throttle and brakes act on the forward speed; steering rotates the
// heading; lateral grip bleeds the slip away — slowly while handbraking
// or steering hard at speed, which is what makes the car drift.
// Off-track (grass / gravel) caps the speed; the wall bounces the car
// back onto the asphalt and costs speed.

import { PHYS, TRACK_HALF_WIDTH, WALL_MARGIN } from './config.js';
import { nearestSample, progressDelta, track } from './track.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// One physics step for a car. `input` = { throttle 0..1, brake 0..1,
// steer -1..1, handbrake bool }. Returns an event bag for effects:
// { hitWall, offTrack, drifting, slip }.
export function stepCar(car, input, dt) {
  const d = car.driver;
  const topSpeed = d.topSpeed;
  const fwdX = Math.cos(car.angle);
  const fwdY = Math.sin(car.angle);
  const rightX = -Math.sin(car.angle);
  const rightY = Math.cos(car.angle);

  // Decompose velocity into forward / lateral components.
  let vForward = car.vx * fwdX + car.vy * fwdY;
  let vLat = car.vx * rightX + car.vy * rightY;

  // --- steering -----------------------------------------------------------
  // Authority fades with speed so the car stays controllable flat out.
  const speedAbs = Math.abs(vForward);
  const steerAuthority = 1 / (1 + speedAbs / PHYS.steerSpeedFalloff);
  const steerRate = PHYS.steerRate * steerAuthority * d.grip;
  car.angle += input.steer * steerRate * dt * (vForward >= 0 ? 1 : -1);

  // Recompute axes after the heading changed.
  const nFwdX = Math.cos(car.angle);
  const nFwdY = Math.sin(car.angle);
  const nRightX = -Math.sin(car.angle);
  const nRightY = Math.cos(car.angle);

  // --- longitudinal forces ------------------------------------------------
  if (input.throttle > 0) {
    vForward += PHYS.accel * (d.accel / 300) * input.throttle * dt;
  }
  if (input.brake > 0) {
    if (vForward > 5) vForward -= PHYS.brake * input.brake * dt;
    else vForward -= PHYS.reverseAccel * input.brake * dt; // reverse
  }
  // Drag + rolling resistance.
  vForward -= vForward * PHYS.drag * dt;
  vForward -= Math.sign(vForward) * PHYS.rollingDrag * dt;
  if (Math.abs(vForward) < 2 && input.throttle <= 0 && input.brake <= 0) vForward = 0;

  // --- lateral grip / drift ----------------------------------------------
  const hardSteer = Math.abs(input.steer) > 0.75 && speedAbs > 260;
  const sliding = input.handbrake || hardSteer;
  const gripRate = sliding ? PHYS.gripDrift : PHYS.gripNormal * d.grip;
  vLat *= Math.exp(-gripRate * dt);
  // Handbrake also scrubs forward speed.
  if (input.handbrake) vForward *= Math.exp(-0.9 * dt);

  car.drifting = sliding && Math.abs(vLat) > PHYS.driftSlipThreshold && speedAbs > 180;

  // --- integrate ----------------------------------------------------------
  car.vx = nFwdX * vForward + nRightX * vLat;
  car.vy = nFwdY * vForward + nRightY * vLat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // --- track surface, walls, lap progress ---------------------------------
  const near = nearestSample(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  const centreDist = near.dist;
  car.offTrack = centreDist > TRACK_HALF_WIDTH;

  // Off-track speed cap: grass and gravel scrub speed hard.
  if (car.offTrack) {
    const cap = PHYS.offTrackTopSpeed;
    const sp = Math.hypot(car.vx, car.vy);
    if (sp > cap) {
      const k = cap / sp;
      car.vx *= k;
      car.vy *= k;
      vForward *= k;
      vLat *= k;
    }
  }

  // Wall: past the run-off, push the car back and take speed away.
  let hitWall = false;
  const wallDist = TRACK_HALF_WIDTH + WALL_MARGIN;
  if (centreDist > wallDist) {
    hitWall = true;
    const s = track.samples[near.index];
    const nx = (car.x - s[0]) / centreDist;
    const ny = (car.y - s[1]) / centreDist;
    car.x = s[0] + nx * wallDist;
    car.y = s[1] + ny * wallDist;
    // Kill the outward velocity component, keep the rest, lose speed.
    const outward = car.vx * nx + car.vy * ny;
    if (outward > 0) {
      car.vx -= nx * outward * (1 + PHYS.wallBounce * 0.4);
      car.vy -= ny * outward * (1 + PHYS.wallBounce * 0.4);
    }
    car.vx *= 0.82;
    car.vy *= 0.82;
  }

  // Lap progress: signed centreline distance since last frame.
  const delta = progressDelta(car._prevIndex ?? near.index, near.index);
  car._prevIndex = near.index;
  car.progress += delta;
  car.speed = vForward;
  car.lateral = vLat;

  return { hitWall, offTrack: car.offTrack, drifting: car.drifting, slip: Math.abs(vLat) };
}
