// Duskline Kart GP — boot, game loop, screen flow and scene composition.
// Sunset Harbor Circuit: drift mini-turbos, item crates, a pier shortcut,
// eight karts and three laps to the checkered flag. Fully offline, no assets.
import {
  VIEW_W, VIEW_H, SEGMENT_LENGTH, ROAD_WIDTH, DRAW_DISTANCE, MAX_SPEED,
  KART_WORLD_WIDTH, clamp, ordinal,
} from './config.js';
import { buildSunsetHarborTrack } from './track.js';
import { createRace, updatePlayerStanding, checkFinish, showBanner, addFloater } from './race.js';
import { updatePlayerKart, updateItemRoulette } from './kart-physics.js';
import { updateRivals } from './rivals-ai.js';
import { useItem, updateItemsInFlight, drawItemIcon } from './items.js';
import { drawSky, drawRoad, placeOnRoad } from './render-road.js';
import { drawKart, drawItemCrate, drawScenery, drawGantry } from './render-karts.js';
import { drawHud, drawTitle, drawResults, drawPaused, chunkyText } from './hud.js';
import { KartInput } from './input.js';
import { KartAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new KartInput(canvas);
const audio = new KartAudio();
const track = buildSunsetHarborTrack();

let state = createRace(track);
state.player.x = -0.12; // title composition: both grid columns in frame
let buttons = [];
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) stageShot(shotName, state);

function resetRace(mode) {
  const showHowTo = state.showHowTo;
  // Fresh item crates for the new race.
  for (const seg of track.segments) {
    for (const box of seg.itemBoxes) { box.taken = false; box.respawn = 0; }
  }
  state = createRace(track);
  state.showHowTo = showHowTo;
  state.mode = mode;
  if (mode === 'title') state.player.x = -0.12;
  if (mode === 'countdown') {
    state.countdown = 3.6;
    state.countdownStage = 4;
    state.rivals.forEach((r, i) => { r.launchDelay = 0.08 + i * 0.07; });
    announce('On the grid. Three laps of Sunset Harbor. Good luck!');
  }
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

input.onPointerTap = (x, y) => {
  audio.ensureStarted();
  const hit = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (!hit) return;
  audio.playEvent('click');
  handleButton(hit.id);
};

function handleButton(id) {
  if (id === 'start' || id === 'again' || id === 'restart') resetRace('countdown');
  else if (id === 'howto') state.showHowTo = !state.showHowTo;
  else if (id === 'title') resetRace('title');
  else if (id === 'resume') state.mode = state.previousMode;
  else if (id === 'useItem' && state.mode === 'racing') fireItem();
}

function fireItem() {
  const events = [];
  if (useItem(state, state.player, events)) {
    for (const e of events) audio.playEvent(e);
    const names = { boost: 'CHILI BOOST!', tailwind: 'TAILWIND!', shield: 'BUBBLE UP!', slick: 'INK AWAY!', buoy: 'BUOY AWAY!' };
    if (names[events[0]]) addFloater(state, names[events[0]], '#7ef0d4', 0.5, 0.36);
  }
}

function handleKeys() {
  if (input.consumePress('m')) {
    audio.ensureStarted();
    const muted = audio.toggleMute();
    addFloater(state, muted ? 'SOUND OFF' : 'SOUND ON', '#fff3e2', 0.5, 0.2);
  }
  if (state.mode === 'title' && input.consumePress('enter')) resetRace('countdown');
  if ((state.mode === 'racing' || state.mode === 'countdown') && input.consumePress('p', 'escape')) {
    state.previousMode = state.mode;
    state.mode = 'paused';
  } else if (state.mode === 'paused' && input.consumePress('p', 'escape', 'enter')) {
    state.mode = state.previousMode;
  }
  if (['racing', 'finished', 'results', 'paused'].includes(state.mode) && input.consumePress('r')) {
    resetRace('countdown');
  }
  if (state.mode === 'racing' && input.consumePress('e', 'enter', 'f')) fireItem();
  if (state.mode === 'results' && input.consumePress('enter')) resetRace('countdown');
  if (input.pressed.size > 0) audio.ensureStarted();
}

function update(dt) {
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 1.8);
  state.positionFlash = Math.max(0, state.positionFlash - dt);
  state.padCooldown = Math.max(0, state.padCooldown - dt);
  for (const kart of state.karts) {
    kart.boostTimer = Math.max(0, kart.boostTimer - dt);
    kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
    kart.ghostTimer = Math.max(0, kart.ghostTimer - dt);
    kart.spinTimer = Math.max(0, kart.spinTimer - dt);
  }
  updateParticles(dt);

  if (state.mode === 'countdown') {
    state.countdown -= dt;
    const stage = Math.ceil(state.countdown - 0.6);
    if (stage !== state.countdownStage && stage >= 1 && stage <= 3) {
      state.countdownStage = stage;
      audio.playEvent('countBeep');
    }
    if (state.countdown <= 0.6) {
      state.mode = 'racing';
      state.raceTime = 0;
      showBanner(state, 'GO!', '', 0.9);
      audio.playEvent('countGo');
      if (input.driving().gas) {
        state.player.boostTimer = 0.55;
        addFloater(state, 'LAUNCH BOOST!', '#3ddc84', 0.5, 0.58);
      }
      announce('Go! Lap 1 of 3.');
    }
    return;
  }

  if (state.mode === 'racing' || state.mode === 'finished') {
    const events = [];
    const prevLap = state.lap;
    if (state.mode === 'racing') state.raceTime += dt;
    const driving = state.mode === 'finished'
      ? { steer: clamp(-state.player.x, -1, 1), gas: true, brake: false, drift: false }
      : input.driving();
    updatePlayerKart(state, driving, dt, events);
    // Rivals hold for a beat at the launch, then chase.
    const rivalsReady = state.raceTime > 0.05;
    if (rivalsReady) updateRivals(state, dt, events);
    updateItemsInFlight(state, dt, events);
    updateItemRoulette(state, dt, events);
    for (const kart of state.karts) checkFinish(state, kart, events);
    updatePlayerStanding(state);

    if (state.mode === 'racing' && state.lap > prevLap) {
      const lapTime = state.raceTime - state.player.lastLapAt;
      state.player.lastLapAt = state.raceTime;
      if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
      if (state.lap === 3) {
        showBanner(state, 'FINAL LAP!', 'Bring it home', 2.0);
        events.push('finalLap');
      } else {
        showBanner(state, `LAP ${state.lap}`, `Last lap ${lapTime.toFixed(1)}s`, 1.7);
        events.push('lap');
      }
      announce(`Lap ${state.lap} of 3, position ${state.position}.`);
    }
    if (events.includes('finish')) {
      showBanner(state, '', '', 0);
      state.banner = null;
      seedFinishConfetti();
      announce(`Finished ${ordinal(state.finishPlace)}.`);
    }
    for (const e of events) audio.playEvent(e);
    spawnDrivingParticles(dt);

    // Parallax from curve and speed.
    const speedPct = state.player.speed / MAX_SPEED;
    const seg = state.track.segments[
      ((Math.floor(state.player.progress / SEGMENT_LENGTH) % state.track.segments.length)
        + state.track.segments.length) % state.track.segments.length];
    state.skyOffset += seg.curve * speedPct * dt * 0.55;
    state.hillOffset += seg.curve * speedPct * dt * 0.9;

    if (state.mode === 'finished' && state.time >= state.resultsAt) {
      state.mode = 'results';
    }
  }
}

function spawnDrivingParticles(dt) {
  const player = state.player;
  const kartY = VIEW_H - 96;
  if (state.drift.active && Math.random() < 0.85) {
    const color = state.drift.tier === 2 ? '#ff9f1c' : state.drift.tier === 1 ? '#00e5ff' : '#fff3e2';
    for (const side of [-1, 1]) {
      state.particles.push({
        kind: 'spark', x: VIEW_W / 2 + side * 148, y: kartY + 52,
        vx: side * (60 + Math.random() * 160) - state.drift.dir * 120,
        vy: -40 - Math.random() * 130, color, born: state.time, life: 0.42,
        size: 3 + Math.random() * 4,
      });
    }
  }
  if (state.offroad && player.speed > 2600 && Math.random() < 0.7) {
    state.particles.push({
      kind: 'spark', x: VIEW_W / 2 + (Math.random() - 0.5) * 300, y: kartY + 58,
      vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 160,
      color: player.x < 0 ? '#a0e7ff' : '#e8b478', born: state.time, life: 0.55, size: 5,
    });
  }
  if (player.speed > MAX_SPEED * 0.92 && Math.random() < 0.8) {
    const side = Math.random() < 0.5 ? -1 : 1;
    state.particles.push({
      kind: 'streak', x: VIEW_W / 2 + side * (300 + Math.random() * 300),
      y: 120 + Math.random() * 420, vx: side * 260, vy: 420,
      color: 'rgba(255,243,226,0.55)', born: state.time, life: 0.32, size: 2.5,
    });
  }
  if (player.spinTimer > 0 && Math.random() < 0.5) {
    state.particles.push({
      kind: 'spark', x: VIEW_W / 2 + (Math.random() - 0.5) * 260, y: kartY - 130,
      vx: (Math.random() - 0.5) * 90, vy: -50, color: '#ffd166',
      born: state.time, life: 0.6, size: 6,
    });
  }
}

function seedFinishConfetti() {
  const colors = ['#ff5a4e', '#ffd166', '#7ef0d4', '#7c5cff', '#fff3e2'];
  for (let i = 0; i < 110; i++) {
    state.particles.push({
      kind: 'confetti', x: Math.random(), y: -0.05 - Math.random() * 0.35,
      vx: (Math.random() - 0.5) * 0.05, vy: 0.10 + Math.random() * 0.13,
      rot: Math.random() * Math.PI, color: colors[i % colors.length],
      born: state.time, life: 4.2,
    });
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    if (p.kind === 'spark' || p.kind === 'streak') {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 620 * dt;
    } else if (p.kind === 'confetti') {
      p.x += p.vx * dt + Math.sin(state.time * 3 + p.rot) * 0.0006;
      p.y += p.vy * dt;
      p.rot += dt * 4;
    }
  }
  state.particles = state.particles.filter((p) => state.time - p.born < p.life && p.y < 1.15);
}

function drawParticles(ctx) {
  for (const p of state.particles) {
    const age = state.time - p.born;
    if (p.kind === 'streak') {
      ctx.globalAlpha = clamp(1 - age / p.life, 0, 1) * 0.7;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.09, p.y - p.vy * 0.09);
      ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = clamp(1 - age / p.life, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.save();
      ctx.globalAlpha = clamp(1.2 - age / p.life, 0, 1);
      ctx.translate(p.x * VIEW_W, p.y * VIEW_H);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-7, -3.5, 14, 7);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

/** Everything standing on the road, far-to-near so nearer karts overlap correctly. */
function drawRoadsideAndRivals(ctx) {
  const items = [];
  const segments = state.track.segments;
  const baseIndex = ((Math.floor((state.player.progress - 941) / SEGMENT_LENGTH) % segments.length)
    + segments.length) % segments.length;

  for (let n = 2; n < DRAW_DISTANCE; n++) {
    const seg = segments[(baseIndex + n) % segments.length];
    const rel = ((seg.index * SEGMENT_LENGTH - state.player.progress) % state.track.trackLength
      + state.track.trackLength) % state.track.trackLength;
    const progress = state.player.progress + rel;
    for (const sprite of seg.sprites) {
      items.push({ kind: 'scenery', sprite, progress, x: sprite.offset, rel });
    }
    for (const box of seg.itemBoxes) {
      if (!box.taken) items.push({ kind: 'crate', progress: progress + 100, x: box.x, rel, phase: box.x * 4 });
    }
  }
  for (const rival of state.rivals) {
    items.push({ kind: 'rival', kart: rival, progress: rival.progress, x: rival.x, rel: rival.progress - state.player.progress });
  }
  for (const slick of state.slicks) {
    items.push({ kind: 'slick', progress: slick.progress, x: slick.x, rel: slick.progress - state.player.progress });
  }
  for (const buoy of state.projectiles) {
    items.push({ kind: 'buoy', buoy, progress: buoy.progress, x: buoy.x, rel: buoy.progress - state.player.progress });
  }
  // The gantry at the next start/finish crossing.
  const lapLength = state.track.trackLength;
  const gantryProgress = Math.ceil((state.player.progress + 200) / lapLength) * lapLength;
  items.push({ kind: 'gantry', progress: gantryProgress, x: 0, rel: gantryProgress - state.player.progress });

  items.sort((a, b) => b.rel - a.rel);
  for (const item of items) {
    const placed = placeOnRoad(state, item.progress, item.x);
    if (!placed) continue;
    const fogAlpha = 1 - clamp(placed.fog, 0, 0.92);
    ctx.save();
    if (placed.clip < VIEW_H) {
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_W, placed.clip + 2);
      ctx.clip();
    }
    ctx.globalAlpha = Math.max(0.5, fogAlpha);
    if (item.kind === 'scenery') {
      // Big signs fade in instead of looming cropped at the frame edge.
      if (item.sprite.type === 'billboard' || item.sprite.type === 'grandstand') {
        ctx.globalAlpha *= clamp((item.rel - 800) / 1800, 0, 1);
      }
      const w = (item.sprite.type === 'billboard' ? 1180 : item.sprite.type === 'grandstand' ? 2300 : item.sprite.type === 'crane' ? 2400
        : item.sprite.type === 'lamp' ? 680 : item.sprite.type === 'crates' || item.sprite.type === 'buoys' ? 600
        : item.sprite.type === 'flags' ? 560 : 920)
        * item.sprite.scale * placed.scale * VIEW_W / 2;
      if (w > 4) drawScenery(ctx, item.sprite, placed.x, placed.y, w, state.time);
    } else if (item.kind === 'crate') {
      const w = 560 * placed.scale * VIEW_W / 2;
      if (w > 5) drawItemCrate(ctx, placed.x, placed.y - w * 0.62, w, state.time, item.phase);
    } else if (item.kind === 'slick') {
      const w = 620 * placed.scale * VIEW_W / 2;
      ctx.fillStyle = 'rgba(30,28,64,0.88)';
      ctx.beginPath(); ctx.ellipse(placed.x, placed.y, w / 2, w * 0.13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(160,231,255,0.55)';
      ctx.beginPath(); ctx.ellipse(placed.x - w * 0.14, placed.y - w * 0.03, w * 0.16, w * 0.035, -0.2, 0, Math.PI * 2); ctx.fill();
    } else if (item.kind === 'buoy') {
      const w = 430 * placed.scale * VIEW_W / 2;
      ctx.save();
      ctx.translate(placed.x, placed.y - w * 0.55);
      ctx.rotate(item.buoy.spin);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = w * 0.20;
      ctx.beginPath(); ctx.arc(0, 0, w * 0.32, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ff5a4e';
      for (const a of [0.4, 2.5, 4.6]) {
        ctx.beginPath(); ctx.arc(0, 0, w * 0.32, a, a + 0.85); ctx.stroke();
      }
      ctx.restore();
    } else if (item.kind === 'gantry') {
      const roadHalf = placed.scale * ROAD_WIDTH * VIEW_W / 2;
      let lights = null;
      if (state.mode === 'countdown') {
        lights = state.countdown <= 0.6 ? 'go' : clamp(Math.ceil(state.countdown - 0.6), 1, 3);
        // Show reds filling up: stage 3 = one lit … stage 1 = three lit.
        if (lights !== 'go') lights = 4 - lights;
      }
      if (roadHalf > 30) drawGantry(ctx, placed.x, placed.y, roadHalf, state.time, lights);
    } else if (item.kind === 'rival') {
      const rival = item.kart;
      const w = KART_WORLD_WIDTH * placed.scale * VIEW_W / 2;
      if (w > 6) {
        const rivalCurve = state.track.segments[
          ((Math.floor(rival.progress / SEGMENT_LENGTH) % state.track.segments.length)
            + state.track.segments.length) % state.track.segments.length].curve;
        drawKart(ctx, rival, placed.x, placed.y - w * 0.40, w, {
          time: state.time,
          steer: rival.steerVisual,
          drift: Math.abs(rivalCurve) > 3.2 && rival.speed > 7000 ? Math.sign(rivalCurve) * 0.10 : 0,
          boost: rival.boostTimer > 0,
          shield: rival.shieldTimer > 0,
          ghost: rival.ghostTimer > 0,
          spin: rival.spinTimer > 0 ? (1.5 - rival.spinTimer) * Math.PI * 2 : 0,
          bob: Math.sin(state.time * 14 + rival.index * 2) * w * 0.008 * (rival.speed / MAX_SPEED),
          speedPct: rival.speed / MAX_SPEED,
        });
        if (rival.item && w > 70 && state.mode !== 'title') {
          ctx.fillStyle = 'rgba(29,27,54,0.78)';
          ctx.beginPath();
          ctx.arc(placed.x + w * 0.42, placed.y - w * 0.40 - w * 0.72, Math.max(13, w * 0.11), 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
          drawItemIcon(ctx, rival.item.id, placed.x + w * 0.42, placed.y - w * 0.40 - w * 0.72,
            Math.max(24, w * 0.20), state.time);
        }
        if (w > 84 && state.mode !== 'title' && state.mode !== 'countdown') {
          const label = rival.name;
          ctx.font = '900 italic 15px Arial, sans-serif';
          const tw = ctx.measureText(label).width + 22;
          ctx.fillStyle = 'rgba(29,27,54,0.72)';
          ctx.beginPath();
          ctx.roundRect(placed.x - tw / 2, placed.y - w * 0.40 - w * 0.78 - 30, tw, 24, 12);
          ctx.fill();
          ctx.fillStyle = rival.color;
          ctx.beginPath(); ctx.arc(placed.x - tw / 2 + 13, placed.y - w * 0.40 - w * 0.78 - 18, 5.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff3e2';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(label, placed.x + 7, placed.y - w * 0.40 - w * 0.78 - 17);
        }
      }
    }
    ctx.restore();
  }
}

function drawPlayerKart(ctx) {
  const player = state.player;
  const speedPct = clamp(player.speed / MAX_SPEED, 0, 1.35);
  const rumble = state.offroad && player.speed > 2000 ? Math.sin(state.time * 46) * 3.2 : 0;
  const bob = Math.sin(state.time * 13) * 2.2 * speedPct + rumble;
  const leanX = player.steerVisual * 26;
  drawKart(ctx, player, VIEW_W / 2 + leanX, VIEW_H - 152 + bob, player.boostTimer > 0 ? 334 : 348, {
    time: state.time,
    steer: player.steerVisual,
    drift: state.drift.active ? state.drift.dir * 0.17 : 0,
    boost: player.boostTimer > 0,
    shield: player.shieldTimer > 0,
    ghost: player.ghostTimer > 0,
    spin: player.spinTimer > 0 ? (1.5 - player.spinTimer) * Math.PI * 2 : 0,
    speedPct,
  });
  // Boost speed lines at the frame edges.
  if (player.boostTimer > 0) {
    ctx.strokeStyle = 'rgba(255,243,226,0.28)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      const y = (i * 97 + state.time * 900) % VIEW_H;
      const x = side < 0 ? 24 + (i * 37) % 130 : VIEW_W - 24 - (i * 41) % 130;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + side * 26, y + 64);
      ctx.stroke();
    }
  }
}

function render() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 14, (Math.random() - 0.5) * state.shake * 10);
  }
  drawSky(ctx, state);
  drawRoad(ctx, state);
  drawRoadsideAndRivals(ctx);
  if (state.mode !== 'results') drawPlayerKart(ctx);
  drawParticles(ctx);
  ctx.restore();

  // Warm vignette to seat the HUD.
  const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vignette.addColorStop(0, 'rgba(20,16,48,0)');
  vignette.addColorStop(1, 'rgba(20,16,48,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  buttons = [];
  if (state.mode === 'title') buttons = drawTitle(ctx, state, input.pointer);
  else if (state.mode === 'results') buttons = drawResults(ctx, state, input.pointer);
  else {
    buttons = drawHud(ctx, state, input.pointer);
    if (state.mode === 'paused') buttons = drawPaused(ctx, state, input.pointer);
  }
  if (audio.muted) chunkyText(ctx, '🔇 M', VIEW_W - 52, VIEW_H - 26, 17, 'rgba(255,243,226,0.8)');
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = clamp((now - lastTimestamp) / 1000, 0, 1 / 30);
  lastTimestamp = now;
  if (!shotName) {
    handleKeys();
    if (state.mode !== 'paused') update(dt);
    audio.updateEngine(
      clamp(state.player.speed / MAX_SPEED, 0, 1.3),
      state.mode === 'racing' || state.mode === 'finished',
      dt,
    );
    input.endFrame();
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
