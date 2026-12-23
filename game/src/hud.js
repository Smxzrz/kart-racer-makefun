// Heads-up display and screens: lap counter, position tower, minimap, item slot,
// speedometer, countdown and banners, plus the title and results/podium screens.
// Chunky italic type on deep-indigo pills so everything reads at thumbnail size.
import { VIEW_W, VIEW_H, TOTAL_LAPS, MAX_SPEED, BOOST_SPEED, clamp, formatRaceTime, ordinal } from './config.js';
import { computeStandings, kartLap } from './race.js';
import { drawItemIcon, ITEMS } from './items.js';
import { drawKart, drawStar, drawItemCrate } from './render-karts.js';

export function pill(ctx, x, y, w, h, r = 16) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Professional HUD panel: deep gradient, glass highlight, accent hairline. */
export function hudPanel(ctx, x, y, w, h, accent = 'rgba(255,209,102,0.65)') {
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(43,35,80,0.88)');
  grad.addColorStop(0.5, 'rgba(29,27,54,0.84)');
  grad.addColorStop(1, 'rgba(20,16,48,0.90)');
  ctx.fillStyle = grad;
  pill(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,226,0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 2.5);
  ctx.lineTo(x + w - 18, y + 2.5);
  ctx.stroke();
}

export function chunkyText(ctx, text, x, y, size, color = '#fff3e2', align = 'center') {
  ctx.font = `900 italic ${size}px Arial, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(29,27,54,0.85)';
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawButton(ctx, btn, pointer, primary = false) {
  const hover = pointer.x >= btn.x && pointer.x <= btn.x + btn.w
    && pointer.y >= btn.y && pointer.y <= btn.y + btn.h;
  ctx.save();
  ctx.shadowColor = 'rgba(20,16,48,0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  const grad = ctx.createLinearGradient(0, btn.y, 0, btn.y + btn.h);
  if (primary) {
    grad.addColorStop(0, hover ? '#ff7a5c' : '#ff5a4e');
    grad.addColorStop(1, hover ? '#e8442e' : '#c93327');
  } else {
    grad.addColorStop(0, hover ? '#3a3570' : '#2b2350');
    grad.addColorStop(1, hover ? '#2b2350' : '#1d1b36');
  }
  ctx.fillStyle = grad;
  pill(ctx, btn.x, btn.y, btn.w, btn.h, btn.h / 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = primary ? '#ffd166' : 'rgba(255,243,226,0.5)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  chunkyText(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, btn.fontSize || 24, '#fff3e2');
  ctx.restore();
  return btn;
}

/** In-race HUD. Returns clickable regions (the item slot). */
export function drawHud(ctx, state, pointer) {
  const buttons = [];
  drawLapAndTime(ctx, state);
  drawPosition(ctx, state);
  drawStandingsTower(ctx, state);
  drawMinimap(ctx, state);
  drawSpeedometer(ctx, state);
  buttons.push(drawItemSlot(ctx, state, pointer));
  drawDriftMeter(ctx, state);
  drawBanner(ctx, state);
  drawFloaters(ctx, state);
  if (state.mode === 'countdown') drawCountdown(ctx, state);
  if (state.mode === 'finished') drawFinishBanner(ctx, state);
  return buttons;
}

function drawLapAndTime(ctx, state) {
  hudPanel(ctx, 22, 20, 282, 76, 'rgba(255,209,102,0.7)');
  chunkyText(ctx, `LAP ${state.lap}/${TOTAL_LAPS}`, 44, 50, 40, '#ffd166', 'left');
  ctx.font = '700 19px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,243,226,0.92)';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const best = state.bestLap ? `  ·  BEST ${formatRaceTime(state.bestLap)}` : '';
  ctx.fillText(`⏱ ${formatRaceTime(state.raceTime)}${best}`, 46, 80);
}

function drawPosition(ctx, state) {
  const flash = state.positionFlash > 0 ? 1 + state.positionFlash * 0.14 : 1;
  hudPanel(ctx, VIEW_W - 252, 20, 230, 92, 'rgba(255,90,78,0.85)');
  ctx.font = '800 12px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,209,102,0.9)';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('P O S I T I O N', VIEW_W - 137, 34);
  ctx.save();
  ctx.translate(VIEW_W - 137, 66);
  ctx.scale(flash, flash);
  chunkyText(ctx, `${ordinal(state.position)}`, 0, 0, 54, state.position === 1 ? '#ffd166' : '#fff3e2');
  ctx.restore();
  ctx.font = '800 17px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,243,226,0.9)';
  ctx.textAlign = 'center';
  const standings = computeStandings(state);
  const ahead = standings[state.position - 2];
  const label = state.position === 1
    ? '★ LEADING THE PACK ★'
    : `of 8 · chasing ${ahead ? ahead.name : ''}`;
  ctx.fillText(label, VIEW_W - 137, 94);
}

function drawStandingsTower(ctx, state) {
  const standings = computeStandings(state);
  const x = 22;
  const y = 112;
  const rowH = 27;
  hudPanel(ctx, x, y, 158, rowH * 8 + 14, 'rgba(126,240,212,0.4)');
  standings.forEach((kart, i) => {
    const ry = y + 8 + i * rowH;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,90,78,0.85)';
      pill(ctx, x + 5, ry, 148, rowH - 3, 8); ctx.fill();
    }
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(x + 24, ry + rowH / 2 - 1, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,243,226,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.font = `900 italic 16px Arial, sans-serif`;
    ctx.fillStyle = '#fff3e2';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${i + 1}  ${kart.name}`, x + 40, ry + rowH / 2);
    ctx.font = '700 12px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,243,226,0.75)';
    ctx.textAlign = 'right';
    ctx.fillText(kart.finished ? 'FIN' : `L${kartLap(state, kart)}`, x + 148, ry + rowH / 2);
  });
}

function drawMinimap(ctx, state) {
  const box = { x: 22, y: VIEW_H - 196, w: 196, h: 174 };
  hudPanel(ctx, box.x, box.y, box.w, box.h, 'rgba(126,240,212,0.55)');
  ctx.font = '900 italic 15px Arial, sans-serif';
  ctx.fillStyle = '#7ef0d4';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET HARBOR', box.x + 14, box.y + 20);

  const pts = state.track.minimapPoints;
  const mapX = box.x + 18;
  const mapY = box.y + 38;
  const mapW = box.w - 36;
  const mapH = box.h - 56;
  const toScreen = (p) => ({ x: mapX + p.x * mapW, y: mapY + p.y * mapH });
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const s = toScreen(p);
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(0,180,162,0.20)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,243,226,0.30)';
  ctx.lineWidth = 13;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const s = toScreen(p);
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#fff3e2';
  ctx.lineWidth = 5;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const s = toScreen(p);
    if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath(); ctx.stroke();
  // Start tick.
  const start = toScreen(pts[0]);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(start.x - 7, start.y - 3, 14, 6);
  // Kart dots, player ringed and on top.
  const sorted = [...state.karts].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const kart of sorted) {
    const segIndex = ((Math.floor(kart.progress / 200) % state.track.segments.length)
      + state.track.segments.length) % state.track.segments.length;
    const nearest = pts.reduce((best, p) => (
      Math.abs(p.index - segIndex) < Math.abs(best.index - segIndex) ? p : best
    ), pts[0]);
    const s = toScreen(nearest);
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(s.x, s.y, kart.isPlayer ? 7 : 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1d1b36'; ctx.lineWidth = 1.6; ctx.stroke();
    if (kart.isPlayer) {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(s.x, s.y, 10.5, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

function drawSpeedometer(ctx, state) {
  const cx = VIEW_W - 118;
  const cy = VIEW_H - 104;
  const r = 78;
  ctx.fillStyle = 'rgba(29,27,54,0.72)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  const pct = clamp(Math.abs(state.player.speed) / BOOST_SPEED, 0, 1);
  const startA = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  ctx.strokeStyle = 'rgba(255,243,226,0.22)';
  ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r - 12, startA, startA + sweep); ctx.stroke();
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, '#00b4a2');
  grad.addColorStop(0.6, '#ffd166');
  grad.addColorStop(1, '#ff5a4e');
  ctx.strokeStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, r - 12, startA, startA + sweep * pct); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,226,0.55)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i <= 8; i++) {
    const a = startA + sweep * i / 8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 26), cy + Math.sin(a) * (r - 26));
    ctx.lineTo(cx + Math.cos(a) * (r - 19), cy + Math.sin(a) * (r - 19));
    ctx.stroke();
  }
  const kmh = Math.round(Math.abs(state.player.speed) / BOOST_SPEED * 172);
  chunkyText(ctx, String(kmh), cx, cy - 8, 46, state.player.boostTimer > 0 ? '#ffd166' : '#fff3e2');
  ctx.font = '800 15px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,243,226,0.85)';
  ctx.textAlign = 'center';
  ctx.fillText(state.player.boostTimer > 0 ? 'BOOST! km/h' : 'km/h', cx, cy + 24);
}

function drawItemSlot(ctx, state, pointer) {
  const size = 104;
  const x = VIEW_W / 2 - size / 2 - 292;
  const y = VIEW_H - size - 26;
  const player = state.player;
  const ready = Boolean(player.item);
  ctx.fillStyle = ready ? 'rgba(255,90,78,0.88)' : 'rgba(29,27,54,0.72)';
  pill(ctx, x, y, size, size, 20); ctx.fill();
  ctx.strokeStyle = ready ? '#ffd166' : 'rgba(255,243,226,0.45)';
  ctx.lineWidth = ready ? 3.5 : 2; ctx.stroke();
  if (player.itemRoulette > 0) {
    const ids = Object.keys(ITEMS);
    const spinning = ids[Math.floor(state.time * 14) % ids.length];
    drawItemIcon(ctx, spinning, x + size / 2, y + size / 2 - 6, 72, state.time);
  } else if (player.item) {
    const pulse = 1 + Math.sin(state.time * 6) * 0.05;
    drawItemIcon(ctx, player.item.id, x + size / 2, y + size / 2 - 8, 74 * pulse, state.time);
  } else {
    ctx.globalAlpha = 0.92;
    drawItemCrate(ctx, x + size / 2, y + size / 2 - 10, 62, state.time, 1.3);
    ctx.globalAlpha = 1;
  }
  ctx.font = '900 italic 15px Arial, sans-serif';
  ctx.fillStyle = '#fff3e2';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = player.item ? player.item.name : player.itemRoulette > 0 ? 'ROLLING…' : 'ITEM';
  ctx.fillText(label, x + size / 2, y + size - 15);
  if (player.item) {
    ctx.font = '700 13px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,243,226,0.95)';
    ctx.fillText(player.item.hint, x + size / 2, y - 14);
  }
  return { id: 'useItem', x, y, w: size, h: size };
}

function drawDriftMeter(ctx, state) {
  if (!state.drift.active && state.drift.charge <= 0) return;
  const w = 230;
  const x = VIEW_W / 2 - w / 2;
  const y = 124;
  ctx.fillStyle = 'rgba(29,27,54,0.72)';
  pill(ctx, x, y, w, 26, 13); ctx.fill();
  const pct = clamp(state.drift.charge / 1.55, 0, 1);
  const color = state.drift.tier === 2 ? '#ff9f1c' : state.drift.tier === 1 ? '#00e5ff' : '#7ef0d4';
  ctx.fillStyle = color;
  if (pct > 0.02) { pill(ctx, x + 4, y + 4, (w - 8) * pct, 18, 9); ctx.fill(); }
  chunkyText(ctx, state.drift.tier === 2 ? 'ORANGE! RELEASE!' : 'DRIFT…', VIEW_W / 2, y - 16, 19, color);
}

function drawBanner(ctx, state) {
  const banner = state.banner;
  if (!banner || state.time > banner.until) return;
  const age = state.time - banner.born;
  const scale = age < 0.22 ? 0.7 + (age / 0.22) * 0.38 : 1.08 - Math.min(0.08, (age - 0.22) * 0.2);
  const fade = clamp((banner.until - state.time) / 0.35, 0, 1);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(VIEW_W / 2, 168);
  ctx.scale(scale, scale);
  ctx.rotate(-0.025);
  chunkyText(ctx, banner.text, 0, 0, 72, '#ffd166');
  if (banner.sub) chunkyText(ctx, banner.sub, 0, 52, 27, '#fff3e2');
  ctx.restore();
}

function drawFloaters(ctx, state) {
  state.floaters = state.floaters.filter((f) => state.time - f.born < 1.5);
  for (const floater of state.floaters) {
    const age = state.time - floater.born;
    ctx.save();
    ctx.globalAlpha = clamp(1.4 - age, 0, 1);
    chunkyText(ctx, floater.text, floater.x * VIEW_W, floater.y * VIEW_H - age * 44, 30, floater.color);
    ctx.restore();
  }
}

function drawCountdown(ctx, state) {
  const stage = Math.ceil(state.countdown - 0.6);
  const label = state.countdown <= 0.6 ? 'GO!' : String(clamp(stage, 1, 3));
  const frac = 1 - ((state.countdown - 0.6) % 1);
  const scale = label === 'GO!' ? 1.25 : 0.85 + frac * 0.3;
  ctx.save();
  ctx.translate(VIEW_W / 2, 158);
  ctx.scale(scale, scale);
  ctx.rotate(-0.03);
  chunkyText(ctx, label, 0, 0, 98, label === 'GO!' ? '#3ddc84' : '#ffd166');
  ctx.restore();
  if (label !== 'GO!') {
    chunkyText(ctx, 'HOLD ↑ TO LAUNCH · SHIFT + STEER TO DRIFT', VIEW_W / 2, 226, 22, '#fff3e2');
  }
}

function drawFinishBanner(ctx, state) {
  const place = state.finishPlace || state.position;
  ctx.save();
  ctx.translate(VIEW_W / 2, 196);
  ctx.rotate(-0.025);
  chunkyText(ctx, place === 1 ? '🏆 1st PLACE!' : `${ordinal(place)} PLACE!`, 0, 0, 84,
    place === 1 ? '#ffd166' : '#fff3e2');
  chunkyText(ctx, `FINISH · ${formatRaceTime(state.player.finishTime || state.raceTime)}`, 0, 62, 30, '#7ef0d4');
  ctx.restore();
}

/** Title screen over the live grid scene. Returns buttons. */
export function drawTitle(ctx, state, pointer) {
  const grad = ctx.createLinearGradient(0, 0, VIEW_W * 0.72, 0);
  grad.addColorStop(0, 'rgba(20,16,48,0.88)');
  grad.addColorStop(0.62, 'rgba(20,16,48,0.55)');
  grad.addColorStop(1, 'rgba(20,16,48,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  ctx.translate(64, 118);
  ctx.rotate(-0.035);
  chunkyText(ctx, 'DUSKLINE', 0, 0, 104, '#ffd166', 'left');
  chunkyText(ctx, 'KART GP', 4, 88, 104, '#ff5a4e', 'left');
  ctx.restore();
  ctx.font = '800 23px Arial, sans-serif';
  ctx.fillStyle = '#fff3e2';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('☀ Sunset Harbor Circuit · 3 laps · 8 karts', 68, 322);
  ctx.font = '600 19px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,243,226,0.92)';
  ctx.fillText('Drift for mini-turbos, grab item crates,', 68, 356);
  ctx.fillText('and take the pier shortcut if you dare.', 68, 384);

  const buttons = [
    drawButton(ctx, { id: 'start', x: 68, y: 424, w: 300, h: 68, label: '▶  START RACE', fontSize: 28 }, pointer, true),
    drawButton(ctx, { id: 'howto', x: 68, y: 508, w: 300, h: 54, label: state.showHowTo ? '✕  CLOSE' : '？  HOW TO PLAY', fontSize: 21 }, pointer),
  ];

  if (state.showHowTo) {
    ctx.fillStyle = 'rgba(20,16,48,0.92)';
    pill(ctx, 400, 400, 470, 252, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    const lines = [
      ['↑ / W', 'accelerate      ↓ / S  brake'],
      ['← → / A D', 'steer  (or drag the mouse)'],
      ['SHIFT / SPACE', 'hold + steer to drift, release = turbo'],
      ['E / ENTER', 'use item  (or click the item slot)'],
      ['P', 'pause        M  mute        R  restart'],
      ['', 'Crates give comebacks: chili, bubble,'],
      ['', 'ink, homing buoy, tailwind. First to'],
      ['', 'cross the line after lap 3 wins.'],
    ];
    lines.forEach(([key, text], i) => {
      const y = 434 + i * 27;
      ctx.font = '900 16px Arial, sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'left';
      ctx.fillText(key, 426, y);
      ctx.font = '600 16px Arial, sans-serif';
      ctx.fillStyle = '#fff3e2';
      ctx.fillText(text, 566, y);
    });
  }

  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,243,226,0.85)';
  ctx.textAlign = 'left';
  ctx.fillText('↑ drive · ←→ steer · SHIFT drift · E item', 68, VIEW_H - 34);
  return buttons;
}

/** Results: podium with the top three karts, full standings, race-again button. */
export function drawResults(ctx, state, pointer) {
  ctx.fillStyle = 'rgba(20,16,48,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const standings = computeStandings(state);
  const place = state.finishPlace || standings.indexOf(state.player) + 1;

  ctx.save();
  ctx.translate(VIEW_W / 2, 84);
  ctx.rotate(-0.02);
  chunkyText(ctx, place === 1 ? '🏆 CHAMPION OF THE HARBOR!' : `${ordinal(place)} PLACE`, 0, 0, 58,
    place === 1 ? '#ffd166' : '#fff3e2');
  ctx.restore();
  chunkyText(ctx, `Your time ${formatRaceTime(state.player.finishTime || state.raceTime)}`
    + (state.bestLap ? ` · best lap ${formatRaceTime(state.bestLap)}` : ''),
  VIEW_W / 2, 132, 24, '#7ef0d4');

  // Podium steps: 2nd left, 1st centre-high, 3rd right.
  const podium = [
    { kart: standings[1], x: VIEW_W / 2 - 252, stepH: 92, label: '2' },
    { kart: standings[0], x: VIEW_W / 2, stepH: 138, label: '1' },
    { kart: standings[2], x: VIEW_W / 2 + 252, stepH: 64, label: '3' },
  ];
  const floorY = 560;
  for (const spot of podium) {
    if (!spot.kart) continue;
    const stepW = 218;
    const grad = ctx.createLinearGradient(0, floorY - spot.stepH, 0, floorY);
    grad.addColorStop(0, spot.label === '1' ? '#ffd166' : '#8b8fa8');
    grad.addColorStop(1, spot.label === '1' ? '#e8a33d' : '#5a5e78');
    ctx.fillStyle = grad;
    pill(ctx, spot.x - stepW / 2, floorY - spot.stepH, stepW, spot.stepH, 12); ctx.fill();
    chunkyText(ctx, spot.label, spot.x, floorY - spot.stepH / 2, 54, '#1d1b36');
    drawKart(ctx, spot.kart, spot.x, floorY - spot.stepH - 86, spot.label === '1' ? 252 : 218, {
      time: state.time, bob: Math.sin(state.time * 3 + spot.kart.index) * 4,
      shield: false,
    });
    chunkyText(ctx, spot.kart.name, spot.x, floorY - spot.stepH - (spot.label === '1' ? 252 : 262), 26,
      spot.kart.isPlayer ? '#ffd166' : '#fff3e2');
    if (spot.label === '1') {
      ctx.fillStyle = '#ffd166';
      drawStar(ctx, spot.x - 92, floorY - spot.stepH - 252, 15);
      drawStar(ctx, spot.x + 92, floorY - spot.stepH - 252, 15);
    }
  }

  // Full standings card, right side.
  const card = { x: VIEW_W - 318, y: 168, w: 286, h: 8 * 34 + 52 };
  ctx.fillStyle = 'rgba(20,16,48,0.88)';
  pill(ctx, card.x, card.y, card.w, card.h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  chunkyText(ctx, 'FINAL STANDINGS', card.x + card.w / 2, card.y + 28, 22, '#ffd166');
  standings.forEach((kart, i) => {
    const ry = card.y + 52 + i * 34;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,90,78,0.85)';
      pill(ctx, card.x + 8, ry, card.w - 16, 30, 9); ctx.fill();
    }
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(card.x + 30, ry + 15, 9, 0, Math.PI * 2); ctx.fill();
    ctx.font = '900 italic 18px Arial, sans-serif';
    ctx.fillStyle = '#fff3e2';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${i + 1}. ${kart.name}`, card.x + 48, ry + 15);
    ctx.font = '700 15px Arial, sans-serif';
    ctx.textAlign = 'right';
    const gap = kart.finished
      ? formatRaceTime(kart.finishTime)
      : `+${Math.max(0, (standings[0].progress - kart.progress) / 9000).toFixed(1)}s`;
    ctx.fillText(gap, card.x + card.w - 18, ry + 15);
  });

  return [
    drawButton(ctx, { id: 'again', x: VIEW_W / 2 - 330, y: 596, w: 300, h: 64, label: '↻  RACE AGAIN', fontSize: 26 }, pointer, true),
    drawButton(ctx, { id: 'title', x: VIEW_W / 2 + 30, y: 596, w: 300, h: 64, label: 'TITLE SCREEN', fontSize: 24 }, pointer),
  ];
}

export function drawPaused(ctx, state, pointer) {
  ctx.fillStyle = 'rgba(20,16,48,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  chunkyText(ctx, '⏸ PAUSED', VIEW_W / 2, 268, 64, '#ffd166');
  return [
    drawButton(ctx, { id: 'resume', x: VIEW_W / 2 - 150, y: 330, w: 300, h: 60, label: '▶  RESUME', fontSize: 25 }, pointer, true),
    drawButton(ctx, { id: 'restart', x: VIEW_W / 2 - 150, y: 408, w: 300, h: 56, label: '↻  RESTART RACE', fontSize: 22 }, pointer),
    drawButton(ctx, { id: 'title', x: VIEW_W / 2 - 150, y: 480, w: 300, h: 56, label: 'TITLE SCREEN', fontSize: 22 }, pointer),
  ];
}
