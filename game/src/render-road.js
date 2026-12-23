// Pseudo-3D road renderer: a gradient sunset sky with sun, lighthouse and sea,
// then projected road segments — sea on the left, promenade on the right, coral
// rumble strips, boost pads, the checkered start line and the pier shortcut deck.
import {
  VIEW_W, VIEW_H, SEGMENT_LENGTH, RUMBLE_LENGTH, ROAD_WIDTH, CAMERA_HEIGHT,
  CAMERA_DEPTH, DRAW_DISTANCE, FOG_DENSITY, PLAYER_Z, clamp, lerp,
} from './config.js';
import { findSegment, segmentPercent } from './track.js';

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, fov = 1) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAMERA_DEPTH * fov / Math.max(1, p.camera.z);
  p.screen.x = Math.round(VIEW_W / 2 + p.screen.scale * p.camera.x * VIEW_W / 2);
  p.screen.y = Math.round(VIEW_H / 2 - p.screen.scale * p.camera.y * VIEW_H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * VIEW_W / 2);
}

/** Sunset sky, sun disc, clouds, headland with lighthouse, and the glittering sea. */
export function drawSky(ctx, state) {
  const horizon = VIEW_H * 0.52;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#241b4d');
  sky.addColorStop(0.38, '#5b2a72');
  sky.addColorStop(0.68, '#c94b6d');
  sky.addColorStop(0.9, '#ff8c5a');
  sky.addColorStop(1, '#ffc46b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, horizon + 2);

  // Early stars up top.
  ctx.fillStyle = 'rgba(255,243,226,0.8)';
  for (let i = 0; i < 46; i++) {
    const sx = ((i * 173 + 41) % VIEW_W);
    const sy = ((i * 67 + 13) % 150);
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.6 + i));
    ctx.globalAlpha = tw * (1 - sy / 170);
    ctx.fillRect(sx, sy, 2.2, 2.2);
  }
  ctx.globalAlpha = 1;

  // The sun, low over the sea, with retro slice gaps near its base.
  const sunX = VIEW_W * 0.70 - state.skyOffset * 22;
  const sunY = horizon - 58;
  const sunR = 86;
  const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sunGrad.addColorStop(0, '#ffe9b0');
  sunGrad.addColorStop(0.6, '#ffb35c');
  sunGrad.addColorStop(1, '#ff7b5c');
  ctx.fillStyle = sunGrad;
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(201,75,109,0.85)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(sunX - sunR, sunY + 26 + i * 15, sunR * 2, 3 + i * 2.2);
  }

  // Layered clouds catching the light.
  drawCloudBand(ctx, state.skyOffset * 14, 74, 'rgba(91,42,114,0.75)', 1);
  drawCloudBand(ctx, state.skyOffset * 26 + 300, 138, 'rgba(201,75,109,0.65)', 0.8);
  drawCloudBand(ctx, state.skyOffset * 40 + 700, 205, 'rgba(255,140,90,0.55)', 0.62);

  // Sun halo bleeding into the sky.
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 340);
  halo.addColorStop(0, 'rgba(255,196,107,0.42)');
  halo.addColorStop(1, 'rgba(255,140,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 340, sunY - 340, 680, 680);

  // Harbour skyline silhouette with lit windows, behind the headland.
  const cityShift = -state.hillOffset * 16;
  ctx.fillStyle = 'rgba(43,32,84,0.85)';
  for (let i = 0; i < 22; i++) {
    const bw = 44 + (i * 37) % 52;
    const bh = 34 + (i * 53) % 92;
    const bx = ((i * 97 + cityShift) % (VIEW_W + 160) + VIEW_W + 160) % (VIEW_W + 160) - 80;
    ctx.fillRect(bx, horizon - bh, bw, bh);
    ctx.fillStyle = 'rgba(255,209,102,0.85)';
    for (let wy = 0; wy < Math.floor(bh / 17); wy++) {
      for (let wx = 0; wx < Math.floor(bw / 15); wx++) {
        if ((i * 31 + wy * 7 + wx * 13) % 5 < 2) {
          ctx.fillRect(bx + 6 + wx * 15, horizon - bh + 8 + wy * 17, 5, 7);
        }
      }
    }
    ctx.fillStyle = 'rgba(43,32,84,0.85)';
  }

  // Distant headland + lighthouse, parallaxing slower than the road.
  const hillShift = -state.hillOffset * 34;
  ctx.fillStyle = '#3a2a5e';
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= VIEW_W; x += 64) {
    const y = horizon - 26 - Math.abs(Math.sin((x + hillShift * 3) * 0.004)) * 74
      - Math.sin((x + hillShift * 3) * 0.011) * 16;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, horizon);
  ctx.closePath(); ctx.fill();

  const lhX = ((VIEW_W * 0.16 + hillShift) % (VIEW_W + 240) + VIEW_W + 240) % (VIEW_W + 240) - 120;
  const lhBase = horizon - 64;
  ctx.fillStyle = '#fff3e2';
  ctx.beginPath();
  ctx.moveTo(lhX - 13, lhBase); ctx.lineTo(lhX - 8, lhBase - 92);
  ctx.lineTo(lhX + 8, lhBase - 92); ctx.lineTo(lhX + 13, lhBase);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5a4e';
  ctx.fillRect(lhX - 11, lhBase - 66, 22, 15);
  ctx.fillRect(lhX - 9.5, lhBase - 36, 19, 14);
  ctx.fillStyle = '#2b2350';
  ctx.fillRect(lhX - 10, lhBase - 108, 20, 17);
  const beamPulse = 0.5 + 0.5 * Math.sin(state.time * 1.8);
  const beam = ctx.createLinearGradient(lhX, lhBase - 100, lhX + 260, lhBase - 128);
  beam.addColorStop(0, `rgba(255,233,176,${0.5 * beamPulse})`);
  beam.addColorStop(1, 'rgba(255,233,176,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lhX + 6, lhBase - 104);
  ctx.lineTo(lhX + 270, lhBase - 140);
  ctx.lineTo(lhX + 270, lhBase - 84);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(lhX, lhBase - 100, 6, 0, Math.PI * 2); ctx.fill();

  // Sea below the horizon; road segments paint over the middle of it.
  const sea = ctx.createLinearGradient(0, horizon, 0, VIEW_H);
  sea.addColorStop(0, '#2a9db8');
  sea.addColorStop(0.25, '#128091');
  sea.addColorStop(1, '#0a4a63');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, VIEW_W, VIEW_H - horizon);
  // Sun glitter path.
  ctx.fillStyle = 'rgba(255,196,107,0.5)';
  for (let i = 0; i < 26; i++) {
    const gy = horizon + 8 + i * 11;
    const spread = 26 + i * 9;
    const gx = sunX + Math.sin(i * 7.3 + state.time * 2) * spread * 0.5;
    ctx.globalAlpha = 0.5 - i * 0.014;
    ctx.fillRect(gx - spread / 2, gy, spread, 3);
  }
  ctx.globalAlpha = 1;
  // A couple of sailboats.
  drawSailboat(ctx, VIEW_W * 0.10 - state.hillOffset * 18 % 60, horizon + 26, 1);
  drawSailboat(ctx, VIEW_W * 0.88 - state.hillOffset * 12 % 60, horizon + 44, 0.7);
  // Birds heading home.
  ctx.strokeStyle = 'rgba(36,27,77,0.8)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 260 + state.time * 22) % (VIEW_W + 120)) - 60;
    const by = 96 + i * 26 + Math.sin(state.time * 2 + i * 2) * 6;
    const flap = Math.sin(state.time * 7 + i * 1.8) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
}

function drawCloudBand(ctx, offset, y, color, scale) {
  ctx.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 330 - offset) % (VIEW_W + 420) + VIEW_W + 420) % (VIEW_W + 420) - 210;
    const cy = y + (i % 3) * 17;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 150 * scale, 17 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 80 * scale, cy + 8 * scale, 105 * scale, 13 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 90 * scale, cy + 9 * scale, 88 * scale, 11 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSailboat(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(29,27,54,0.85)';
  ctx.beginPath();
  ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.lineTo(16, 10); ctx.lineTo(-16, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,226,0.92)';
  ctx.beginPath();
  ctx.moveTo(2, -4); ctx.lineTo(2, -44); ctx.lineTo(24, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,209,102,0.9)';
  ctx.beginPath();
  ctx.moveTo(-3, -4); ctx.lineTo(-3, -36); ctx.lineTo(-20, -4);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/**
 * Project and paint the road from the player's viewpoint. Also stores each visible
 * segment's screen geometry + clip line so sprites and karts can be placed on it.
 */
export function drawRoad(ctx, state) {
  const track = state.track;
  const player = state.player;
  const position = ((player.progress - PLAYER_Z) % track.trackLength + track.trackLength) % track.trackLength;
  const baseSegment = findSegment(track, position);
  const basePercent = segmentPercent(position);
  const playerSegment = findSegment(track, player.progress);
  const playerPercent = segmentPercent(player.progress);
  const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);

  let maxY = VIEW_H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const segments = track.segments;

  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const segment = segments[(baseSegment.index + n) % segments.length];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = 1 - Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DISTANCE, 2));
    segment.clip = maxY;
    const camZ = position - (segment.looped ? track.trackLength : 0);
    // Boost FOV kick: the world stretches a little as speed climbs past cruise.
    const fov = 1 + clamp((player.speed - 9800) / 2400, 0, 1) * 0.10;
    project(segment.p1, player.x * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT, camZ, fov);
    project(segment.p2, player.x * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT, camZ, fov);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= CAMERA_DEPTH
      || segment.p2.screen.y >= segment.p1.screen.y
      || segment.p2.screen.y >= maxY) {
      segment.visible = false;
      continue;
    }
    segment.visible = true;
    drawSegment(ctx, state, segment);
    if (state.roadBottomY === undefined || n === 0) state.roadBottomY = segment.p1.screen.y;
    if (n === 0) state.roadBottomSegment = segment;
    maxY = segment.p1.screen.y;
  }
  state.horizonY = maxY;
  // Fill the strip below the nearest drawn segment so the road meets the frame edge.
  const bottomY = Math.min(state.roadBottomY ?? VIEW_H, VIEW_H);
  if (bottomY < VIEW_H) {
    ctx.fillStyle = '#383d53';
    ctx.fillRect(0, bottomY, VIEW_W, VIEW_H - bottomY);
    const seg = state.roadBottomSegment;
    if (seg) {
      const p1 = seg.p1.screen;
      ctx.fillStyle = 'rgba(255,243,226,0.5)';
      for (const lane of [-0.34, 0.34]) {
        const cx = p1.x + lane * p1.w;
        ctx.beginPath();
        ctx.moveTo(cx - p1.w * 0.02, bottomY);
        ctx.lineTo(cx + p1.w * 0.02, bottomY);
        ctx.lineTo(cx + p1.w * 0.035, VIEW_H);
        ctx.lineTo(cx - p1.w * 0.035, VIEW_H);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function drawSegment(ctx, state, segment) {
  const p1 = segment.p1.screen;
  const p2 = segment.p2.screen;
  const alt = Math.floor(segment.index / RUMBLE_LENGTH) % 2 === 0;
  const r1 = p1.w * 0.14;
  const r2 = p2.w * 0.14;
  const l1 = p1.w * 0.028;
  const l2 = p2.w * 0.028;

  // Left: sea. Right: promenade grass/sand. The coast road in one strip each.
  polygon(ctx, 0, p2.y, p2.x - p2.w - r2, p2.y, p1.x - p1.w - r1, p1.y, 0, p1.y,
    alt ? '#128091' : '#0f7286');
  polygon(ctx, VIEW_W, p2.y, p2.x + p2.w + r2, p2.y, p1.x + p1.w + r1, p1.y, VIEW_W, p1.y,
    alt ? '#3f9d63' : '#37935a');
  // Sand shoulder on the promenade side, foam edge on the sea side.
  polygon(ctx, p2.x + p2.w + r2, p2.y, p2.x + p2.w + r2 * 2.6, p2.y,
    p1.x + p1.w + r1 * 2.6, p1.y, p1.x + p1.w + r1, p1.y, alt ? '#e8b478' : '#dfa869');
  polygon(ctx, p2.x - p2.w - r2 * 2.2, p2.y, p2.x - p2.w - r2, p2.y,
    p1.x - p1.w - r1, p1.y, p1.x - p1.w - r1 * 2.2, p1.y, 'rgba(255,243,226,0.55)');

  // Pier shortcut deck over the sea.
  if (segment.shortcut) {
    const deckOuter1 = p1.x - p1.w * 2.12;
    const deckOuter2 = p2.x - p2.w * 2.12;
    polygon(ctx, deckOuter2, p2.y, p2.x - p2.w, p2.y, p1.x - p1.w, p1.y, deckOuter1, p1.y,
      segment.index % 2 ? '#9a6a42' : '#8a5c36');
    ctx.strokeStyle = 'rgba(70,44,22,0.6)';
    ctx.lineWidth = Math.max(1, p1.w * 0.012);
    ctx.beginPath();
    ctx.moveTo(deckOuter1, p1.y); ctx.lineTo(deckOuter2, p2.y);
    ctx.stroke();
    // Golden guide line down the deck.
    polygon(ctx,
      p2.x - p2.w * 1.58, p2.y, p2.x - p2.w * 1.50, p2.y,
      p1.x - p1.w * 1.50, p1.y, p1.x - p1.w * 1.58, p1.y, 'rgba(255,209,102,0.85)');
  }

  // Sun sparkles on the sea strip and reflector studs along the edges.
  if (segment.index % 3 === 0) {
    ctx.strokeStyle = 'rgba(255,233,176,0.5)';
    ctx.lineWidth = Math.max(1, p1.w * 0.008);
    const sx = p1.x - p1.w * (1.7 + (segment.index % 7) * 0.22);
    ctx.beginPath();
    ctx.moveTo(sx, p1.y);
    ctx.lineTo(sx + p1.w * 0.34, p1.y);
    ctx.stroke();
  }
  if (segment.index % 6 === 0 && p1.w > 26) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(p1.x + side * (p1.w + r1 * 0.5), p1.y - p1.w * 0.035, Math.max(1.6, p1.w * 0.02), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rumble strips and asphalt.
  const rumble = alt ? '#ff5a4e' : '#fff3e2';
  polygon(ctx, p2.x - p2.w - r2, p2.y, p2.x - p2.w, p2.y, p1.x - p1.w, p1.y, p1.x - p1.w - r1, p1.y, rumble);
  polygon(ctx, p2.x + p2.w + r2, p2.y, p2.x + p2.w, p2.y, p1.x + p1.w, p1.y, p1.x + p1.w + r1, p1.y, rumble);
  polygon(ctx, p2.x - p2.w, p2.y, p2.x + p2.w, p2.y, p1.x + p1.w, p1.y, p1.x - p1.w, p1.y,
    alt ? '#3d4159' : '#383d53');

  // Asphalt wear: dark racing-line bands and deterministic speckle.
  for (const lane of [-0.42, 0.42]) {
    polygon(ctx,
      p2.x + (lane - 0.13) * p2.w, p2.y, p2.x + (lane + 0.13) * p2.w, p2.y,
      p1.x + (lane + 0.13) * p1.w, p1.y, p1.x + (lane - 0.13) * p1.w, p1.y,
      'rgba(18,16,40,0.16)');
  }
  if (p1.w > 60) {
    ctx.fillStyle = 'rgba(255,243,226,0.13)';
    for (let i = 0; i < 5; i++) {
      const fx = p1.x + (((segment.index * 37 + i * 61) % 160) / 160 * 1.7 - 0.85) * p1.w;
      const fy = p2.y + ((segment.index * 17 + i * 29) % 10) / 10 * Math.max(1, p1.y - p2.y);
      ctx.fillRect(fx, fy, Math.max(1.5, p1.w * 0.012), Math.max(1, p1.w * 0.006));
    }
  }
  // Promenade paving seams on the sand shoulder.
  if (segment.index % 2 === 0) {
    ctx.strokeStyle = 'rgba(122,74,43,0.35)';
    ctx.lineWidth = Math.max(1, p1.w * 0.008);
    ctx.beginPath();
    ctx.moveTo(p1.x + p1.w + r1, p1.y);
    ctx.lineTo(p1.x + p1.w + r1 * 2.6, p1.y);
    ctx.stroke();
  }

  // Painted grid slots behind the start line.
  if (segment.gridSlot) {
    ctx.strokeStyle = 'rgba(255,243,226,0.75)';
    ctx.lineWidth = Math.max(1.5, p1.w * 0.02);
    for (const lane of [-0.46, 0.46]) {
      const gx1 = p1.x + lane * p1.w;
      const gx2 = p2.x + lane * p2.w;
      ctx.beginPath();
      ctx.moveTo(gx1 - p1.w * 0.30, p1.y); ctx.lineTo(gx2 - p2.w * 0.30, p2.y);
      ctx.moveTo(gx1 + p1.w * 0.30, p1.y); ctx.lineTo(gx2 + p2.w * 0.30, p2.y);
      ctx.stroke();
    }
  }

  // Start/finish checkers across the full road.
  if (segment.startLine) {
    const cols = 12;
    for (let i = 0; i < cols; i++) {
      const t1a = -1 + (i / cols) * 2;
      const t1b = -1 + ((i + 1) / cols) * 2;
      polygon(ctx,
        p2.x + t1a * p2.w, p2.y, p2.x + t1b * p2.w, p2.y,
        p1.x + t1b * p1.w, p1.y, p1.x + t1a * p1.w, p1.y,
        (i + segment.index) % 2 ? '#1d1b36' : '#fff3e2');
    }
  }

  // Boost pads: glowing chevrons.
  for (const pad of segment.boostPads) {
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 8);
    for (let c = 0; c < 2; c++) {
      const yy1 = lerp(p1.y, p2.y, c * 0.5);
      const yy2 = lerp(p1.y, p2.y, c * 0.5 + 0.34);
      const cx1 = lerp(p1.x, p2.x, c * 0.5) + pad.x * lerp(p1.w, p2.w, c * 0.5);
      const cx2 = lerp(p1.x, p2.x, c * 0.5 + 0.34) + pad.x * lerp(p1.w, p2.w, c * 0.5 + 0.34);
      const pw = lerp(p1.w, p2.w, c * 0.5) * 0.30;
      ctx.fillStyle = `rgba(0,229,255,${0.85 * pulse})`;
      ctx.beginPath();
      ctx.moveTo(cx1 - pw, yy1);
      ctx.lineTo(cx1, yy1 - (p1.y - p2.y) * 0.30);
      ctx.lineTo(cx1 + pw, yy1);
      ctx.lineTo(cx2 + pw * 0.8, yy2);
      ctx.lineTo(cx2, yy2 - (p1.y - p2.y) * 0.24);
      ctx.lineTo(cx2 - pw * 0.8, yy2);
      ctx.closePath(); ctx.fill();
    }
  }

  // Lane dashes.
  if (alt) {
    for (const lane of [-0.34, 0.34]) {
      polygon(ctx,
        p2.x + lane * p2.w - l2, p2.y, p2.x + lane * p2.w + l2, p2.y,
        p1.x + lane * p1.w + l1, p1.y, p1.x + lane * p1.w - l1, p1.y,
        'rgba(255,243,226,0.65)');
    }
  }
  // Edge lines.
  polygon(ctx, p2.x - p2.w, p2.y, p2.x - p2.w + l2 * 1.6, p2.y,
    p1.x - p1.w + l1 * 1.6, p1.y, p1.x - p1.w, p1.y, '#ffd166');
  polygon(ctx, p2.x + p2.w - l2 * 1.6, p2.y, p2.x + p2.w, p2.y,
    p1.x + p1.w, p1.y, p1.x + p1.w - l1 * 1.6, p1.y, '#ffd166');

  // Sunset haze with distance.
  if (segment.fog > 0.01) {
    ctx.fillStyle = `rgba(255,160,110,${clamp(segment.fog, 0, 0.92)})`;
    ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y);
  }
}

/**
 * Screen placement for something at `progress` and lateral `x`, using the segment
 * geometry stored by drawRoad. Returns null when it is behind or beyond view.
 */
export function placeOnRoad(state, progress, x) {
  const track = state.track;
  const rel = progress - state.player.progress;
  if (rel < -1400 || rel > DRAW_DISTANCE * SEGMENT_LENGTH) return null;
  const segment = findSegment(track, progress);
  if (!segment.visible && rel > 600) return null;
  const pct = segmentPercent(progress);
  const scale = lerp(segment.p1.screen.scale, segment.p2.screen.scale, pct);
  if (!scale || scale <= 0) return null;
  return {
    x: lerp(segment.p1.screen.x, segment.p2.screen.x, pct) + scale * x * ROAD_WIDTH * VIEW_W / 2,
    y: lerp(segment.p1.screen.y, segment.p2.screen.y, pct),
    scale,
    clip: segment.clip,
    rel,
    fog: segment.fog,
  };
}
