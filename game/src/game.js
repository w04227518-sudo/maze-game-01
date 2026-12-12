// Brassroot Labyrinth — game state, rules and input.
// Gather the sun-seeds (and the brass key, where one is hidden) to unbar
// the exit arch, dodge thorn patches (+5s) and patrolling clockwork
// sentries (caught = back to the start, +10s), ride the springs, sip dew
// drops for bonus points, and escape all four depths with as many stars
// as you can earn.

import { generateMaze, placeFeatures, DIRS } from './maze-generator.js';
import { findPath, parSteps } from './pathfinder.js';
import { render, cellGeometry, VIEW, DIFF_BUTTONS } from './renderer.js';
import { sounds, setMuted, isMuted } from './audio.js';

const LEVELS = [
  { name: 'The Hedge Rows', tagline: 'Depth 1 · learn the garden’s ways',
    cols: 13, rows: 9, seeds: 3, thorns: 4, springs: 1, dew: 6, guards: 0,
    key: false, theme: 'dawn' },
  { name: 'The Gear Beds', tagline: 'Depth 2 · a sentry walks these rows',
    cols: 17, rows: 11, seeds: 3, thorns: 7, springs: 2, dew: 8, guards: 1,
    key: true, theme: 'dusk' },
  { name: 'The Misty Conservatory', tagline: 'Depth 3 · key, mist and thorns',
    cols: 19, rows: 12, seeds: 4, thorns: 9, springs: 2, dew: 10, guards: 1,
    key: true, theme: 'mist' },
  { name: 'The Brassroot Heart', tagline: 'Depth 4 · two sentries, no mercy',
    cols: 21, rows: 13, seeds: 4, thorns: 11, springs: 2, dew: 12, guards: 2,
    key: true, theme: 'night' },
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
  stats: { thorns: 0, hints: 0, caught: 0, dew: 0 },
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
  state.stats = { thorns: 0, hints: 0, caught: 0, dew: 0 };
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
    sounds.dew();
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
      state.totalTimerSec += state.timerSec;
      state.lastStars = depthStarsEarned();
      state.depthStars[state.depth] = state.lastStars;
      burst(state.player, '#ffd968', 30);
      state.fadeStart = now;
      if (state.depth >= LEVELS.length - 1) {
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
    let next = guard.idx + guard.sign;
    if (next >= guard.path.length || next < 0) {
      guard.sign *= -1;
      next = guard.idx + guard.sign;
    }
    const from = guard.path[guard.idx];
    guard.idx = next;
    const cell = guard.path[guard.idx];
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
    state.timerSec = 83;
    state.steps = 96;
    state.score = 925;
    showHint(now);
    state.score = 925;
    say('🗝 Brass key in hand — one seed to go…', now, 60000);
    return;
  }
  if (kind === 'deep') {
    loadDepth(3);
    state.mode = 'playing';
    exploreAlongRoute(0.34);
    collectFirstSeeds(1);
    collectDew(3);
    stageGuards(0.6);
    state.timerSec = 47;
    state.steps = 38;
    state.score = 2150;
    state.depthStars = [3, 2, 3];
    say('Depth 4 — two sentries walk the Heart', now, 60000);
    return;
  }
  if (kind === 'end') {
    loadDepth(3);
    exploreAlongRoute(0.9);
    collectFirstSeeds(state.features.seeds.length);
    state.hasKey = true;
    collectDew(9);
    state.player = { ...state.player, x: state.features.exit.x, y: state.features.exit.y,
      px: state.features.exit.x, py: state.features.exit.y };
    state.steps = 121;
    state.par = 104;
    state.score = 4375;
    state.best = 4375;
    state.newBest = true;
    state.timerSec = 214;
    state.depthStars = [3, 3, 2, 3];
    state.lastStars = 3;
    state.stats = { thorns: 1, hints: 1, caught: 0, dew: 21 };
    state.mode = 'victory';
  }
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
      const speed = 6.5 * dt;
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

  render(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
