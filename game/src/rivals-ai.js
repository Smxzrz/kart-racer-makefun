// Rival brains: racing lines that hug curve apexes, gentle rubber-banding so the
// pack stays in sight, item use on a timer, and spins that cost real places.
import { MAX_SPEED, BOOST_SPEED, clamp } from './config.js';
import { findSegment } from './track.js';
import { rollItem, useItem } from './items.js';
import { computeStandings } from './race.js';

export function updateRivals(state, dt, events) {
  const standings = computeStandings(state);
  for (const rival of state.rivals) {
    rival.bumpCooldown = Math.max(0, rival.bumpCooldown - dt);
    const ahead = findSegment(state.track, rival.progress + 2600);
    const curveSlow = 1 - Math.min(0.26, Math.abs(ahead.curve) * 0.038);

    // Rubber band: rivals far ahead ease off a touch, rivals behind hurry.
    const gap = rival.progress - state.player.progress;
    const rubber = clamp(1 - gap / 55000, 0.94, 1.07);
    let target = MAX_SPEED * rival.skill * curveSlow * rubber;
    if (rival.boostTimer > 0) target = BOOST_SPEED * 0.97;
    if (rival.spinTimer > 0) target = MAX_SPEED * 0.12;
    if (rival.finished) target = MAX_SPEED * 0.45;
    const rate = rival.speed < target ? 2950 + (7 - rival.index) * 110 : 5200;
    rival.speed += clamp(target - rival.speed, -rate * dt, rate * dt);
    rival.progress += rival.speed * dt;

    // Racing line: apex on the inside of the coming curve, plus personal lane bias
    // and a lazy weave so the pack never looks like a train.
    const apex = clamp(-ahead.curve * 0.13, -0.62, 0.62);
    let targetX = apex + rival.laneBias * 0.55 + Math.sin(state.time * 0.6 + rival.wobblePhase) * 0.14;
    targetX = avoidHazards(state, rival, targetX);
    const steerSpeed = rival.spinTimer > 0 ? 0.2 : 1.15;
    rival.x += clamp(targetX - rival.x, -steerSpeed * dt, steerSpeed * dt);
    rival.x = clamp(rival.x, -0.92, 0.92);
    rival.steerVisual = clamp((targetX - rival.x) * 1.6, -1, 1);

    updateRivalItems(state, rival, standings, dt, events);
    collectRivalPickups(state, rival, standings);
  }
}

function avoidHazards(state, rival, targetX) {
  for (const slick of state.slicks) {
    const dz = slick.progress - rival.progress;
    if (slick.owner !== rival && dz > 0 && dz < 3200 && Math.abs(slick.x - rival.x) < 0.5) {
      return clamp(slick.x + (rival.x <= slick.x ? -0.75 : 0.75), -0.9, 0.9);
    }
  }
  for (const other of state.karts) {
    if (other === rival) continue;
    const dz = other.progress - rival.progress;
    if (dz > 0 && dz < 900 && Math.abs(other.x - rival.x) < 0.42) {
      return clamp(other.x + (rival.x <= other.x ? -0.7 : 0.7), -0.9, 0.9);
    }
  }
  return targetX;
}

function collectRivalPickups(state, rival, standings) {
  if (rival.item || rival.finished) return;
  const segment = findSegment(state.track, rival.progress);
  for (const box of segment.itemBoxes) {
    if (!box.taken && Math.abs(rival.x - box.x) < 0.36) {
      box.taken = true;
      box.respawn = 9;
      rival.item = rollItem(standings.indexOf(rival) + 1);
      rival.itemTimer = 2.5 + Math.random() * 4;
      return;
    }
  }
  for (const pad of segment.boostPads) {
    if (Math.abs(rival.x - pad.x) < 0.44) rival.boostTimer = Math.max(rival.boostTimer, 1.0);
  }
}

function updateRivalItems(state, rival, standings, dt, events) {
  if (!rival.item || rival.finished || rival.spinTimer > 0) return;
  rival.itemTimer -= dt;
  if (rival.itemTimer > 0) return;
  const position = standings.indexOf(rival) + 1;
  // Save the buoy until someone is actually ahead within range; burn boosts on straights.
  if (rival.item.id === 'buoy') {
    const someoneAhead = standings.slice(0, position - 1)
      .some((k) => k.progress - rival.progress < 26000);
    if (!someoneAhead) { rival.itemTimer = 1.5; return; }
  }
  if (rival.item.id === 'chili' && Math.abs(findSegment(state.track, rival.progress).curve) > 3.6) {
    rival.itemTimer = 1;
    return;
  }
  useItem(state, rival, events);
}
