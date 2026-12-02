// Cinder Coast GP — rendering: the world, the track, the cars, effects.
// Camera follows the player car (north-up). The world is drawn in world
// coordinates; the HUD lives in hud.js.

import { VIEW_W, VIEW_H, COLORS, TRACK_HALF_WIDTH, WORLD_W, WORLD_H } from './config.js';
import { track, scenery, startLine } from './track.js';

const CROWD_COLORS = ['#e74c3c', '#f1c40f', '#ecf0f1', '#3498db', '#2ecc71', '#e67e22'];

// Camera: smooth-follow the player, clamped to the world edges.
export function cameraFor(player) {
  const x = Math.max(VIEW_W / 2, Math.min(WORLD_W - VIEW_W / 2, player.x));
  const y = Math.max(VIEW_H / 2, Math.min(WORLD_H - VIEW_H / 2, player.y));
  return { x, y };
}

function drawSeaAndCliff(ctx, cam) {
  // Sea occupies the south coast strip.
  const seaTop = 1500;
  const grad = ctx.createLinearGradient(0, seaTop, 0, WORLD_H);
  grad.addColorStop(0, COLORS.sea);
  grad.addColorStop(1, COLORS.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(cam.x - VIEW_W / 2, seaTop, VIEW_W, WORLD_H - seaTop);
  // Wave lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const y = seaTop + 18 + i * 13;
    ctx.beginPath();
    for (let x = Math.floor(cam.x - VIEW_W / 2); x < cam.x + VIEW_W / 2; x += 90) {
      const yy = y + Math.sin(x * 0.02 + i * 1.7) * 3;
      if (x === Math.floor(cam.x - VIEW_W / 2)) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Sand beach.
  ctx.fillStyle = COLORS.sand;
  ctx.fillRect(cam.x - VIEW_W / 2, 1478, VIEW_W, 24);
  // Cliff face between the track and the beach.
  ctx.fillStyle = COLORS.cliff;
  ctx.fillRect(cam.x - VIEW_W / 2, 1462, VIEW_W, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (const r of scenery.rocks) {
    if (Math.abs(r.x - cam.x) > VIEW_W / 2 + 40) continue;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGrass(ctx, cam) {
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(cam.x - VIEW_W / 2, cam.y - VIEW_H / 2, VIEW_W, VIEW_H);
  // Mown patches for texture.
  ctx.fillStyle = COLORS.grassDark;
  for (let i = 0; i < 26; i++) {
    const px = ((i * 397) % WORLD_W) - 40;
    const py = ((i * 251) % WORLD_H) - 40;
    if (Math.abs(px - cam.x) > VIEW_W / 2 + 120 || Math.abs(py - cam.y) > VIEW_H / 2 + 120) continue;
    ctx.beginPath();
    ctx.ellipse(px + 65, py + 45, 75, 50, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of scenery.bushes) {
    if (Math.abs(b.x - cam.x) > VIEW_W / 2 + 20 || Math.abs(b.y - cam.y) > VIEW_H / 2 + 20) continue;
    ctx.fillStyle = '#3a7a2e';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrack(ctx) {
  const pts = track.samples;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Asphalt.
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke();
  // Edge lines.
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(240,240,240,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white curbs on the hairpin and the S-bends (samples 78..150).
  ctx.lineWidth = 8;
  for (let i = 78; i < 150; i += 2) {
    const [x, y] = pts[i];
    const [x2, y2] = pts[(i + 1) % track.count];
    const dx = x2 - x;
    const dy = y2 - y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    ctx.strokeStyle = Math.floor(i / 2) % 2 === 0 ? COLORS.curbRed : COLORS.curbWhite;
    ctx.beginPath();
    ctx.moveTo(x + nx * (TRACK_HALF_WIDTH + 2), y + ny * (TRACK_HALF_WIDTH + 2));
    ctx.lineTo(x2 + nx * (TRACK_HALF_WIDTH + 2), y2 + ny * (TRACK_HALF_WIDTH + 2));
    ctx.stroke();
  }
}

function drawStartLine(ctx, lightsLit, lightsGo) {
  const { x, y, angle } = startLine;
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  // Chequered finish line across the asphalt.
  const sq = 9.6;
  for (let row = -2; row < 2; row++) {
    for (let col = 0; col < 12; col++) {
      const across = -TRACK_HALF_WIDTH + col * sq;
      const along = row * sq;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : '#111111';
      ctx.fillRect(
        x + Math.cos(angle) * along + nx * across,
        y + Math.sin(angle) * along + ny * across,
        sq + 0.5,
        sq + 0.5,
      );
    }
  }
  // Start-light gantry just past the line, clear of the grid slots.
  const gx = x + Math.cos(angle) * 78;
  const gy = y + Math.sin(angle) * 78;
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx + nx * (TRACK_HALF_WIDTH + 6), gy + ny * (TRACK_HALF_WIDTH + 6));
  ctx.lineTo(gx + nx * (TRACK_HALF_WIDTH + 6), gy + ny * (TRACK_HALF_WIDTH + 6) - 64);
  ctx.lineTo(gx - nx * (TRACK_HALF_WIDTH + 6), gy - ny * (TRACK_HALF_WIDTH + 6) - 64);
  ctx.lineTo(gx - nx * (TRACK_HALF_WIDTH + 6), gy - ny * (TRACK_HALF_WIDTH + 6));
  ctx.stroke();
  ctx.fillStyle = '#1c1c1c';
  ctx.fillRect(gx - 26, gy - 92, 52, 30);
  // Lights are drawn from the race state (they change with the countdown).
  drawStartLights(ctx, gx, gy - 77, lightsLit, lightsGo);
}

// Exported so hud.js and shots.js share the same gantry lights.
export function drawStartLights(ctx, cx, cy, litCount, go) {
  for (let i = 0; i < 3; i++) {
    const lx = cx - 16 + i * 16;
    ctx.beginPath();
    ctx.arc(lx, cy, 6, 0, Math.PI * 2);
    if (go) {
      ctx.fillStyle = '#2eff5e';
      ctx.shadowColor = '#2eff5e';
      ctx.shadowBlur = 12;
    } else if (i < litCount) {
      ctx.fillStyle = '#ff2e2e';
      ctx.shadowColor = '#ff2e2e';
      ctx.shadowBlur = 12;
    } else {
      ctx.fillStyle = '#3a0d0d';
      ctx.shadowBlur = 0;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawStands(ctx, cam) {
  for (const s of scenery.stands) {
    if (Math.abs(s.x + s.w / 2 - cam.x) > VIEW_W / 2 + 200) continue;
    ctx.fillStyle = '#5b6068';
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = '#7d838c';
    ctx.fillRect(s.x, s.y, s.w, 10);
    for (const c of scenery.crowd) {
      if (c.x < s.x || c.x > s.x + s.w || c.y < s.y || c.y > s.y + s.h) continue;
      ctx.fillStyle = CROWD_COLORS[c.c];
      ctx.fillRect(c.x, c.y, 4, 4);
    }
  }
}

function drawTrees(ctx, cam) {
  for (const t of scenery.trees) {
    if (Math.abs(t.x - cam.x) > VIEW_W / 2 + 30 || Math.abs(t.y - cam.y) > VIEW_H / 2 + 30) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(t.x + 4, t.y + 5, t.r, t.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.shade > 0.5 ? '#2f6b26' : '#3f8a30';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4da33c';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

// One car, top-down. Silhouettes differ per body style.
export function drawCar(ctx, car) {
  const d = car.driver;
  ctx.save();
  ctx.translate(car.x, car.y);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(3, 4, 22, 12, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.angle);
  ctx.fillStyle = d.color;
  ctx.strokeStyle = d.dark;
  ctx.lineWidth = 1.5;
  if (d.body === 'openwheel') {
    // Single-seater: slim nose, cockpit, four exposed wheels.
    ctx.fillStyle = '#151515';
    for (const [wx, wy] of [[-12, -13], [12, -13], [-12, 13], [12, 13]]) {
      ctx.fillRect(wx - 4, wy - 4, 8, 8);
    }
    ctx.fillStyle = d.color;
    roundRect(ctx, -20, -6, 40, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = d.dark;
    roundRect(ctx, -2, -4, 12, 8, 3);
    ctx.fill();
    ctx.fillStyle = '#e8f6ff';
    roundRect(ctx, 2, -3, 5, 6, 2);
    ctx.fill();
  } else if (d.body === 'coupe') {
    roundRect(ctx, -21, -9, 42, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#101418';
    roundRect(ctx, -6, -7, 16, 14, 4);
    ctx.fill();
    ctx.fillStyle = d.dark;
    ctx.fillRect(-23, -10, 4, 20); // rear wing
    ctx.fillStyle = '#e8f6ff';
    roundRect(ctx, -2, -6, 8, 12, 3);
    ctx.fill();
  } else if (d.body === 'hatchback') {
    roundRect(ctx, -18, -9, 36, 18, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#101418';
    roundRect(ctx, -8, -7, 18, 14, 5);
    ctx.fill();
    ctx.fillStyle = '#e8f6ff';
    roundRect(ctx, -4, -6, 8, 12, 3);
    ctx.fill();
  } else {
    // pickup: long bonnet, cab, open bed
    roundRect(ctx, -23, -9, 46, 18, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = d.dark;
    ctx.fillRect(-23, -8, 14, 16); // bed
    ctx.fillStyle = '#101418';
    roundRect(ctx, 2, -7, 12, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#e8f6ff';
    roundRect(ctx, 5, -6, 6, 12, 2);
    ctx.fill();
  }
  // Race number on the roof / nose.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(d.number), d.body === 'openwheel' ? -12 : -12, 0);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSkidMarks(ctx, marks) {
  ctx.strokeStyle = 'rgba(20,20,20,0.55)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const m of marks) {
    ctx.globalAlpha = Math.min(0.6, m.alpha);
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawDust(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.45;
    ctx.fillStyle = '#cfc4a8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Full world frame (no HUD). `world` carries cars, marks, particles.
export function renderWorld(ctx, world, cam) {
  ctx.save();
  ctx.translate(VIEW_W / 2 - cam.x, VIEW_H / 2 - cam.y);
  drawGrass(ctx, cam);
  drawSeaAndCliff(ctx, cam);
  drawTrack(ctx);
  drawStartLine(ctx, world.lightsLit || 0, world.lightsGo || false);
  drawStands(ctx, cam);
  drawSkidMarks(ctx, world.skidMarks);
  drawDust(ctx, world.dust);
  // Cars: back markers first so the leader draws on top.
  const sorted = [...world.cars].sort((a, b) => a.progress - b.progress);
  for (const car of sorted) drawCar(ctx, car);
  drawTrees(ctx, cam);
  ctx.restore();
}
