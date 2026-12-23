// Race state: the starting grid, laps, positions and the finish. Physics lives in
// kart-physics.js, rival brains in rivals-ai.js, items in items.js.
import { RACERS, TOTAL_LAPS, clamp } from './config.js';

function makeKart(racer, index) {
  return {
    ...racer,
    index,
    isPlayer: index === 0,
    progress: 0,       // total distance raced; negative on the grid behind the line
    x: 0,              // lateral position, -1..1 is the road surface
    speed: 0,
    steerVisual: 0,
    boostTimer: 0,
    shieldTimer: 0,
    ghostTimer: 0,
    spinTimer: 0,
    item: null,
    itemRoulette: 0,   // seconds left of the item-slot spin
    finished: false,
    finishTime: null,
    lapTimes: [],
    lastLapAt: 0,
    bumpCooldown: 0,
    skill: 1,
    laneBias: 0,
    wobblePhase: index * 1.7,
    itemTimer: 6 + index * 2.3,
    lastHitBy: null,
  };
}

/** Fresh race: player at the back of a two-column grid, seven rivals ahead. */
export function createRace(track) {
  const karts = RACERS.map(makeKart);
  const player = karts[0];
  const rivals = karts.slice(1);
  // Grid order front-to-back; the player starts 8th and earns every place.
  const gridOrder = [1, 2, 3, 4, 5, 6, 7, 0];
  gridOrder.forEach((kartIndex, slot) => {
    const row = Math.floor(slot / 2);
    const kart = karts[kartIndex];
    kart.progress = -850 - row * 1320 - (kart.isPlayer ? 620 : 0);
    kart.x = slot % 2 === 0 ? -0.46 : 0.46;
    kart.gridSlot = slot;
  });
  const skills = [1, 0.992, 0.985, 0.978, 0.97, 0.962, 0.954, 0.946];
  rivals.forEach((rival, i) => {
    rival.skill = skills[i + 1];
    rival.laneBias = [-0.35, 0.3, -0.1, 0.45, -0.5, 0.15, 0][i];
  });

  return {
    track,
    mode: 'title', // title | countdown | racing | finished | results | paused
    previousMode: 'title',
    time: 0,           // wall-clock-ish animation time
    raceTime: 0,
    countdown: 3.6,
    countdownStage: 4,
    player,
    rivals,
    karts,
    position: 8,
    lap: 1,
    banner: null,      // { text, sub, until }
    slicks: [],
    projectiles: [],
    particles: [],
    floaters: [],      // floating texts { text, color, born, x, y }
    shake: 0,
    skyOffset: 0,
    hillOffset: 0,
    finishPlace: null,
    resultsAt: 0,
    bestLap: null,
    drift: { active: false, dir: 0, charge: 0, tier: 0 },
    offroad: false,
    onShortcut: false,
    shortcutAnnouncedLap: 0,
    padCooldown: 0,
    positionFlash: 0,
    lastPosition: 8,
  };
}

export function kartLap(state, kart) {
  return clamp(Math.floor(kart.progress / state.track.trackLength) + 1, 1, TOTAL_LAPS);
}

/** Standings best-first: finishers by time, then everyone else by distance. */
export function computeStandings(state) {
  return [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function updatePlayerStanding(state) {
  const standings = computeStandings(state);
  state.position = standings.indexOf(state.player) + 1;
  state.lap = kartLap(state, state.player);
  if (state.position !== state.lastPosition && state.mode === 'racing') {
    state.positionFlash = 0.9;
    state.lastPosition = state.position;
  }
  return standings;
}

/** Mark a kart finished once it covers the full race distance. */
export function checkFinish(state, kart, events) {
  const raceDistance = TOTAL_LAPS * state.track.trackLength;
  if (!kart.finished && kart.progress >= raceDistance) {
    kart.finished = true;
    kart.finishTime = state.raceTime;
    if (kart.isPlayer) {
      state.finishPlace = computeStandings(state).indexOf(kart) + 1;
      state.mode = 'finished';
      state.resultsAt = state.time + 3.2;
      events.push('finish');
    } else {
      events.push('rivalFinish');
    }
  }
}

export function showBanner(state, text, sub = '', seconds = 1.8) {
  state.banner = { text, sub, until: state.time + seconds, born: state.time };
}

export function addFloater(state, text, color = '#ffd166', x = 0.5, y = 0.42) {
  state.floaters.push({ text, color, born: state.time, x, y });
  if (state.floaters.length > 5) state.floaters.shift();
}
