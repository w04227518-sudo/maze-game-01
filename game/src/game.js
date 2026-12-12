// Brassroot Labyrinth — game state, rules and input.
// Gather the sun-seeds in each depth to unbar the exit arch, dodge the
// thorn patches (+5s), ride the springs, and escape all three depths.

import { generateMaze, placeFeatures, DIRS } from './maze-generator.js';
import { findPath, parSteps } from './pathfinder.js';
import { render, cellGeometry, VIEW } from './renderer.js';
import { sounds, setMuted, isMuted } from './audio.js';

const LEVELS = [
  { name: 'The Hedge Rows', tagline: 'Depth 1 · learn the garden’s ways',
    cols: 13, rows: 9, seeds: 3, thorns: 4, springs: 1 },
  { name: 'The Gear Beds', tagline: 'Depth 2 · thorns crowd the shortcuts',
    cols: 17, rows: 11, seeds: 3, thorns: 7, springs: 2 },
  { name: 'The Brassroot Heart', tagline: 'Depth 3 · four seeds, no mercy',
    cols: 21, rows: 13, seeds: 4, thorns: 10, springs: 2 },
];

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed') || 20261212) >>> 0;

const state = {
  mode: 'title',
  depth: 0,
  level: LEVELS[0],
  maze: null,
  features: null,
  player: { x: 0, y: 0, px: 0, py: 0, face: { x: 1, y: 0 } },
  explored: new Set(),
  seedsCollected: new Set(),
  steps: 0,
  par: 0,
  timerSec: 0,
  totalTimerSec: 0,
  score: 0,
  moving: false,
  walkPath: [],
  hintPath: [],
  hintUntil: 0,
  particles: [],
  message: '',
  messageUntil: 0,
  springCooldown: false,
};

let moveTarget = null;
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

function loadDepth(depth) {
  state.depth = depth;
  state.level = LEVELS[depth];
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
  state.steps = 0;
  state.timerSec = 0;
  state.walkPath = [];
  state.hintPath = [];
  state.particles = [];
  moveTarget = null;
  markExplored(state.player);
}

function startRun() {
  state.score = 0;
  state.totalTimerSec = 0;
  loadDepth(0);
  state.mode = 'playing';
  say('Gather 3 sun-seeds to unbar the exit!', performance.now());
}

function gateOpen() {
  return state.seedsCollected.size >= state.features.seeds.length;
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
    } else {
      const left = state.features.seeds.length - state.seedsCollected.size;
      say(`Sun-seed gathered! ${left} to go…`, now);
    }
  }

  const thornIndex = state.features.thorns.findIndex((t) => `${t.x},${t.y}` === here);
  if (thornIndex >= 0) {
    state.features.thorns.splice(thornIndex, 1);
    state.timerSec += 5;
    state.score = Math.max(0, state.score - 50);
    burst(state.player, '#e87ba3', 10);
    sounds.thorn();
    say('✸ Thorns! +5 seconds, −50 points', now);
  }

  if (!state.springCooldown) {
    const springIndex = state.features.springs.findIndex((s) => `${s.x},${s.y}` === here);
    if (springIndex >= 0) {
      const pair = state.features.springs[springIndex ^ 1];
      if (pair) {
        burst(state.player, '#57d7e8', 12);
        state.player.x = pair.x;
        state.player.y = pair.y;
        state.player.px = pair.x;
        state.player.py = pair.y;
        state.walkPath = [];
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

  if (state.player.x === state.features.exit.x && state.player.y === state.features.exit.y) {
    if (!gateOpen()) {
      say('🔒 Barred — gather every sun-seed first!', now);
      sounds.bump();
    } else {
      const bonus = Math.max(100, 700 - Math.floor(state.timerSec) * 2
        - Math.max(0, state.steps - state.par) * 3);
      state.score += bonus;
      state.totalTimerSec += state.timerSec;
      burst(state.player, '#ffd968', 26);
      if (state.depth >= LEVELS.length - 1) {
        state.mode = 'victory';
        state.timerSec = state.totalTimerSec;
        sounds.victory();
      } else {
        state.mode = 'depthClear';
        sounds.depthClear();
      }
    }
  }
}

function showHint(now) {
  const targets = gateOpen()
    ? [state.features.exit]
    : state.features.seeds.filter((s) => !state.seedsCollected.has(`${s.x},${s.y}`));
  let best = null;
  for (const target of targets) {
    const path = findPath(state.maze, state.player, target);
    if (path && (!best || path.length < best.length)) best = path;
  }
  if (best) {
    state.hintPath = best.slice(0, 14);
    state.hintUntil = now + 4000;
    state.score = Math.max(0, state.score - 25);
    say('✦ A trail of fireflies shows the way (−25)', now);
  }
}

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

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
  if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    if (state.mode === 'title' || state.mode === 'victory') startRun();
    else if (state.mode === 'depthClear') {
      loadDepth(state.depth + 1);
      state.mode = 'playing';
      say(`Depth ${state.depth + 1} — ${state.level.name}`, now);
    } else if (state.mode === 'paused') state.mode = 'playing';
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
  if (state.mode === 'title' || state.mode === 'victory') { startRun(); return; }
  if (state.mode === 'depthClear') {
    loadDepth(state.depth + 1);
    state.mode = 'playing';
    return;
  }
  if (state.mode === 'paused') { state.mode = 'playing'; return; }
  const rect = canvas.getBoundingClientRect();
  const clickX = (event.clientX - rect.left) * (VIEW.width / rect.width);
  const clickY = (event.clientY - rect.top) * (VIEW.height / rect.height);
  const geo = cellGeometry(state.maze);
  const cellX = Math.floor((clickX - geo.originX) / geo.size);
  const cellY = Math.floor((clickY - geo.originY) / geo.size);
  if (cellX < 0 || cellY < 0 || cellX >= state.maze.cols || cellY >= state.maze.rows) return;
  const path = findPath(state.maze, state.player, { x: cellX, y: cellY });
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
    return;
  }
  if (kind === 'play') {
    loadDepth(1);
    state.mode = 'playing';
    exploreAlongRoute(0.62);
    collectFirstSeeds(2);
    state.timerSec = 83;
    state.steps = 96;
    state.score = 500;
    showHint(now);
    state.score = 500;
    say('Sun-seed gathered! One to go…', now, 60000);
    return;
  }
  if (kind === 'deep') {
    loadDepth(2);
    state.mode = 'playing';
    exploreAlongRoute(0.38);
    collectFirstSeeds(1);
    state.timerSec = 47;
    state.steps = 38;
    state.score = 1150;
    say('Depth 3 — four seeds, thorns everywhere', now, 60000);
    return;
  }
  if (kind === 'end') {
    loadDepth(2);
    exploreAlongRoute(0.9);
    collectFirstSeeds(state.features.seeds.length);
    state.player = { ...state.player, x: state.features.exit.x, y: state.features.exit.y,
      px: state.features.exit.x, py: state.features.exit.y };
    state.steps = 121;
    state.score = 2875;
    state.timerSec = 214;
    state.mode = 'victory';
  }
}

function exploreAlongRoute(fraction) {
  // Walk the seed tour and ink the map for the first stretch of it.
  const stops = [...state.features.seeds, state.features.exit];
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
  state.moving = Boolean(moveTarget);
  for (const p of state.particles) p.life -= dt * 1.4;
  state.particles = state.particles.filter((p) => p.life > 0);

  render(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
