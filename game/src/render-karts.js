// Hand-drawn vector art: the karts (rear three-quarter view, distinct liveries and
// helmet patterns), item crates, palms, lamps, billboards and the start gantry.
// Everything is canvas paths — no image files, so the game plays fully offline.
import { clamp } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

/**
 * Draw one kart centred at (x, y) with overall width `w` (height ~0.78w).
 * opts: steer (-1..1 lean), drift (angle), boost, shield, spin (radians), bob, ghost.
 */
export function drawKart(ctx, kart, x, y, w, opts = {}) {
  const h = w * 0.78;
  const t = opts.time || 0;
  ctx.save();
  ctx.translate(x, y + (opts.bob || 0));
  if (opts.spin) ctx.rotate(opts.spin);
  ctx.rotate((opts.drift || 0) + (opts.steer || 0) * 0.04);
  if (opts.ghost) ctx.globalAlpha = 0.72;
  const lean = (opts.steer || 0) * w * 0.028;

  // Contact shadow + warm bounce light under the chassis.
  ctx.fillStyle = 'rgba(16,12,40,0.42)';
  ctx.beginPath(); ctx.ellipse(0, h * 0.47, w * 0.54, h * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,140,90,0.16)';
  ctx.beginPath(); ctx.ellipse(0, h * 0.45, w * 0.40, h * 0.08, 0, 0, Math.PI * 2); ctx.fill();

  // Boost flames: layered teardrops with a white-hot core.
  if (opts.boost) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.15;
      const flame = h * (0.21 + Math.sin(t * 42 + side * 2) * 0.045);
      for (const [scale, color] of [[1, 'rgba(255,90,60,0.85)'], [0.68, '#ffb35c'], [0.4, '#fff3e2']]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(fx - w * 0.05 * scale, h * 0.36);
        ctx.quadraticCurveTo(fx - w * 0.02, h * 0.36 + flame * scale * 0.6, fx, h * 0.36 + flame * scale);
        ctx.quadraticCurveTo(fx + w * 0.02, h * 0.36 + flame * scale * 0.6, fx + w * 0.05 * scale, h * 0.36);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  // Front wheels: smaller, tucked ahead of the side pods, turned with steering.
  for (const side of [-1, 1]) {
    const fx = side * w * 0.335 + (opts.steer || 0) * w * 0.012;
    drawWheel(ctx, kart, fx, -h * 0.02, w * 0.125, h * 0.30, t, opts.speedPct || 0);
  }

  // Floor pan and side pods with intake scoops.
  ctx.fillStyle = '#23233a';
  ctx.beginPath();
  ctx.moveTo(-w * 0.40, h * 0.34);
  ctx.lineTo(-w * 0.30, -h * 0.10);
  ctx.lineTo(w * 0.30, -h * 0.10);
  ctx.lineTo(w * 0.40, h * 0.34);
  ctx.quadraticCurveTo(0, h * 0.44, -w * 0.40, h * 0.34);
  ctx.fill();
  for (const side of [-1, 1]) {
    const podGrad = ctx.createLinearGradient(side * w * 0.18, 0, side * w * 0.42, 0);
    podGrad.addColorStop(0, shade(kart.color, 26));
    podGrad.addColorStop(1, kart.dark);
    ctx.fillStyle = podGrad;
    ctx.beginPath();
    ctx.moveTo(side * w * 0.17, -h * 0.12);
    ctx.quadraticCurveTo(side * w * 0.40, -h * 0.06, side * w * 0.415, h * 0.16);
    ctx.quadraticCurveTo(side * w * 0.40, h * 0.34, side * w * 0.24, h * 0.36);
    ctx.lineTo(side * w * 0.17, h * 0.20);
    ctx.closePath(); ctx.fill();
    // Intake scoop.
    ctx.fillStyle = 'rgba(20,16,48,0.85)';
    ctx.beginPath();
    ctx.ellipse(side * w * 0.315, h * 0.10, w * 0.055, h * 0.075, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = kart.accent;
    ctx.lineWidth = Math.max(1.2, w * 0.012);
    ctx.stroke();
  }

  // Rear wing on twin pylons with endplates, behind the driver.
  ctx.strokeStyle = '#2b2350';
  ctx.lineWidth = w * 0.032;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.13, -h * 0.02);
    ctx.lineTo(side * w * 0.16, -h * 0.22);
    ctx.stroke();
  }
  const wingGrad = ctx.createLinearGradient(0, -h * 0.42, 0, -h * 0.28);
  wingGrad.addColorStop(0, shade(kart.color, 58));
  wingGrad.addColorStop(0.55, kart.color);
  wingGrad.addColorStop(1, kart.dark);
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.35, -h * 0.24);
  ctx.quadraticCurveTo(0, -h * 0.305, w * 0.35, -h * 0.24);
  ctx.lineTo(w * 0.35, -h * 0.17);
  ctx.quadraticCurveTo(0, -h * 0.225, -w * 0.35, -h * 0.17);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.accent;
  ctx.fillRect(-w * 0.045, -h * 0.29, w * 0.09, h * 0.095);
  for (const side of [-1, 1]) {
    ctx.fillStyle = kart.dark;
    roundRect(ctx, side * w * 0.35 - (side > 0 ? 0 : w * 0.032), -h * 0.305, w * 0.032, h * 0.19, w * 0.012);
    ctx.fill();
    ctx.fillStyle = kart.accent;
    ctx.beginPath();
    ctx.arc(side * w * 0.35 + (side > 0 ? w * 0.016 : -w * 0.016), -h * 0.215, w * 0.010, 0, Math.PI * 2);
    ctx.fill();
  }

  // Engine block with cooling fins, either side of the seat.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#3a3f52';
    roundRect(ctx, side * w * 0.20 - w * 0.055, -h * 0.04, w * 0.11, h * 0.24, w * 0.02); ctx.fill();
    ctx.strokeStyle = 'rgba(255,243,226,0.35)';
    ctx.lineWidth = Math.max(1, w * 0.009);
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(side * w * 0.20 - w * 0.045, h * (0.005 + i * 0.05));
      ctx.lineTo(side * w * 0.20 + w * 0.045, h * (0.005 + i * 0.05));
      ctx.stroke();
    }
  }

  // Seat with headrest wings.
  ctx.fillStyle = '#1d1b36';
  ctx.beginPath();
  ctx.moveTo(-w * 0.20 + lean, h * 0.22);
  ctx.quadraticCurveTo(-w * 0.23 + lean, -h * 0.30, -w * 0.13 + lean, -h * 0.38);
  ctx.lineTo(w * 0.13 + lean, -h * 0.38);
  ctx.quadraticCurveTo(w * 0.23 + lean, -h * 0.30, w * 0.20 + lean, h * 0.22);
  ctx.quadraticCurveTo(0, h * 0.28, -w * 0.20 + lean, h * 0.22);
  ctx.fill();
  ctx.strokeStyle = kart.accent;
  ctx.lineWidth = Math.max(1.4, w * 0.014);
  ctx.beginPath();
  ctx.moveTo(-w * 0.185 + lean, -h * 0.28);
  ctx.quadraticCurveTo(0, -h * 0.36, w * 0.185 + lean, -h * 0.28);
  ctx.stroke();

  // Driver torso: tapered race suit with chest stripe and shoulder pads.
  const suitGrad = ctx.createLinearGradient(0, -h * 0.38, 0, h * 0.18);
  suitGrad.addColorStop(0, shade(kart.dark, 44));
  suitGrad.addColorStop(1, kart.dark);
  ctx.fillStyle = suitGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.155 + lean, h * 0.18);
  ctx.quadraticCurveTo(-w * 0.19 + lean, -h * 0.18, -w * 0.135 + lean, -h * 0.33);
  ctx.quadraticCurveTo(0, -h * 0.40, w * 0.135 + lean, -h * 0.33);
  ctx.quadraticCurveTo(w * 0.19 + lean, -h * 0.18, w * 0.155 + lean, h * 0.18);
  ctx.quadraticCurveTo(0, h * 0.23, -w * 0.155 + lean, h * 0.18);
  ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(-w * 0.045 + lean, -h * 0.36);
  ctx.lineTo(w * 0.045 + lean, -h * 0.36);
  ctx.lineTo(w * 0.06 + lean, h * 0.18);
  ctx.lineTo(-w * 0.06 + lean, h * 0.18);
  ctx.closePath(); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = kart.accent;
    ctx.beginPath();
    ctx.ellipse(side * w * 0.15 + lean, -h * 0.29, w * 0.042, h * 0.042, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arms angled down to a steering wheel peeking either side of the torso.
  ctx.strokeStyle = shade(kart.dark, 18);
  ctx.lineWidth = w * 0.062;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.15 + lean, -h * 0.26);
    ctx.quadraticCurveTo(side * w * 0.27, -h * 0.16, side * w * 0.255, -h * 0.015);
    ctx.stroke();
  }
  ctx.strokeStyle = '#17172a';
  ctx.lineWidth = w * 0.030;
  ctx.beginPath();
  ctx.ellipse(lean, -h * 0.015, w * 0.27, h * 0.085, 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#fff3e2';
    ctx.beginPath(); ctx.arc(side * w * 0.255, -h * 0.015, w * 0.042, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = kart.color;
    ctx.lineWidth = Math.max(1.2, w * 0.012); ctx.stroke();
  }

  // Scarf streaming behind the helmet.
  const scarfWave = Math.sin(t * 9 + kart.index) * h * 0.028 * (0.4 + (opts.speedPct || 0));
  ctx.strokeStyle = '#fff3e2';
  ctx.lineWidth = w * 0.034;
  ctx.beginPath();
  ctx.moveTo(lean - w * 0.05, -h * 0.40);
  ctx.quadraticCurveTo(-w * 0.18, -h * 0.35 + scarfWave, -w * 0.27, -h * 0.27 + scarfWave * 1.7);
  ctx.stroke();

  drawHelmet(ctx, kart, lean, -h * 0.50, w * 0.165);

  // Rear bodywork over the axle: number plate, exhausts, bumper.
  const tailGrad = ctx.createLinearGradient(0, h * 0.02, 0, h * 0.46);
  tailGrad.addColorStop(0, shade(kart.color, 38));
  tailGrad.addColorStop(0.6, kart.color);
  tailGrad.addColorStop(1, kart.dark);
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.30, h * 0.42);
  ctx.quadraticCurveTo(-w * 0.33, h * 0.10, -w * 0.20, h * 0.045);
  ctx.lineTo(w * 0.20, h * 0.045);
  ctx.quadraticCurveTo(w * 0.33, h * 0.10, w * 0.30, h * 0.42);
  ctx.quadraticCurveTo(0, h * 0.485, -w * 0.30, h * 0.42);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.7)';
  ctx.lineWidth = Math.max(1.4, w * 0.014);
  ctx.beginPath();
  ctx.moveTo(-w * 0.20, h * 0.055);
  ctx.lineTo(w * 0.20, h * 0.055);
  ctx.stroke();
  ctx.fillStyle = '#fff3e2';
  roundRect(ctx, -w * 0.105, h * 0.13, w * 0.21, h * 0.235, w * 0.03); ctx.fill();
  ctx.strokeStyle = 'rgba(29,27,54,0.4)';
  ctx.lineWidth = Math.max(1, w * 0.01); ctx.stroke();
  ctx.fillStyle = '#1d1b36';
  ctx.font = `900 italic ${Math.round(h * 0.20)}px Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.number), 0, h * 0.255);
  for (const side of [-1, 1]) {
    const pipeGrad = ctx.createLinearGradient(side * w * 0.15 - w * 0.04, 0, side * w * 0.15 + w * 0.04, 0);
    pipeGrad.addColorStop(0, '#6d728c');
    pipeGrad.addColorStop(0.5, '#c9cede');
    pipeGrad.addColorStop(1, '#565b73');
    ctx.fillStyle = pipeGrad;
    roundRect(ctx, side * w * 0.15 - w * 0.04, h * 0.30, w * 0.08, h * 0.11, w * 0.028); ctx.fill();
    ctx.fillStyle = '#14142a';
    ctx.beginPath(); ctx.ellipse(side * w * 0.15, h * 0.395, w * 0.028, h * 0.026, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,16,48,0.8)';
  ctx.lineWidth = w * 0.026;
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, h * 0.43);
  ctx.quadraticCurveTo(0, h * 0.51, w * 0.34, h * 0.43);
  ctx.stroke();

  // Rear wheels last, overlapping the bodywork like a real kart's stance.
  for (const side of [-1, 1]) {
    drawWheel(ctx, kart, side * w * 0.415, h * 0.06, w * 0.20, h * 0.42, t, opts.speedPct || 0);
  }

  if (opts.shield) {
    const grad = ctx.createRadialGradient(-w * 0.18, -h * 0.45, w * 0.1, 0, -h * 0.05, w * 0.62);
    grad.addColorStop(0, 'rgba(255,255,255,0.30)');
    grad.addColorStop(0.7, 'rgba(126,240,212,0.10)');
    grad.addColorStop(1, 'rgba(0,180,162,0.34)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(0, -h * 0.05, w * 0.60, h * 0.66, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(234,255,251,0.75)';
    ctx.lineWidth = Math.max(1.5, w * 0.012); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-w * 0.30, -h * 0.48, w * 0.13, h * 0.06, -0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** One wheel: treaded tire, whitewall ring, spoked rim and accent hub. */
function drawWheel(ctx, kart, tx, ty, tw, th, t, speedPct) {
  const tireGrad = ctx.createLinearGradient(tx - tw / 2, 0, tx + tw / 2, 0);
  tireGrad.addColorStop(0, '#101020');
  tireGrad.addColorStop(0.38, '#363650');
  tireGrad.addColorStop(0.62, '#23233c');
  tireGrad.addColorStop(1, '#0c0c1a');
  ctx.fillStyle = tireGrad;
  roundRect(ctx, tx - tw / 2, ty, tw, th, tw * 0.30); ctx.fill();
  // Tread chevrons scrolling with speed.
  ctx.strokeStyle = 'rgba(255,243,226,0.22)';
  ctx.lineWidth = Math.max(1, tw * 0.07);
  const treadOffset = (t * speedPct * th * 2.4) % (th * 0.24);
  for (let i = -1; i < 5; i++) {
    const yy = ty + i * th * 0.24 + treadOffset;
    if (yy < ty + 2 || yy > ty + th - 2) continue;
    ctx.beginPath();
    ctx.moveTo(tx - tw * 0.34, yy);
    ctx.lineTo(tx, yy + th * 0.055);
    ctx.lineTo(tx + tw * 0.34, yy);
    ctx.stroke();
  }
  const cy = ty + th * 0.52;
  ctx.strokeStyle = 'rgba(255,243,226,0.6)';
  ctx.lineWidth = Math.max(1.2, tw * 0.06);
  ctx.beginPath(); ctx.arc(tx, cy, tw * 0.315, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#2b2b45';
  ctx.beginPath(); ctx.arc(tx, cy, tw * 0.27, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9cede';
  ctx.lineWidth = Math.max(1.2, tw * 0.075);
  for (let i = 0; i < 5; i++) {
    const a = t * speedPct * 9 + i * Math.PI * 2 / 5;
    ctx.beginPath();
    ctx.moveTo(tx, cy);
    ctx.lineTo(tx + Math.cos(a) * tw * 0.24, cy + Math.sin(a) * tw * 0.24);
    ctx.stroke();
  }
  ctx.fillStyle = kart.accent;
  ctx.beginPath(); ctx.arc(tx, cy, tw * 0.115, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d1b36';
  ctx.beginPath(); ctx.arc(tx, cy, tw * 0.05, 0, Math.PI * 2); ctx.fill();
}

function drawHelmet(ctx, kart, x, y, r) {
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.2, x, y, r * 1.15);
  grad.addColorStop(0, shade(kart.helmet.startsWith('#') ? kart.helmet : '#ffffff', 30));
  grad.addColorStop(1, shade(kart.helmet.startsWith('#') ? kart.helmet : '#ffffff', -42));
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = kart.color;
  if (kart.pattern === 'stripe') {
    ctx.fillRect(x - r * 0.22, y - r, r * 0.44, r * 2);
    ctx.fillStyle = kart.accent;
    ctx.fillRect(x - r * 0.07, y - r, r * 0.14, r * 2);
  } else if (kart.pattern === 'dots') {
    for (const [dx, dy] of [[-0.5, -0.4], [0.35, -0.55], [0.55, 0.25], [-0.45, 0.45], [0, 0.05]]) {
      ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, r * 0.20, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kart.pattern === 'stars') {
    ctx.fillStyle = kart.accent;
    for (const [dx, dy, s] of [[-0.45, -0.3, 0.26], [0.4, -0.5, 0.2], [0.15, 0.4, 0.24]]) {
      drawStar(ctx, x + dx * r, y + dy * r, s * r);
    }
  } else { // wave
    ctx.strokeStyle = kart.color;
    ctx.lineWidth = r * 0.24;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const px = x - r + (i / 20) * r * 2;
      const py = y + Math.sin(i / 20 * Math.PI * 2.4) * r * 0.22;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // Goggle strap and chin band across the back of the helmet.
  ctx.fillStyle = 'rgba(29,27,54,0.88)';
  ctx.fillRect(x - r, y - r * 0.16, r * 2, r * 0.30);
  ctx.fillStyle = kart.accent;
  ctx.fillRect(x - r * 0.16, y - r * 0.16, r * 0.32, r * 0.30);
  ctx.fillStyle = 'rgba(29,27,54,0.85)';
  ctx.fillRect(x - r, y + r * 0.62, r * 2, r * 0.26);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.45, r * 0.28, r * 0.14, -0.7, 0, Math.PI * 2); ctx.fill();
}

export function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

/** A floating item crate: coral box, cream star, glow ring. `w` is its width. */
export function drawItemCrate(ctx, x, y, w, t, phase = 0) {
  const bob = Math.sin(t * 3.2 + phase) * w * 0.08;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(255,209,102,0.30)';
  ctx.beginPath(); ctx.ellipse(0, w * 0.52 - bob, w * 0.55, w * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  const squash = 1 + Math.sin(t * 5 + phase) * 0.04;
  ctx.scale(squash, 2 - squash > 0 ? 1 / squash : 1);
  // Top face.
  ctx.fillStyle = '#ffb199';
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, -w * 0.30);
  ctx.lineTo(-w * 0.26, -w * 0.52);
  ctx.lineTo(w * 0.42, -w * 0.52);
  ctx.lineTo(w * 0.42, -w * 0.30);
  ctx.closePath(); ctx.fill();
  // Side face.
  ctx.fillStyle = '#c93327';
  ctx.beginPath();
  ctx.moveTo(w * 0.42, -w * 0.52);
  ctx.lineTo(w * 0.58, -w * 0.30);
  ctx.lineTo(w * 0.58, w * 0.30);
  ctx.lineTo(w * 0.42, w * 0.42);
  ctx.closePath(); ctx.fill();
  // Front face with star.
  const grad = ctx.createLinearGradient(0, -w * 0.3, 0, w * 0.42);
  grad.addColorStop(0, '#ff7a5c');
  grad.addColorStop(1, '#e8442e');
  ctx.fillStyle = grad;
  roundRect(ctx, -w * 0.42, -w * 0.30, w * 0.84, w * 0.72, w * 0.08); ctx.fill();
  ctx.strokeStyle = '#fff3e2';
  ctx.lineWidth = Math.max(1.5, w * 0.045); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  drawStar(ctx, 0, w * 0.05, w * 0.24);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  drawStar(ctx, 0, w * 0.05, w * 0.12);
  ctx.restore();
}

/** Roadside scenery sprite, anchored at its base centre (x, y), width `w`. */
export function drawScenery(ctx, sprite, x, y, w, t) {
  ctx.save();
  ctx.translate(x, y);
  if (sprite.type !== 'crane') {
    ctx.fillStyle = 'rgba(20,16,48,0.28)';
    ctx.beginPath();
    ctx.ellipse(w * 0.10, 2, w * 0.42, Math.max(2, w * 0.045), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const u = w / 100;
  if (sprite.type === 'palm') {
    const lean = ((sprite.lean || 0.5) - 0.5) * 26 * u;
    ctx.strokeStyle = '#7a4a2b';
    ctx.lineWidth = 9 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(lean * 0.4, -95 * u, lean, -175 * u);
    ctx.stroke();
    ctx.strokeStyle = '#2e8b57';
    ctx.lineWidth = 7 * u;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + i * 0.14);
      const sway = Math.sin(t * 1.4 + i + x * 0.01) * 5 * u;
      ctx.beginPath();
      ctx.moveTo(lean, -175 * u);
      ctx.quadraticCurveTo(
        lean + Math.cos(a) * 62 * u, -175 * u - Math.sin(a) * 48 * u,
        lean + Math.cos(a) * 104 * u, -150 * u - Math.sin(a) * 30 * u + sway,
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.arc(lean - 8 * u, -168 * u, 9 * u, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(lean + 9 * u, -166 * u, 8 * u, 0, Math.PI * 2); ctx.fill();
  } else if (sprite.type === 'lamp') {
    ctx.strokeStyle = '#2b2b45';
    ctx.lineWidth = 6 * u;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -150 * u); ctx.stroke();
    const glow = ctx.createRadialGradient(0, -158 * u, 2, 0, -158 * u, 42 * u);
    glow.addColorStop(0, 'rgba(255,209,102,0.85)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -158 * u, 42 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(0, -158 * u, 11 * u, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b2b45'; ctx.lineWidth = 4 * u; ctx.stroke();
  } else if (sprite.type === 'billboard') {
    ctx.fillStyle = '#3a3358';
    ctx.fillRect(-7 * u, -95 * u, 14 * u, 95 * u);
    const grad = ctx.createLinearGradient(0, -205 * u, 0, -95 * u);
    grad.addColorStop(0, '#2b2350');
    grad.addColorStop(1, '#4b2fb8');
    ctx.fillStyle = grad;
    roundRect(ctx, -105 * u, -208 * u, 210 * u, 112 * u, 14 * u); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5 * u; ctx.stroke();
    ctx.fillStyle = '#ffd166';
    drawStar(ctx, -72 * u, -152 * u, 17 * u);
    ctx.fillStyle = '#fff3e2';
    ctx.font = `900 italic ${Math.round(40 * u)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sprite.word || 'DUSKLINE', 14 * u, -152 * u);
  } else if (sprite.type === 'crates') {
    const colors = ['#c97b3f', '#00b4a2', '#ff9f1c'];
    ctx.fillStyle = colors[sprite.variant % 3];
    roundRect(ctx, -42 * u, -58 * u, 84 * u, 58 * u, 6 * u); ctx.fill();
    ctx.fillStyle = colors[(sprite.variant + 1) % 3];
    roundRect(ctx, -30 * u, -104 * u, 62 * u, 48 * u, 6 * u); ctx.fill();
    ctx.strokeStyle = 'rgba(29,27,54,0.35)'; ctx.lineWidth = 4 * u;
    ctx.strokeRect(-42 * u, -58 * u, 84 * u, 58 * u);
    ctx.strokeRect(-30 * u, -104 * u, 62 * u, 48 * u);
  } else if (sprite.type === 'buoys') {
    const colors = ['#ff5a4e', '#ffd166', '#7ef0d4'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = colors[(sprite.variant + i) % 3];
      ctx.beginPath(); ctx.arc((i - 1) * 34 * u, -22 * u - (i === 1 ? 20 * u : 0), 24 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3e2';
      ctx.fillRect((i - 1) * 34 * u - 24 * u, -28 * u - (i === 1 ? 20 * u : 0), 48 * u, 10 * u);
    }
  } else if (sprite.type === 'flags') {
    ctx.strokeStyle = '#fff3e2';
    ctx.lineWidth = 5 * u;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -185 * u); ctx.stroke();
    const colors = ['#ff5a4e', '#ffd166', '#00b4a2', '#7c5cff'];
    for (let i = 0; i < 3; i++) {
      const wave = Math.sin(t * 5 + i * 1.4 + x * 0.02) * 7 * u;
      ctx.fillStyle = colors[(sprite.variant + i) % 4];
      ctx.beginPath();
      ctx.moveTo(0, -182 * u + i * 34 * u);
      ctx.quadraticCurveTo(34 * u, -176 * u + i * 34 * u + wave, 62 * u, -166 * u + i * 34 * u + wave);
      ctx.quadraticCurveTo(32 * u, -158 * u + i * 34 * u, 0, -154 * u + i * 34 * u);
      ctx.closePath(); ctx.fill();
    }
  } else if (sprite.type === 'crane') {
    ctx.strokeStyle = 'rgba(35,30,70,0.8)';
    ctx.lineWidth = 10 * u;
    ctx.beginPath();
    ctx.moveTo(-40 * u, 0); ctx.lineTo(-40 * u, -230 * u);
    ctx.moveTo(40 * u, 0); ctx.lineTo(40 * u, -230 * u);
    ctx.moveTo(-95 * u, -230 * u); ctx.lineTo(120 * u, -230 * u);
    ctx.moveTo(95 * u, -230 * u); ctx.lineTo(95 * u, -150 * u);
    ctx.stroke();
    ctx.fillStyle = 'rgba(35,30,70,0.8)';
    ctx.fillRect(72 * u, -150 * u, 46 * u, 34 * u);
  } else if (sprite.type === 'grandstand') {
    // Tiered harbour grandstand: crowd dots, coral canopy, banner.
    ctx.fillStyle = '#2b2350';
    ctx.fillRect(-150 * u, -118 * u, 300 * u, 118 * u);
    const crowd = ['#ff5a4e', '#ffd166', '#7ef0d4', '#fff3e2', '#7c5cff', '#ff9f1c'];
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 26; i++) {
        const cx = -138 * u + i * 11 * u + (row % 2) * 5 * u;
        const cy = -104 * u + row * 20 * u + Math.sin(t * 4 + i * 1.7 + row) * 2.2 * u;
        ctx.fillStyle = crowd[(i * 7 + row * 3) % crowd.length];
        ctx.beginPath(); ctx.arc(cx, cy, 4.6 * u, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.moveTo(-168 * u, -118 * u);
    ctx.quadraticCurveTo(0, -168 * u, 168 * u, -118 * u);
    ctx.lineTo(150 * u, -104 * u);
    ctx.quadraticCurveTo(0, -146 * u, -150 * u, -104 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 italic ${Math.round(25 * u)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SUNSET HARBOR', 0, -128 * u);
    ctx.strokeStyle = '#fff3e2';
    ctx.lineWidth = 4 * u;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 150 * u, 0);
      ctx.lineTo(side * 150 * u, -150 * u);
      ctx.stroke();
    }
  } else if (sprite.type === 'shortcutSign') {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-6 * u, -90 * u, 12 * u, 90 * u);
    ctx.fillStyle = '#00b4a2';
    roundRect(ctx, -88 * u, -168 * u, 176 * u, 76 * u, 12 * u); ctx.fill();
    ctx.strokeStyle = '#fff3e2'; ctx.lineWidth = 5 * u; ctx.stroke();
    ctx.fillStyle = '#fff3e2';
    ctx.font = `900 italic ${Math.round(31 * u)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SHORTCUT', 0, -142 * u);
    ctx.font = `900 ${Math.round(34 * u)}px Arial, sans-serif`;
    ctx.fillText('◀ PIER', 0, -108 * u);
  }
  ctx.restore();
}

/** The start/finish gantry spanning the road: posts, banner, checkered trim, lights. */
export function drawGantry(ctx, x, y, roadHalfWidth, t, lights) {
  const postH = roadHalfWidth * 0.92;
  const topY = y - postH;
  ctx.save();
  for (const side of [-1, 1]) {
    const px = x + side * roadHalfWidth * 1.08;
    ctx.fillStyle = '#2b2350';
    ctx.fillRect(px - roadHalfWidth * 0.035, topY, roadHalfWidth * 0.07, postH);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(px, topY - roadHalfWidth * 0.02, roadHalfWidth * 0.045, 0, Math.PI * 2); ctx.fill();
  }
  const bannerW = roadHalfWidth * 2.3;
  const bannerH = roadHalfWidth * 0.34;
  const grad = ctx.createLinearGradient(0, topY - bannerH, 0, topY);
  grad.addColorStop(0, '#3a2a72');
  grad.addColorStop(1, '#241b4d');
  ctx.fillStyle = grad;
  roundRect(ctx, x - bannerW / 2, topY - bannerH, bannerW, bannerH, bannerH * 0.16); ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = Math.max(2, roadHalfWidth * 0.012); ctx.stroke();
  // Checkered trim along the banner's lower edge.
  const sq = bannerH * 0.20;
  for (let i = 0; i < Math.floor(bannerW / sq); i++) {
    ctx.fillStyle = i % 2 ? '#1d1b36' : '#fff3e2';
    ctx.fillRect(x - bannerW / 2 + i * sq, topY - sq, sq, sq);
  }
  ctx.fillStyle = '#fff3e2';
  ctx.font = `900 italic ${Math.round(bannerH * 0.42)}px Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('DUSKLINE GP', x, topY - bannerH * 0.62);
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 ${Math.round(bannerH * 0.20)}px Arial, sans-serif`;
  ctx.fillText('★ START / FINISH ★', x, topY - bannerH * 0.30);
  // Countdown lights hanging under the banner.
  if (lights !== null && lights !== undefined) {
    for (let i = 0; i < 3; i++) {
      const lx = x + (i - 1) * bannerH * 0.55;
      const ly = topY + bannerH * 0.30;
      const on = lights === 'go' ? false : i < lights;
      ctx.fillStyle = '#1d1b36';
      ctx.beginPath(); ctx.arc(lx, ly, bannerH * 0.21, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = lights === 'go' ? '#3ddc84' : on ? '#ff5a4e' : '#4a4568';
      ctx.beginPath(); ctx.arc(lx, ly, bannerH * 0.155, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
