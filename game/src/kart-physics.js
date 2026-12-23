// Player kart physics: acceleration, centrifugal drift through curves, the
// hold-to-drift mini-turbo, offroad slowdown, the pier shortcut and kart bumps.
import { MAX_SPEED, BOOST_SPEED, OFFROAD_SPEED, clamp } from './config.js';
import { findSegment } from './track.js';
import { rollItem } from './items.js';
import { addFloater } from './race.js';

const ACCEL = 3050;
const BRAKE = 7200;
const DECEL = 1500;
const CENTRIFUGAL = 0.17;

/** Advance the player kart one step. `input` is { steer, gas, brake, drift }. */
export function updatePlayerKart(state, input, dt, events) {
  const player = state.player;
  const segment = findSegment(state.track, player.progress);
  const speedPct = clamp(player.speed / MAX_SPEED, 0, 1.35);
  const onRoad = Math.abs(player.x) <= 1;
  state.onShortcut = segment.shortcut && player.x < -1.02 && player.x > -2.05;
  state.offroad = !onRoad && !state.onShortcut;

  updateDrift(state, input, dt, speedPct, events);

  // Steering: smoothed so taps nudge and holds commit; stronger at speed,
  // sharper while drifting, and drifting grips against the centrifugal push.
  player.steerSmooth = (player.steerSmooth || 0)
    + (input.steer - (player.steerSmooth || 0)) * Math.min(1, dt * 11);
  const steerRate = (0.55 + speedPct * 1.55) * (state.drift.active ? 1.45 : 1);
  if (player.spinTimer <= 0) {
    player.x += player.steerSmooth * steerRate * dt;
    const grip = state.drift.active ? 0.55 : 1;
    player.x -= segment.curve * CENTRIFUGAL * grip * speedPct * speedPct * dt * 2.4;
  }
  player.x = clamp(player.x, -2.45, 2.45);
  player.steerVisual += ((state.drift.active ? state.drift.dir * 1.6 : input.steer) - player.steerVisual) * Math.min(1, dt * 10);

  // Longitudinal speed toward the current limit (boost > road > shortcut > offroad).
  let limit = MAX_SPEED;
  if (player.boostTimer > 0) limit = BOOST_SPEED;
  else if (state.onShortcut) limit = MAX_SPEED * 1.12;
  else if (state.offroad) limit = OFFROAD_SPEED;
  if (player.spinTimer > 0) {
    player.speed = Math.max(0, player.speed - BRAKE * 0.8 * dt);
  } else if (input.brake) {
    player.speed -= BRAKE * dt;
  } else if (player.speed > limit) {
    // Boost bleed-off: no throttle help while above the current limit.
    player.speed = Math.max(limit, player.speed - 4300 * dt);
  } else if (input.gas) {
    player.speed = Math.min(limit, player.speed + ACCEL * (player.boostTimer > 0 ? 1.7 : 1) * dt);
  } else {
    player.speed -= DECEL * dt;
  }
  player.speed = clamp(player.speed, input.brake ? -1600 : 0, BOOST_SPEED * 1.05);
  player.progress += player.speed * dt;

  collectTrackPickups(state, segment, events);
  bumpRivals(state, dt, events);
  bumpScenery(state, segment, events);

  if (state.onShortcut && state.shortcutAnnouncedLap !== state.lap && player.speed > MAX_SPEED * 0.5) {
    state.shortcutAnnouncedLap = state.lap;
    addFloater(state, 'PIER SHORTCUT!', '#7ef0d4', 0.5, 0.34);
    events.push('shortcut');
  }
  if (state.offroad && player.speed > OFFROAD_SPEED * 0.7) state.shake = Math.max(state.shake, 0.25);
}

function updateDrift(state, input, dt, speedPct, events) {
  const drift = state.drift;
  const player = state.player;
  const canDrift = input.drift && input.steer !== 0 && speedPct > 0.52
    && Math.abs(player.x) <= 1.15 && player.spinTimer <= 0;
  if (canDrift && !drift.active) {
    drift.active = true;
    drift.dir = Math.sign(input.steer);
    drift.charge = 0;
    events.push('driftStart');
  }
  if (drift.active) {
    if (!input.drift || speedPct < 0.35 || player.spinTimer > 0) {
      // Release: cash the charge in as a mini-turbo. Blue first, then orange.
      if (drift.charge >= 1.55) {
        player.boostTimer = Math.max(player.boostTimer, 1.15);
        addFloater(state, 'ORANGE MINI-TURBO!', '#ff9f1c', 0.5, 0.58);
        events.push('driftBoostBig');
      } else if (drift.charge >= 0.65) {
        player.boostTimer = Math.max(player.boostTimer, 0.65);
        addFloater(state, 'MINI-TURBO!', '#7ef0d4', 0.5, 0.58);
        events.push('driftBoost');
      }
      drift.active = false;
      drift.charge = 0;
      drift.tier = 0;
    } else {
      drift.charge += dt * (1.12 + Math.abs(input.steer) * 0.3);
      drift.tier = drift.charge >= 1.55 ? 2 : drift.charge >= 0.65 ? 1 : 0;
      player.speed -= 260 * dt; // a little scrub, repaid on release
    }
  }
}

function collectTrackPickups(state, segment, events) {
  const player = state.player;
  for (const box of segment.itemBoxes) {
    if (box.taken || player.item || player.itemRoulette > 0) continue;
    if (Math.abs(player.x - box.x) < 0.36) {
      box.taken = true;
      box.respawn = 9;
      player.itemRoulette = 0.7;
      events.push('itemPickup');
      addFloater(state, 'ITEM!', '#ffd166', 0.5, 0.62);
    }
  }
  if (state.padCooldown <= 0) {
    for (const pad of segment.boostPads) {
      if (Math.abs(player.x - pad.x) < 0.44 && player.speed > 2000) {
        player.boostTimer = Math.max(player.boostTimer, 1.15);
        state.padCooldown = 1.2;
        events.push('padBoost');
        addFloater(state, 'BOOST PAD!', '#a0e7ff', 0.5, 0.6);
      }
    }
  }
}

/** Finish the item roulette once its timer runs out. */
export function updateItemRoulette(state, dt, events) {
  const player = state.player;
  if (player.itemRoulette > 0) {
    player.itemRoulette -= dt;
    if (player.itemRoulette <= 0 && !player.item) {
      player.item = rollItem(state.position);
      events.push('itemReady');
    }
  }
  for (const seg of state.track.segments) {
    for (const box of seg.itemBoxes) {
      if (box.taken) {
        box.respawn -= dt;
        if (box.respawn <= 0) box.taken = false;
      }
    }
  }
}

function bumpRivals(state, dt, events) {
  const player = state.player;
  player.bumpCooldown = Math.max(0, player.bumpCooldown - dt);
  for (const rival of state.rivals) {
    const dz = rival.progress - player.progress;
    if (Math.abs(dz) < 620 && Math.abs(rival.x - player.x) < 0.4) {
      const push = player.x < rival.x ? -1 : 1;
      player.x += push * dt * 2.2;
      rival.x -= push * dt * 1.4;
      if (player.speed > rival.speed) player.speed = Math.max(rival.speed * 0.94, player.speed - 1400 * dt);
      if (player.bumpCooldown <= 0 && Math.abs(player.speed) > 2500) {
        player.bumpCooldown = 0.7;
        state.shake = Math.max(state.shake, 0.45);
        events.push('bump');
      }
    }
  }
}

/** Palms, lamps, crates and billboards are solid: clip one and you scrub speed. */
function bumpScenery(state, segment, events) {
  const player = state.player;
  if (Math.abs(player.x) <= 1.05 || player.bumpCooldown > 0) return;
  for (const sprite of segment.sprites) {
    if (sprite.type === 'flags' || sprite.type === 'buoys' || sprite.type === 'crane') continue;
    if (Math.abs(player.x - sprite.offset) < 0.30 && Math.abs(player.speed) > 1800) {
      player.x += player.x < sprite.offset ? -0.34 : 0.34;
      player.speed *= 0.52;
      player.bumpCooldown = 0.8;
      state.shake = Math.max(state.shake, 0.7);
      events.push('bump');
      addFloater(state, 'OUCH!', '#ff5a4e', 0.5, 0.4);
      return;
    }
  }
}
