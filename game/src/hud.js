// Cinder Coast GP — HUD, minimap, menus and the results screen.
// Everything is drawn on the same canvas so screenshots always show the
// full interface: lap, position, speed, times and the track minimap.

import { VIEW_W, VIEW_H, COLORS, TOTAL_LAPS, SPEED_SCALE } from './config.js';
import { track } from './track.js';

function fmtTime(ms) {
  if (ms == null || !isFinite(ms)) return '--:--.---';
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const millis = Math.floor(total % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function positionOf(player, cars) {
  const ordered = [...cars].sort((a, b) => b.progress - a.progress);
  return ordered.indexOf(player) + 1;
}

export function drawHud(ctx, world) {
  const player = world.cars[0];
  const pos = positionOf(player, world.cars);
  const speedKmh = Math.round(Math.abs(player.speed) * SPEED_SCALE);

  // Top-left race panel.
  panel(ctx, 14, 14, 250, 132);
  ctx.fillStyle = COLORS.hudText;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 28, 46);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = pos === 1 ? '#ffd21a' : COLORS.hudText;
  ctx.fillText(`POS ${pos}/4`, 150, 46);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`${speedKmh}`, 28, 96);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#9fb4c0';
  ctx.fillText('km/h', 108, 96);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(`TIME ${fmtTime(world.raceTimeMs)}`, 28, 122);
  ctx.fillStyle = '#9fb4c0';
  ctx.fillText(`BEST ${fmtTime(player.bestLapMs)}`, 150, 122);

  // Last-lap flash under the panel.
  if (world.lastLapFlashUntil > performance.now()) {
    ctx.fillStyle = '#ffd21a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`LAST LAP ${fmtTime(player.lastLapMs)}`, 28, 168);
  }

  // Countdown / messages, centred.
  if (world.state === 'countdown') {
    ctx.fillStyle = 'rgba(8,18,28,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 92px sans-serif';
    ctx.fillText(world.countdownText, VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.font = '22px sans-serif';
    ctx.fillStyle = '#c8d8de';
    ctx.fillText('Get ready — lights out on green', VIEW_W / 2, VIEW_H / 2 + 40);
  } else if (world.state === 'paused') {
    ctx.fillStyle = 'rgba(8,18,28,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#c8d8de';
    ctx.fillText('P resume · R restart · M mute', VIEW_W / 2, VIEW_H / 2 + 42);
  } else if (world.state === 'finished') {
    drawResults(ctx, world);
  }

  drawMinimap(ctx, world);
  drawControlsHint(ctx, world);
}

function drawMinimap(ctx, world) {
  const w = 230;
  const h = 150;
  const x = VIEW_W - w - 14;
  const y = VIEW_H - h - 14;
  panel(ctx, x, y, w, h);
  const pad = 16;
  const sx = (w - pad * 2) / 2600;
  const sy = (h - pad * 2) / 1700;
  const s = Math.min(sx, sy);
  const ox = x + (w - 2600 * s) / 2;
  const oy = y + (h - 1700 * s) / 2;
  // Track outline.
  ctx.beginPath();
  track.samples.forEach(([px, py], i) => {
    const mx = ox + px * s;
    const my = oy + py * s;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.strokeStyle = '#dfe6e9';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#3a3d42';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Cars as dots.
  for (const car of world.cars) {
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car.driver.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b141a';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawControlsHint(ctx, world) {
  if (world.state !== 'racing' && world.state !== 'countdown') return;
  ctx.textAlign = 'left';
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('Arrows / WASD drive · Space handbrake · P pause · R restart · M mute', 16, VIEW_H - 14);
}

export function drawMenu(ctx, world) {
  ctx.fillStyle = 'rgba(6,14,22,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudAccent;
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('CINDER COAST GP', VIEW_W / 2, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px sans-serif';
  ctx.fillText('A cliffside sprint: 3 laps, 4 cars, one hairpin that bites.', VIEW_W / 2, 216);
  // The field.
  ctx.font = '20px sans-serif';
  const rows = [
    ['#7 Kestrel — you', 'open-wheel single-seater, cyan'],
    ['#3 Bramble', 'orange coupe, late braker'],
    ['#12 Mako', 'blue hatchback, tidy through the S-bends'],
    ['#21 Juno', 'yellow pickup, brave but loose'],
  ];
  rows.forEach(([name, desc], i) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, VIEW_W / 2 - 190, 300 + i * 34);
    ctx.fillStyle = '#9fb4c0';
    ctx.textAlign = 'left';
    ctx.fillText(desc, VIEW_W / 2 - 40, 300 + i * 34);
    ctx.textAlign = 'center';
  });
  // Start button (also clickable with the mouse).
  const bw = 260;
  const bh = 62;
  const bx = VIEW_W / 2 - bw / 2;
  const by = 470;
  ctx.fillStyle = world.menuHover ? '#23e2f5' : COLORS.hudAccent;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#06222a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('START RACE', VIEW_W / 2, by + 40);
  ctx.fillStyle = '#c8d8de';
  ctx.font = '17px sans-serif';
  ctx.fillText('Enter or click to start · Arrows / WASD to drive · Space handbrake', VIEW_W / 2, 580);
  ctx.fillText('3 laps · first across the line wins · watch the hairpin', VIEW_W / 2, 608);
  world.startButton = { x: bx, y: by, w: bw, h: bh };
}

function drawResults(ctx, world) {
  const ordered = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishMs ?? Infinity) - (b.finishMs ?? Infinity);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ctx.fillStyle = 'rgba(6,14,22,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd21a';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('FINISH', VIEW_W / 2, 150);
  const playerPlace = ordered.indexOf(world.cars[0]) + 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px sans-serif';
  ctx.fillText(
    playerPlace === 1 ? 'You win the Cinder Coast GP!' : `You finish P${playerPlace} — the coast keeps its secrets.`,
    VIEW_W / 2,
    196,
  );
  // Results table.
  const tx = VIEW_W / 2 - 330;
  const ty = 250;
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#9fb4c0';
  ctx.fillText('POS', tx, ty);
  ctx.fillText('DRIVER', tx + 80, ty);
  ctx.fillText('BEST LAP', tx + 330, ty);
  ctx.fillText('TOTAL', tx + 500, ty);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(tx, ty + 12);
  ctx.lineTo(tx + 660, ty + 12);
  ctx.stroke();
  ordered.forEach((car, i) => {
    const y = ty + 44 + i * 38;
    ctx.fillStyle = car.driver.color;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`P${i + 1}`, tx, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`#${car.driver.number} ${car.driver.name}${car.driver.isPlayer ? ' (you)' : ''}`, tx + 80, y);
    ctx.fillStyle = '#c8d8de';
    ctx.fillText(fmtTime(car.bestLapMs), tx + 330, y);
    ctx.fillText(fmtTime(car.finishMs ?? car.lapTimes.reduce((a, b) => a + b, 0)), tx + 500, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c8d8de';
  ctx.font = '19px sans-serif';
  ctx.fillText('R restart · Enter race again', VIEW_W / 2, ty + 44 + 4 * 38 + 34);
  ctx.fillText('Your lap times are above — the hairpin decides the race.', VIEW_W / 2, ty + 44 + 4 * 38 + 64);
}
