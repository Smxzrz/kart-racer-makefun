// The Sunset Harbor circuit: segment-built curves and hills, a start/finish gantry,
// painted grid slots, item-box rows, boost pads and a wooden pier shortcut over the sea.
import { SEGMENT_LENGTH, seededRandom } from './config.js';

const BILLBOARD_WORDS = ['DUSKLINE', 'HARBOR GP', 'CHILI!', 'GO GO GO', 'PIER 9', 'SUNSET', 'DRIFT!', 'LAP IT'];

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { y: lastY(segments), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
    sprites: [],
    itemBoxes: [],
    boostPads: [],
    shortcut: false,
    startLine: false,
    gridSlot: false,
    fog: 0,
    clip: 0,
    looped: false,
  });
}

function addRoad(segments, enter, hold, leave, curve, dy) {
  const startY = lastY(segments);
  const endY = startY + dy * SEGMENT_LENGTH;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    const t = n / enter;
    addSegment(segments, curve * t, startY + (endY - startY) * (t * t * (3 - 2 * t)) * (enter / total));
  }
  for (let n = 0; n < hold; n++) {
    const t = (enter + n) / total;
    addSegment(segments, curve, startY + (endY - startY) * (t * t * (3 - 2 * t)));
  }
  for (let n = 0; n < leave; n++) {
    const t = (enter + hold + n) / total;
    addSegment(segments, curve * (1 - n / leave), startY + (endY - startY) * (t * t * (3 - 2 * t)));
  }
}

const straight = (s, n) => addRoad(s, n, n, n, 0, 0);
const curveRoad = (s, n, curve, dy = 0) => addRoad(s, n, n, n, curve, dy);
const hill = (s, n, dy) => addRoad(s, n, n, n, 0, dy);

/** Build the whole circuit and decorate it. Returns segments plus derived race data. */
export function buildSunsetHarborTrack() {
  const segments = [];
  straight(segments, 14);            // harbor start straight, gantry at segment 0
  curveRoad(segments, 16, 2.2, 6);  // gentle right, climbing past the lighthouse
  hill(segments, 12, 14);            // crest with a sea view
  curveRoad(segments, 18, -4.6, -8); // the Lighthouse Hairpin — drift country
  straight(segments, 8);
  curveRoad(segments, 14, 3.4, 4);  // palm esses, first half
  curveRoad(segments, 14, -3.4, -4); // palm esses, second half
  hill(segments, 14, 18);            // up to the cliff terrace
  curveRoad(segments, 20, -2.6, -6); // long left sweeper — pier shortcut on the sea side
  straight(segments, 10);
  curveRoad(segments, 12, 5.0, -10); // tight right dropping to the marina
  curveRoad(segments, 10, -5.0, 0);  // marina chicane
  hill(segments, 12, -16);           // downhill charge
  curveRoad(segments, 16, 3.0, 8);   // final bend onto the promenade
  // Bring the road home to y = 0 so the loop is seamless.
  const remainingY = -lastY(segments) / SEGMENT_LENGTH;
  addRoad(segments, 12, 12, 12, -1.4, remainingY);

  const trackLength = segments.length * SEGMENT_LENGTH;
  decorateTrack(segments);
  placeRaceFeatures(segments);
  return {
    segments,
    trackLength,
    minimapPoints: buildMinimapPoints(segments),
    shortcutRange: findShortcutRange(segments),
  };
}

function decorateTrack(segments) {
  const rand = seededRandom(20261223);
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    // Sea side (left): lamps, buoys and the odd rock. Promenade side (right): palms.
    if (i % 6 === 0) seg.sprites.push({ type: 'lamp', offset: -1.45, scale: 1 });
    if (i % 6 === 3) seg.sprites.push({ type: 'lamp', offset: 1.45, scale: 1 });
    if (i % 4 === 1) seg.sprites.push({ type: 'palm', offset: 1.9 + rand() * 1.1, scale: 0.9 + rand() * 0.5, lean: rand() });
    if (i % 9 === 4) seg.sprites.push({ type: 'palm', offset: -2.1 - rand() * 0.7, scale: 0.8 + rand() * 0.4, lean: rand() });
    if (i % 11 === 5) seg.sprites.push({ type: 'crates', offset: 1.65, scale: 0.8 + rand() * 0.4, variant: Math.floor(rand() * 3) });
    if (i % 13 === 7) seg.sprites.push({ type: 'buoys', offset: -2.15, scale: 0.9, variant: Math.floor(rand() * 3) });
    if (i % 17 === 8) seg.sprites.push({ type: 'flags', offset: 1.55, scale: 1, variant: Math.floor(rand() * 4) });
    if (i % 37 === 18) {
      seg.sprites.push({ type: 'billboard', offset: i % 74 < 37 ? 3.0 : -3.0, scale: 1.15, word: BILLBOARD_WORDS[Math.floor(i / 37) % BILLBOARD_WORDS.length] });
    }
    if (i % 53 === 30) seg.sprites.push({ type: 'crane', offset: -4.6, scale: 2.6 });
    if (i % 89 === 44) seg.sprites.push({ type: 'grandstand', offset: 3.7, scale: 1 });
  }
}

function placeRaceFeatures(segments) {
  const total = segments.length;
  const at = (fraction) => segments[Math.floor(fraction * total) % total];

  // Start/finish line and the painted grid behind it (the loop's last segments).
  segments[0].startLine = true;
  segments[1].startLine = true;
  for (let i = 0; i < 22; i++) segments[(total - 1 - i + total) % total].gridSlot = i % 5 < 3;

  // Four item-box rows a lap: five glowing crates across the road.
  for (const fraction of [0.045, 0.34, 0.60, 0.86]) {
    const seg = at(fraction);
    seg.itemBoxes = [-0.78, -0.39, 0, 0.39, 0.78].map((x) => ({ x, taken: false, respawn: 0 }));
  }
  // Boost pads reward the brave line through three fast sections.
  for (const [fraction, xs] of [[0.20, [-0.45, 0.45]], [0.50, [0]], [0.74, [-0.5, 0.5]], [0.95, [0]]]) {
    at(fraction).boostPads = xs.map((x) => ({ x }));
    at(fraction + 0.004).boostPads = xs.map((x) => ({ x }));
  }
  // The pier shortcut: a plank deck over the sea on the long left sweeper.
  const start = Math.floor(0.545 * total);
  const end = Math.floor(0.625 * total);
  for (let i = start; i <= end; i++) segments[i].shortcut = true;
  segments[start].sprites.push({ type: 'shortcutSign', offset: -1.7, scale: 1.3 });
}

function findShortcutRange(segments) {
  const idx = segments.filter((s) => s.shortcut).map((s) => s.index);
  return { start: Math.min(...idx), end: Math.max(...idx) };
}

/** Stylised circuit outline for the minimap: a harbour loop sampled by arc length,
 *  so a kart's progress fraction maps straight onto a point on the line. */
function buildMinimapPoints(segments) {
  const control = [
    [0.50, 0.94], [0.74, 0.90], [0.88, 0.74], [0.83, 0.54], [0.94, 0.36],
    [0.80, 0.16], [0.56, 0.07], [0.35, 0.18], [0.16, 0.11], [0.07, 0.30],
    [0.22, 0.46], [0.11, 0.65], [0.25, 0.81], [0.38, 0.87],
  ];
  const sampled = [];
  const n = control.length;
  for (let i = 0; i < n; i++) {
    const p0 = control[(i - 1 + n) % n];
    const p1 = control[i];
    const p2 = control[(i + 1) % n];
    const p3 = control[(i + 2) % n];
    for (let j = 0; j < 16; j++) {
      const t = j / 16;
      const t2 = t * t;
      const t3 = t2 * t;
      sampled.push({
        x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t
          + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
          + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t
          + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
          + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  return sampled.map((p, i) => ({
    x: p.x,
    y: p.y,
    index: Math.floor(i / sampled.length * segments.length),
  }));
}

export function findSegment(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return track.segments[(idx + n) % n];
}

export function segmentPercent(z) {
  return ((z % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
}
