// Items: position-weighted roulette so trailing karts get comebacks, leaders get defence.
// Chili Boost, Bubble Shield, Ink Slick and the homing Boomerang Buoy — all original.
import { clamp } from './config.js';

export const ITEMS = {
  chili:  { id: 'chili',  name: 'CHILI BOOST',    hint: 'E — burn rubber',   color: '#ff5a4e' },
  bubble: { id: 'bubble', name: 'BUBBLE SHIELD',  hint: 'E — block one hit', color: '#7ef0d4' },
  ink:    { id: 'ink',    name: 'INK SLICK',      hint: 'E — drop behind',   color: '#3a3f6e' },
  buoy:   { id: 'buoy',   name: 'BOOMERANG BUOY', hint: 'E — hunt ahead',    color: '#ffd166' },
  tailwind: { id: 'tailwind', name: 'TAILWIND',   hint: 'E — comeback gust', color: '#a0e7ff' },
};

/** Roll an item for a kart in `position` (1 = leading). Behind = stronger. */
export function rollItem(position, rand = Math.random) {
  const behind = clamp((position - 1) / 7, 0, 1); // 0 leader … 1 last
  const table = [
    ['chili', 30],
    ['bubble', 26 - behind * 14],
    ['ink', 24 - behind * 16],
    ['buoy', 8 + behind * 26],
    ['tailwind', behind * behind * 30],
  ];
  const total = table.reduce((sum, [, w]) => sum + Math.max(w, 0), 0);
  let roll = rand() * total;
  for (const [id, weight] of table) {
    roll -= Math.max(weight, 0);
    if (roll <= 0) return ITEMS[id];
  }
  return ITEMS.chili;
}

/**
 * Use `kart`'s held item inside `state`. Pushes event strings ('boost', 'shield',
 * 'slick', 'buoy', 'tailwind') the caller turns into sound and floating text.
 */
export function useItem(state, kart, events) {
  const item = kart.item;
  if (!item || kart.spinTimer > 0) return false;
  kart.item = null;
  if (item.id === 'chili') {
    kart.boostTimer = Math.max(kart.boostTimer, 1.7);
    events.push('boost');
  } else if (item.id === 'tailwind') {
    kart.boostTimer = Math.max(kart.boostTimer, 2.9);
    kart.ghostTimer = 2.9;
    events.push('tailwind');
  } else if (item.id === 'bubble') {
    kart.shieldTimer = 12;
    events.push('shield');
  } else if (item.id === 'ink') {
    state.slicks.push({ progress: kart.progress - 700, x: kart.x, owner: kart, age: 0 });
    events.push('slick');
  } else if (item.id === 'buoy') {
    state.projectiles.push({
      progress: kart.progress + 500, x: kart.x, owner: kart, age: 0, spin: 0,
    });
    events.push('buoy');
  }
  return true;
}

/** Advance slicks and homing buoys; apply spins (or shield blocks) on contact. */
export function updateItemsInFlight(state, dt, events) {
  for (const slick of state.slicks) slick.age += dt;
  state.slicks = state.slicks.filter((s) => s.age < 25);

  const karts = [state.player, ...state.rivals];
  for (const kart of karts) {
    if (kart.spinTimer > 0 || kart.finished) continue;
    for (const slick of state.slicks) {
      if (slick.owner === kart || slick.age < 0.6) continue;
      if (Math.abs(kart.progress - slick.progress) < 320 && Math.abs(kart.x - slick.x) < 0.34) {
        hitKart(kart, events, 'ink');
        slick.age = 99;
      }
    }
  }

  for (const buoy of state.projectiles) {
    buoy.age += dt;
    buoy.spin += dt * 14;
    // Hunt the nearest kart ahead of the owner, steering toward its lane.
    const targets = karts
      .filter((k) => k !== buoy.owner && !k.finished && k.progress > buoy.progress - 200)
      .sort((a, b) => a.progress - b.progress);
    const target = targets[0];
    if (target) buoy.x += clamp(target.x - buoy.x, -dt * 3.1, dt * 3.1);
    buoy.progress += (9800 + 5200) * dt;
    if (target && buoy.progress >= target.progress - 260 && Math.abs(buoy.x - target.x) < 0.55) {
      hitKart(target, events, 'buoy');
      buoy.age = 99;
    }
    if (buoy.age > 6) buoy.age = 99;
  }
  state.projectiles = state.projectiles.filter((p) => p.age < 90);
}

/** Spin a kart exactly once, unless its bubble shield pops instead. */
export function hitKart(kart, events, cause) {
  if (kart.spinTimer > 0 || kart.ghostTimer > 0) return;
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    events.push(kart.isPlayer ? 'shieldPop' : 'rivalShieldPop');
    return;
  }
  kart.spinTimer = 1.5;
  kart.boostTimer = 0;
  events.push(kart.isPlayer ? 'playerSpin' : 'rivalSpin');
  kart.lastHitBy = cause;
}

/** Draw a readable item icon centred at (x, y) inside a box of `size`. */
export function drawItemIcon(ctx, itemId, x, y, size, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 64;
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  if (itemId === 'chili') {
    ctx.rotate(-0.5 + Math.sin(t * 6) * 0.05);
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.moveTo(-6, -20);
    ctx.quadraticCurveTo(22, -14, 20, 8);
    ctx.quadraticCurveTo(18, 26, -2, 30);
    ctx.quadraticCurveTo(10, 12, 2, -2);
    ctx.quadraticCurveTo(-4, -12, -6, -20);
    ctx.fill();
    ctx.fillStyle = '#3f9d63';
    ctx.beginPath();
    ctx.moveTo(-8, -18);
    ctx.quadraticCurveTo(-2, -30, 10, -28);
    ctx.quadraticCurveTo(2, -20, 4, -14);
    ctx.quadraticCurveTo(-4, -12, -8, -18);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(8, 2, 4, 11, 0.4, 0, Math.PI * 2); ctx.fill();
  } else if (itemId === 'bubble') {
    const grad = ctx.createRadialGradient(-10, -12, 4, 0, 0, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.35, 'rgba(126,240,212,0.45)');
    grad.addColorStop(1, 'rgba(0,180,162,0.55)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#eafffb'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(-11, -14, 8, 5, -0.7, 0, Math.PI * 2); ctx.fill();
  } else if (itemId === 'ink') {
    ctx.fillStyle = '#26264a';
    ctx.beginPath();
    ctx.moveTo(-26, 12);
    ctx.quadraticCurveTo(-28, -4, -12, -6);
    ctx.quadraticCurveTo(-8, -22, 4, -16);
    ctx.quadraticCurveTo(20, -20, 22, -4);
    ctx.quadraticCurveTo(30, 8, 16, 14);
    ctx.quadraticCurveTo(0, 22, -26, 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,231,255,0.7)';
    ctx.beginPath(); ctx.ellipse(-8, -6, 9, 4, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(24, -18, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-24, -14, 3, 0, Math.PI * 2); ctx.fill();
  } else if (itemId === 'buoy') {
    ctx.rotate(t * 3);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ff5a4e';
    for (const a of [0.4, 2.5, 4.6]) {
      ctx.beginPath(); ctx.arc(0, 0, 19, a, a + 0.85); ctx.stroke();
    }
    ctx.fillStyle = '#fff3e2';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  } else if (itemId === 'tailwind') {
    ctx.strokeStyle = '#a0e7ff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (const [dy, len] of [[-16, 34], [0, 44], [16, 30]]) {
      ctx.beginPath();
      ctx.moveTo(-len / 2, dy);
      ctx.lineTo(len / 2 - 8, dy);
      ctx.quadraticCurveTo(len / 2 + 6, dy, len / 2, dy - 10);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(255,243,226,0.5)';
    ctx.font = '900 40px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
  }
  ctx.restore();
}
