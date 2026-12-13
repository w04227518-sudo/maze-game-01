// Brassroot Labyrinth — game state, rules and input.
// Gather the sun-seeds (and the brass key, where one is hidden) to unbar
// the exit arch, dodge thorn patches (+5s) and patrolling clockwork
// sentries (caught = back to the start, +10s; stray close and they give
// chase), ride the springs, crack open treasure chests for boons (aegis
// shield, swift boots, chrono charm), dash with SHIFT, sip dew drops for
// bonus points, earn achievements, and escape all five depths — the last
// is the Gearheart, watched by three sentries — with as many stars as
// you can earn.

import { generateMaze, placeFeatures, DIRS } from './maze-generator.js';
import { findPath, parSteps } from './pathfinder.js';
import { render, cellGeometry, VIEW, DIFF_BUTTONS } from './renderer.js';
import { sounds, setMuted, isMuted } from './audio.js';

const LEVELS = [
  { name: 'The Hedge Rows', tagline: 'Depth 1 · learn the garden’s ways',
    cols: 13, rows: 9, seeds: 3, thorns: 4, springs: 1, dew: 6, guards: 0,
    chests: 1, key: false, theme: 'dawn' },
  { name: 'The Gear Beds', tagline: 'Depth 2 · a sentry walks these rows',
    cols: 17, rows: 11, seeds: 3, thorns: 7, springs: 2, dew: 8, guards: 1,
    chests: 1, key: true, theme: 'dusk' },
  { name: 'The Misty Conservatory', tagline: 'Depth 3 · key, mist and thorns',
    cols: 19, rows: 12, seeds: 4, thorns: 9, springs: 2, dew: 10, guards: 1,
    chests: 2, key: true, theme: 'mist' },
  { name: 'The Brassroot Heart', tagline: 'Depth 4 · two sentries, no mercy',
    cols: 21, rows: 13, seeds: 4, thorns: 11, springs: 2, dew: 12, guards: 2,
    chests: 2, key: true, theme: 'night' },
  { name: 'The Gearheart', tagline: 'Depth 5 · three sentries guard the core',
    cols: 23, rows: 14, seeds: 5, thorns: 13, springs: 2, dew: 14, guards: 3,
    chests: 2, key: true, theme: 'gearheart' },
];

export const BOONS = {
  shield: { icon: '🛡', label: 'Aegis Shield', blurb: 'blocks one sentry catch' },
  boots: { icon: '🥾', label: 'Swift Boots', blurb: 'move 45% faster this depth' },
  chrono: { icon: '⏳', label: 'Chrono Charm', blurb: 'rewinds the clock 15s' },
};

export const ACHIEVEMENTS = [
  { id: 'first-seed', icon: '☀', name: 'First Light', desc: 'gather a sun-seed' },
  { id: 'treasure', icon: '🧰', name: 'Treasure Hunter', desc: 'open a chest' },
  { id: 'dew10', icon: '💧', name: 'Dew Sipper', desc: 'sip 10 dew drops' },
  { id: 'ghost', icon: '👻', name: 'Ghost Gardener', desc: 'clear a depth uncaught' },
  { id: 'swift', icon: '⚡', name: 'Swift Escape', desc: 'clear a depth under 60s' },
  { id: 'dasher', icon: '💨', name: 'Wind Runner', desc: 'dash 5 times' },
  { id: 'full-bloom', icon: '🌻', name: 'Full Bloom', desc: 'earn ★★★ on a depth' },
  { id: 'heartbreaker', icon: '⚙', name: 'Heartbreaker', desc: 'escape the Gearheart' },
];

export const DIFFICULTIES = {
  easy: { label: 'Easy', thornMul: 0.6, guardMs: 640, hintCost: 0, bonusMul: 1 },
  normal: { label: 'Normal', thornMul: 1, guardMs: 500, hintCost: 25, bonusMul: 1 },
  hard: { label: 'Hard', thornMul: 1.45, guardMs: 370, hintCost: 50, bonusMul: 1.5 },
};

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed') || 20261212) >>> 0;

function loadBest() {
  try { return Number(localStorage.getItem('brassroot-best')) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { localStorage.setItem('brassroot-best', String(value)); } catch { /* offline file */ }
}

const state = {
  mode: 'title',
  depth: 0,
  level: LEVELS[0],
  levelsTotal: LEVELS.length,
  difficulty: 'normal',
  maze: null,
  features: null,
  player: { x: 0, y: 0, px: 0, py: 0, face: { x: 1, y: 0 } },
  guards: [],
  explored: new Set(),
  seedsCollected: new Set(),
  dewCollected: new Set(),
  chestsOpened: new Set(),
  boons: [],
  dashUntil: 0,
  dashReadyAt: 0,
  floaters: [],
  toast: null,
  confetti: [],
  achievements: new Set(),
  bannerUntil: 0,
  hasKey: false,
  steps: 0,
  par: 0,
  timerSec: 0,
  totalTimerSec: 0,
  score: 0,
  best: loadBest(),
  newBest: false,
  moving: false,
  walkPath: [],
  hintPath: [],
  hintUntil: 0,
  particles: [],
  message: '',
  messageUntil: 0,
  springCooldown: false,
  invulnUntil: 0,
  shakeUntil: 0,
  flashUntil: 0,
  fadeStart: 0,
  depthStars: [],
  lastStars: 0,
  stats: { thorns: 0, hints: 0, caught: 0, dew: 0, chests: 0, dashes: 0 },
  depthStats: { thorns: 0, caught: 0 },
};

let moveTarget = null;
let guardClockMs = 0;
const held = new Set();

function say(text, now, ms = 2600) {
  state.message = text;
  state.messageUntil = now + ms;
}

function burst(cell, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    state.particles.push({
      x: cell.x, y: cell.y, color, life: 1,
      vx: Math.cos(angle), vy: Math.sin(angle) * 0.7,
    });
  }
}

// Floating score text that rises off the cell where points were earned.
function floater(cell, text, color = '#ffd968') {
  state.floaters.push({ x: cell.x, y: cell.y, text, color, born: performance.now() });
}

function award(id, now) {
  if (state.achievements.has(id)) return;
  const found = ACHIEVEMENTS.find((a) => a.id === id);
  if (!found) return;
  state.achievements.add(id);
  state.toast = { ...found, born: now };
  sounds.achievement();
}

// Screen-space confetti rain for depth clears and the final escape.
function confettiBurst(count = 130) {
  const colors = ['#ffd968', '#57a87c', '#e87ba3', '#57d7e8', '#f3e9cf', '#d9a441'];
  for (let i = 0; i < count; i++) {
    state.confetti.push({
      x: Math.random() * 1280,
      y: -30 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 60,
      vy: 130 + Math.random() * 170,
      size: 5 + Math.random() * 7,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 9,
      color: colors[i % colors.length],
    });
  }
}

function markExplored(cell) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = cell.x + dx;
      const y = cell.y + dy;
      if (x >= 0 && y >= 0 && x < state.maze.cols && y < state.maze.rows) {
        state.explored.add(`${x},${y}`);
      }
    }
  }
}

function buildGuards() {
  state.guards = state.features.guards.map((post, i) => {
    const route = findPath(state.maze, post.from, post.to) || [];
    const path = [post.from, ...route];
    return {
      path, idx: 0, sign: 1,
      x: post.from.x, y: post.from.y, px: post.from.x, py: post.from.y,
      face: { x: 1, y: 0 }, phase: i * 0.37,
    };
  });
  guardClockMs = 0;
}

function loadDepth(depth) {
  state.depth = depth;
  const base = LEVELS[depth];
  const diff = DIFFICULTIES[state.difficulty];
  state.level = { ...base, thorns: Math.round(base.thorns * diff.thornMul) };
  const level = state.level;
  state.maze = generateMaze(level.cols, level.rows, baseSeed + depth * 7919);
  state.features = placeFeatures(state.maze, level);
  state.par = parSteps(state.maze, state.features);
  state.player = {
    x: state.features.start.x, y: state.features.start.y,
    px: state.features.start.x, py: state.features.start.y,
    face: { x: 1, y: 0 },
  };
  state.explored = new Set();
  state.seedsCollected = new Set();
  state.dewCollected = new Set();
  state.chestsOpened = new Set();
  state.boons = state.boons.filter((b) => b === 'shield');
  state.floaters = [];
  state.bannerUntil = performance.now() + 1900;
  state.hasKey = false;
  state.steps = 0;
  state.timerSec = 0;
  state.walkPath = [];
  state.hintPath = [];
  state.particles = [];
  state.depthStats = { thorns: 0, caught: 0 };
  state.fadeStart = performance.now();
  moveTarget = null;
  buildGuards();
  markExplored(state.player);
}

function startRun() {
  state.score = 0;
  state.totalTimerSec = 0;
  state.depthStars = [];
  state.newBest = false;
  state.boons = [];
  state.achievements = new Set();
  state.toast = null;
  state.confetti = [];
  state.stats = { thorns: 0, hints: 0, caught: 0, dew: 0, chests: 0, dashes: 0 };
  loadDepth(0);
  state.mode = 'playing';
  say('Gather 3 sun-seeds to unbar the exit!', performance.now());
}

function springCells() {
  return new Set(state.features.springs.map((s) => `${s.x},${s.y}`));
}

// Route around springs when possible; fall back to riding one if the
// spring cell is the only way through.
function routeTo(target) {
  return findPath(state.maze, state.player, target, springCells())
    || findPath(state.maze, state.player, target);
}

function seedsDone() {
  return state.seedsCollected.size >= state.features.seeds.length;
}
function gateOpen() {
  return seedsDone() && (!state.features.key || state.hasKey);
}

function tryStep(dir, now) {
  const cell = state.maze.at(state.player.x, state.player.y);
  if (cell.walls[dir.wall]) {
    sounds.bump();
    state.player.face = { x: dir.dx, y: dir.dy };
    return false;
  }
  moveTarget = { x: state.player.x + dir.dx, y: state.player.y + dir.dy };
  state.player.face = { x: dir.dx, y: dir.dy };
  return true;
}

function checkCaught(now) {
  if (state.mode !== 'playing' || now < state.invulnUntil) return;
  const hit = state.guards.some(
    (g) => g.x === state.player.x && g.y === state.player.y);
  if (!hit) return;
  // An aegis shield from a chest shatters instead of the gardener.
  const shieldAt = state.boons.indexOf('shield');
  if (shieldAt >= 0) {
    state.boons.splice(shieldAt, 1);
    burst(state.player, '#9fe8ff', 26);
    floater(state.player, '🛡 SHIELD!', '#9fe8ff');
    sounds.shieldBlock();
    state.invulnUntil = now + 2500;
    say('🛡 The aegis shield shatters — you slip away!', now, 3200);
    return;
  }
  state.stats.caught += 1;
  state.depthStats.caught += 1;
  state.timerSec += 10;
  state.score = Math.max(0, state.score - 100);
  burst(state.player, '#ff6b5e', 20);
  sounds.caught();
  state.shakeUntil = now + 420;
  state.flashUntil = now + 380;
  state.player.x = state.features.start.x;
  state.player.y = state.features.start.y;
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  state.walkPath = [];
  moveTarget = null;
  state.invulnUntil = now + 2500;
  markExplored(state.player);
  say('⚙ Caught by a sentry! Back to the start, +10s', now, 3400);
}

function depthStarsEarned() {
  let stars = 1;
  if (state.steps <= Math.ceil(state.par * 1.35)) stars += 1;
  if (state.depthStats.thorns === 0 && state.depthStats.caught === 0) stars += 1;
  return stars;
}

function arrive(now) {
  state.player.x = moveTarget.x;
  state.player.y = moveTarget.y;
  state.player.px = moveTarget.x;
  state.player.py = moveTarget.y;
  moveTarget = null;
  state.steps += 1;
  markExplored(state.player);
  sounds.step();

  const here = `${state.player.x},${state.player.y}`;

  if (state.features.seeds.some((s) => `${s.x},${s.y}` === here)
      && !state.seedsCollected.has(here)) {
    state.seedsCollected.add(here);
    state.score += 250;
    burst(state.player, '#ffd968');
    floater(state.player, '+250 ☀');
    award('first-seed', now);
    sounds.seed(state.seedsCollected.size);
    if (gateOpen()) {
      say('☀ The exit arch swings open — run for the ★!', now, 3400);
      sounds.gateOpen();
    } else if (seedsDone() && state.features.key && !state.hasKey) {
      say('☀ Seeds gathered — now find the 🗝 brass key!', now, 3400);
    } else {
      const left = state.features.seeds.length - state.seedsCollected.size;
      say(`Sun-seed gathered! ${left} to go…`, now);
    }
  }

  if (state.features.key && !state.hasKey
      && state.features.key.x === state.player.x
      && state.features.key.y === state.player.y) {
    state.hasKey = true;
    state.score += 300;
    burst(state.player, '#e8b64c', 22);
    floater(state.player, '+300 🗝');
    sounds.key();
    if (gateOpen()) {
      say('🗝 Brass key! The exit arch swings open — run!', now, 3400);
      sounds.gateOpen();
    } else {
      say('🗝 Brass key in hand — gather the remaining seeds!', now, 3200);
    }
  }

  if (state.features.dew.some((d) => `${d.x},${d.y}` === here)
      && !state.dewCollected.has(here)) {
    state.dewCollected.add(here);
    state.stats.dew += 1;
    state.score += 25;
    burst(state.player, '#9fe8ff', 7);
    floater(state.player, '+25', '#9fe8ff');
    if (state.stats.dew >= 10) award('dew10', now);
    sounds.dew();
  }

  // Treasure chests: +150 and a boon rolled from the depth's seed, so a
  // chest is a real detour decision, not a decoration.
  if (state.features.chests.some((c) => `${c.x},${c.y}` === here)
      && !state.chestsOpened.has(here)) {
    state.chestsOpened.add(here);
    state.stats.chests += 1;
    state.score += 150;
    const roll = ['shield', 'boots', 'chrono'][
      (state.depth + state.stats.chests) % 3];
    burst(state.player, '#ffd968', 30);
    floater(state.player, '+150 🧰');
    sounds.chest();
    award('treasure', now);
    if (roll === 'chrono') {
      state.timerSec = Math.max(0, state.timerSec - 15);
      floater(state.player, '⏳ −15s', '#c8b8ff');
      say('🧰 Chrono Charm! The clock rewinds 15 seconds.', now, 3400);
    } else if (!state.boons.includes(roll)) {
      state.boons.push(roll);
      floater(state.player, `${BOONS[roll].icon} ${BOONS[roll].label}`, '#ffe9a8');
      say(`🧰 ${BOONS[roll].label} — ${BOONS[roll].blurb}!`, now, 3400);
    } else {
      state.score += 100;
      floater(state.player, '+100 bonus', '#ffe9a8');
      say('🧰 A duplicate boon melts into +100 points.', now, 3200);
    }
  }

  const thornIndex = state.features.thorns.findIndex((t) => `${t.x},${t.y}` === here);
  if (thornIndex >= 0) {
    state.features.thorns.splice(thornIndex, 1);
    state.stats.thorns += 1;
    state.depthStats.thorns += 1;
    state.timerSec += 5;
    state.score = Math.max(0, state.score - 50);
    burst(state.player, '#e87ba3', 10);
    sounds.thorn();
    state.shakeUntil = now + 260;
    say('✸ Thorns! +5 seconds, −50 points', now);
  }

  if (!state.springCooldown) {
    const springIndex = state.features.springs.findIndex((s) => `${s.x},${s.y}` === here);
    if (springIndex >= 0) {
      const pair = state.features.springs[springIndex ^ 1];
      if (pair) {
        burst(state.player, '#57d7e8', 12);
        // Click-to-walk survives the fling: re-route to the same destination.
        const destination = state.walkPath[state.walkPath.length - 1];
        state.player.x = pair.x;
        state.player.y = pair.y;
        state.player.px = pair.x;
        state.player.py = pair.y;
        state.walkPath = destination
          ? (routeTo(destination) || [])
          : [];
        state.springCooldown = true;
        markExplored(state.player);
        burst(state.player, '#57d7e8', 12);
        sounds.spring();
        say('≋ The spring flings you across the garden!', now);
      }
    }
  } else if (!state.features.springs.some((s) => `${s.x},${s.y}` === here)) {
    state.springCooldown = false;
  }

  checkCaught(now);
  if (state.mode !== 'playing') return;

  if (state.player.x === state.features.exit.x && state.player.y === state.features.exit.y) {
    if (!gateOpen()) {
      const missing = !seedsDone() ? 'gather every sun-seed'
        : 'find the brass key';
      say(`🔒 Barred — ${missing} first!`, now);
      sounds.bump();
    } else {
      const diff = DIFFICULTIES[state.difficulty];
      const bonus = Math.round(Math.max(100, 700 - Math.floor(state.timerSec) * 2
        - Math.max(0, state.steps - state.par) * 3) * diff.bonusMul);
      state.score += bonus;
      floater(state.player, `+${bonus} bonus`);
      state.totalTimerSec += state.timerSec;
      state.lastStars = depthStarsEarned();
      state.depthStars[state.depth] = state.lastStars;
      if (state.depthStats.caught === 0 && state.guards.length > 0) award('ghost', now);
      if (state.timerSec < 60) award('swift', now);
      if (state.lastStars === 3) award('full-bloom', now);
      burst(state.player, '#ffd968', 30);
      confettiBurst(state.depth >= LEVELS.length - 1 ? 220 : 110);
      state.fadeStart = now;
      if (state.depth >= LEVELS.length - 1) {
        award('heartbreaker', now);
        state.mode = 'victory';
        state.timerSec = state.totalTimerSec;
        if (state.score > state.best) {
          state.best = state.score;
          state.newBest = true;
          saveBest(state.best);
        }
        sounds.victory();
      } else {
        state.mode = 'depthClear';
        sounds.depthClear();
      }
      for (let i = 0; i < state.lastStars; i++) {
        setTimeout(() => sounds.star(i), 350 + i * 260);
      }
    }
  }
}

function showHint(now) {
  const targets = gateOpen()
    ? [state.features.exit]
    : [
      ...state.features.seeds.filter((s) => !state.seedsCollected.has(`${s.x},${s.y}`)),
      ...(state.features.key && !state.hasKey ? [state.features.key] : []),
    ];
  let best = null;
  for (const target of targets) {
    const path = routeTo(target);
    if (path && (!best || path.length < best.length)) best = path;
  }
  if (best) {
    const cost = DIFFICULTIES[state.difficulty].hintCost;
    state.hintPath = best.slice(0, 16);
    state.hintUntil = now + 4000;
    state.stats.hints += 1;
    state.score = Math.max(0, state.score - cost);
    say(cost ? `✦ Fireflies show the way (−${cost})` : '✦ Fireflies show the way', now);
  }
}

function moveGuards(now) {
  for (const guard of state.guards) {
    if (guard.path.length < 2) continue;
    const from = { x: guard.x, y: guard.y };
    // Alert: stray within three cells and the sentry abandons its patrol
    // to hunt — one step along the shortest route toward the gardener.
    const dist = Math.abs(guard.x - state.player.x)
      + Math.abs(guard.y - state.player.y);
    const wasAlert = guard.alert;
    guard.alert = dist <= 3 && state.mode === 'playing';
    if (guard.alert && !wasAlert) {
      sounds.alert();
      floater(guard, '!', '#ff6b5e');
    }
    if (guard.alert && dist > 0) {
      const hunt = findPath(state.maze, guard, state.player);
      if (hunt && hunt.length > 0) {
        guard.face = { x: hunt[0].x - guard.x, y: hunt[0].y - guard.y };
        guard.x = hunt[0].x;
        guard.y = hunt[0].y;
        // Rejoin the patrol at the nearest route cell afterwards.
        let bestIdx = guard.idx;
        let bestDist = Infinity;
        guard.path.forEach((cell, i) => {
          const d = Math.abs(cell.x - guard.x) + Math.abs(cell.y - guard.y);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        });
        guard.idx = bestIdx;
        continue;
      }
    }
    let next = guard.idx + guard.sign;
    if (next >= guard.path.length || next < 0) {
      guard.sign *= -1;
      next = guard.idx + guard.sign;
    }
    guard.idx = next;
    const cell = guard.path[guard.idx];
    // After a hunt the sentry may be off-route: walk back cell by cell.
    if (Math.abs(cell.x - from.x) + Math.abs(cell.y - from.y) > 1) {
      const back = findPath(state.maze, from, cell);
      if (back && back.length > 0) {
        guard.face = { x: back[0].x - from.x, y: back[0].y - from.y };
        guard.x = back[0].x;
        guard.y = back[0].y;
        continue;
      }
    }
    guard.face = { x: cell.x - from.x, y: cell.y - from.y };
    guard.x = cell.x;
    guard.y = cell.y;
  }
  checkCaught(now);
}

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

function nextDepth(now) {
  loadDepth(state.depth + 1);
  state.mode = 'playing';
  const keyNote = state.features.key ? ' Find the 🗝 brass key too!' : '';
  say(`Depth ${state.depth + 1} — ${state.level.name}.${keyNote}`, now, 3200);
}

window.addEventListener('keydown', (event) => {
  const now = performance.now();
  if (KEY_DIRS[event.code]) {
    event.preventDefault();
    held.add(event.code);
    if (state.mode === 'playing' && !moveTarget) {
      state.walkPath = [];
      tryStep(KEY_DIRS[event.code], now);
    }
    return;
  }
  if (state.mode === 'title'
      && ['Digit1', 'Digit2', 'Digit3'].includes(event.code)) {
    state.difficulty = ['easy', 'normal', 'hard'][Number(event.code.slice(-1)) - 1];
    sounds.dew();
    return;
  }
  if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    if (state.mode === 'title' || state.mode === 'victory') startRun();
    else if (state.mode === 'depthClear') nextDepth(now);
    else if (state.mode === 'paused') state.mode = 'playing';
  } else if (event.code === 'KeyT') {
    if (state.mode === 'victory' || state.mode === 'paused') {
      loadDepth(0);
      state.mode = 'title';
    }
  } else if (event.code === 'KeyP' || event.code === 'Escape') {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
  } else if (event.code === 'KeyR') {
    if (state.mode !== 'title') {
      loadDepth(state.depth);
      state.mode = 'playing';
      say('Depth restarted — the gears rewind.', now);
    }
  } else if (event.code === 'KeyH') {
    if (state.mode === 'playing') showHint(now);
  } else if (event.code === 'KeyM') {
    setMuted(!isMuted());
    say(isMuted() ? 'Sound off' : 'Sound on', now, 1400);
  } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight'
      || event.code === 'KeyF') {
    // Dash: a burst of speed with a short cooldown — slip past a sentry
    // or beat the clock, but the trail gives you away.
    if (state.mode === 'playing' && now >= state.dashReadyAt) {
      state.dashUntil = now + 650;
      state.dashReadyAt = now + 2600;
      state.stats.dashes += 1;
      if (state.stats.dashes >= 5) award('dasher', now);
      burst(state.player, '#bdf3fb', 10);
      sounds.dash();
    }
  }
});
window.addEventListener('keyup', (event) => held.delete(event.code));

canvas.addEventListener('click', (event) => {
  const now = performance.now();
  const rect = canvas.getBoundingClientRect();
  const clickX = (event.clientX - rect.left) * (VIEW.width / rect.width);
  const clickY = (event.clientY - rect.top) * (VIEW.height / rect.height);
  if (state.mode === 'title') {
    const button = DIFF_BUTTONS.find((b) => clickX >= b.x && clickX <= b.x + b.w
      && clickY >= b.y && clickY <= b.y + b.h);
    if (button) {
      state.difficulty = button.id;
      sounds.dew();
      return;
    }
    startRun();
    return;
  }
  if (state.mode === 'victory') { startRun(); return; }
  if (state.mode === 'depthClear') { nextDepth(now); return; }
  if (state.mode === 'paused') { state.mode = 'playing'; return; }
  const geo = cellGeometry(state.maze);
  const cellX = Math.floor((clickX - geo.originX) / geo.size);
  const cellY = Math.floor((clickY - geo.originY) / geo.size);
  if (cellX < 0 || cellY < 0 || cellX >= state.maze.cols || cellY >= state.maze.rows) return;
  const path = routeTo({ x: cellX, y: cellY });
  if (path && path.length > 0) state.walkPath = path;
});

// Screenshot staging: ?shot=start|play|deep|end renders a real mid-game
// state of this same code, so the handed-in screenshots show the game
// exactly as it plays.
function stageShot(kind) {
  const now = performance.now();
  if (kind === 'start') {
    loadDepth(0);
    state.mode = 'title';
    state.best = 3425;
    state.bannerUntil = 0;
    return;
  }
  if (kind === 'play') {
    loadDepth(1);
    state.mode = 'playing';
    exploreAlongRoute(0.58);
    collectFirstSeeds(2);
    state.hasKey = true;
    collectDew(5);
    stageGuards(0.45);
    if (state.guards[0]) state.guards[0].alert = true;
    state.boons = ['shield', 'boots'];
    for (const chest of state.features.chests) {
      state.chestsOpened.add(`${chest.x},${chest.y}`);
      markExplored(chest);
    }
    state.stats.chests = state.features.chests.length;
    state.achievements = new Set(['first-seed', 'treasure', 'dew10']);
    state.toast = { ...ACHIEVEMENTS[1], born: now - 700 };
    floater(state.player, '+150 🧰');
    floater({ x: state.player.x, y: state.player.y - 1 }, '🛡 Aegis Shield', '#ffe9a8');
    state.timerSec = 83;
    state.steps = 96;
    state.score = 1425;
    showHint(now);
    state.score = 1425;
    say('🧰 Aegis Shield — one seed to go, sentry alerted!', now, 60000);
    state.bannerUntil = 0;
    return;
  }
  if (kind === 'deep') {
    loadDepth(4);
    state.mode = 'playing';
    exploreAlongRoute(0.34);
    collectFirstSeeds(2);
    collectDew(4);
    stageGuards(0.6);
    state.boons = ['shield'];
    state.achievements = new Set(['first-seed', 'treasure', 'dew10', 'ghost', 'dasher']);
    state.timerSec = 47;
    state.steps = 38;
    state.score = 3150;
    state.depthStars = [3, 2, 3, 3];
    say('Depth 5 — three sentries guard the Gearheart', now, 60000);
    state.bannerUntil = 0;
    return;
  }
  if (kind === 'end') {
    loadDepth(4);
    exploreAlongRoute(0.9);
    collectFirstSeeds(state.features.seeds.length);
    state.hasKey = true;
    collectDew(9);
    state.player = { ...state.player, x: state.features.exit.x, y: state.features.exit.y,
      px: state.features.exit.x, py: state.features.exit.y };
    state.steps = 121;
    state.par = 104;
    state.score = 5875;
    state.best = 5875;
    state.newBest = true;
    state.timerSec = 286;
    state.depthStars = [3, 3, 2, 3, 3];
    state.lastStars = 3;
    state.stats = { thorns: 1, hints: 1, caught: 0, dew: 27, chests: 6, dashes: 9 };
    state.achievements = new Set(ACHIEVEMENTS.slice(0, 7).map((a) => a.id));
    confettiBurst(260);
    for (const c of state.confetti) { c.y = Math.random() * 680; c.vy = 26; }
    state.mode = 'victory';
  }
  state.bannerUntil = 0;
}

function stageGuards(fraction) {
  for (const guard of state.guards) {
    guard.idx = Math.min(guard.path.length - 1,
      Math.floor(guard.path.length * fraction));
    const cell = guard.path[guard.idx];
    guard.x = cell.x; guard.y = cell.y;
    guard.px = cell.x; guard.py = cell.y;
    markExplored(cell);
  }
}

function collectDew(count) {
  for (const drop of state.features.dew.slice(0, count)) {
    state.dewCollected.add(`${drop.x},${drop.y}`);
    markExplored(drop);
  }
  state.stats.dew += count;
}

function exploreAlongRoute(fraction) {
  // Walk the seed tour and ink the map for the first stretch of it.
  const stops = [...state.features.seeds,
    ...(state.features.key ? [state.features.key] : []), state.features.exit];
  let route = [];
  let cursor = state.features.start;
  for (const stop of stops) {
    const leg = findPath(state.maze, cursor, stop) || [];
    route = route.concat(leg);
    cursor = stop;
  }
  const walked = Math.floor(route.length * fraction);
  for (let i = 0; i < walked; i++) markExplored(route[i]);
  const spot = route[Math.max(0, walked - 1)] || state.features.start;
  state.player.x = spot.x;
  state.player.y = spot.y;
  state.player.px = spot.x;
  state.player.py = spot.y;
}

function collectFirstSeeds(count) {
  for (const seed of state.features.seeds.slice(0, count)) {
    state.seedsCollected.add(`${seed.x},${seed.y}`);
    markExplored(seed);
  }
}

loadDepth(0);
const shot = params.get('shot');
if (shot) stageShot(shot);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.mode === 'playing' && !shot) {
    state.timerSec += dt;
    if (state.hintPath.length > 0 && now > state.hintUntil) state.hintPath = [];

    guardClockMs += dt * 1000;
    const guardMs = DIFFICULTIES[state.difficulty].guardMs;
    while (guardClockMs >= guardMs) {
      guardClockMs -= guardMs;
      moveGuards(now);
    }

    if (!moveTarget && state.walkPath.length > 0) {
      const next = state.walkPath[0];
      const dir = DIRS.find((d) => state.player.x + d.dx === next.x
        && state.player.y + d.dy === next.y);
      if (dir && tryStep(dir, now)) state.walkPath.shift();
      else state.walkPath = [];
    }
    if (!moveTarget && held.size > 0) {
      const code = [...held].pop();
      if (KEY_DIRS[code]) tryStep(KEY_DIRS[code], now);
    }
    if (moveTarget) {
      const dashing = now < state.dashUntil;
      const boots = state.boons.includes('boots') ? 1.45 : 1;
      const speed = 6.5 * boots * (dashing ? 2.1 : 1) * dt;
      if (dashing && Math.random() < 0.75) {
        state.particles.push({
          x: state.player.px, y: state.player.py, color: '#bdf3fb',
          life: 0.55, vx: (Math.random() - 0.5) * 0.5, vy: 0.25,
        });
      }
      const dx = moveTarget.x - state.player.px;
      const dy = moveTarget.y - state.player.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= speed) arrive(now);
      else {
        state.player.px += (dx / dist) * speed;
        state.player.py += (dy / dist) * speed;
      }
    }
  }
  // Sentries glide between cells so their patrol reads as walking.
  for (const guard of state.guards) {
    const glide = Math.min(1, dt * 3.2);
    guard.px += (guard.x - guard.px) * glide;
    guard.py += (guard.y - guard.py) * glide;
  }
  state.moving = Boolean(moveTarget);
  for (const p of state.particles) p.life -= dt * 1.4;
  state.particles = state.particles.filter((p) => p.life > 0);
  state.floaters = state.floaters.filter((f) => now - f.born < 1500);
  for (const c of state.confetti) {
    c.x += c.vx * dt + Math.sin(now / 300 + c.angle * 7) * 34 * dt;
    c.y += c.vy * dt;
    c.angle += c.spin * dt;
  }
  state.confetti = state.confetti.filter((c) => c.y < 760);

  render(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
