// Screenshot scenes (?shot=grid|drift|finish|results): each stages the real race
// state at a telling moment — the grid under the gantry, a drift with item crates
// ahead, crossing the line first, and the podium — then freezes it for the camera.
import { TOTAL_LAPS } from './config.js';
import { ITEMS } from './items.js';
import { updatePlayerStanding, showBanner } from './race.js';

function placePack(state, playerProgress, offsets) {
  state.player.progress = playerProgress;
  state.rivals.forEach((rival, i) => {
    rival.progress = playerProgress + (offsets[i] ?? -3000 - i * 1600);
  });
}

function seedConfetti(state, count, colors) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      kind: 'confetti',
      x: 0.12 + (i * 0.618) % 0.76,
      y: 0.06 + ((i * 37) % 40) / 100,
      vx: ((i * 53) % 40 - 20) / 900,
      vy: 0.05 + ((i * 29) % 30) / 600,
      rot: i * 1.3,
      color: colors[i % colors.length],
      born: state.time - (i % 10) / 18,
      life: 3.4,
    });
  }
}

export function stageShot(name, state) {
  const trackLength = state.track.trackLength;
  state.time = 12.4;
  state.showHowTo = false;

  if (name === 'drift') {
    // Lap 2, third place, mid-drift through the palm esses with crates ahead.
    state.mode = 'racing';
    state.raceTime = 20.6;
    state.bestLap = 13.8;
    const base = trackLength + trackLength * 0.562;
    placePack(state, base, [5200, 2600, -1500, -3400, -5600, -8200, -11000]);
    state.player.x = -0.42;
    state.player.speed = 10200;
    state.player.boostTimer = 0;
    state.player.item = ITEMS.chili;
    state.drift = { active: true, dir: -1, charge: 1.72, tier: 2 };
    state.rivals[0].x = 0.05;
    state.rivals[1].x = 0.52;
    state.rivals[2].x = -0.55;
    state.rivals.forEach((r) => { r.speed = 9400; });
    state.rivals[1].shieldTimer = 6;
    state.projectiles.push({
      progress: base + 2180, x: 0.40, owner: state.player, age: 0.4, spin: 2.2,
    });
    showBanner(state, '', '', 0);
    state.banner = null;
    state.floaters.push({ text: 'PIER SHORTCUT!', color: '#7ef0d4', born: state.time - 0.25, x: 0.5, y: 0.30 });
    for (let i = 0; i < 42; i++) {
      const side = i % 2 ? 1 : -1;
      state.particles.push({
        kind: 'spark', x: 640 + side * (120 + (i * 37) % 90), y: 648 - (i * 53) % 70,
        vx: side * 120, vy: -80, color: i % 3 ? '#ff9f1c' : '#ffd166',
        born: state.time - (i % 9) / 30, life: 0.5, size: 3 + (i % 4),
      });
    }
  } else if (name === 'finish') {
    // Crossing the line first at the end of lap 3, confetti in the air.
    state.mode = 'finished';
    state.raceTime = 41.3;
    state.bestLap = 13.5;
    const line = TOTAL_LAPS * trackLength;
    placePack(state, line - 760, [-1120, -4800, -7400, -10700, -14400, -18800, -23700]);
    state.player.x = -0.08;
    state.player.speed = 11800;
    state.player.boostTimer = 1.2;
    state.player.finished = true;
    state.player.finishTime = 41.3;
    state.finishPlace = 1;
    state.rivals[0].x = 0.66;
    state.rivals[0].boostTimer = 0.8;
    state.rivals.forEach((r) => { r.speed = 9600; });
    seedConfetti(state, 150, ['#ff5a4e', '#ffd166', '#7ef0d4', '#7c5cff', '#fff3e2']);
  } else if (name === 'results') {
    state.mode = 'results';
    state.raceTime = 41.3;
    state.bestLap = 13.5;
    const line = TOTAL_LAPS * trackLength;
    placePack(state, line + 900, [-2400, -5200, -8100, -11800, -15600, -20100, -25200]);
    state.player.finished = true;
    state.player.finishTime = 41.3;
    state.finishPlace = 1;
    state.rivals[0].finished = true;
    state.rivals[0].finishTime = 42.0;
    state.rivals[1].finished = true;
    state.rivals[1].finishTime = 43.4;
    state.player.x = -0.1;
    state.player.speed = 5200;
    seedConfetti(state, 70, ['#ff5a4e', '#ffd166', '#7ef0d4', '#7c5cff', '#fff3e2']);
  } else {
    // Cover: the full grid under the gantry at GO, item crates down the straight.
    state.mode = 'countdown';
    state.countdown = 0.45; // the GO! beat, lights green
    state.raceTime = 0;
    state.player.speed = 2600;
    state.player.boostTimer = 0.9;
    state.player.x = 0.04;
    state.rivals.forEach((r) => { r.speed = 2400; r.boostTimer = 0.7; });
    for (let i = 0; i < 26; i++) {
      state.particles.push({
        kind: 'spark', x: 470 + (i * 61) % 340, y: 668 - (i * 37) % 26,
        vx: ((i * 43) % 90) - 45, vy: -26 - (i % 5) * 9,
        color: 'rgba(255,243,226,0.75)', born: state.time - (i % 8) / 24,
        life: 0.7, size: 4 + (i % 5),
      });
    }
  }
  updatePlayerStanding(state);
  state.lastPosition = state.position;
  state.positionFlash = 0;
  return state;
}
