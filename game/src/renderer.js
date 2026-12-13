// Canvas rendering for Brassroot Labyrinth: four themed depths, hedge
// walls with leaf blobs, patrolling sentries, the explored-map panel and
// every overlay. Pure drawing, no game rules.

export const VIEW = { width: 1280, height: 720 };
export const MAZE_RECT = { x: 28, y: 108, width: 864, height: 584 };
export const PANEL_RECT = { x: 916, y: 108, width: 336, height: 584 };

const INK = '#f3e9cf';
const BRASS = '#d9a441';

const THEMES = {
  dawn: {
    sky: ['#14403a', '#0d2c2a', '#071b1d'],
    floor: ['#2e6852', '#265a46'], floorDark: ['#1a3d40', '#16353a'],
    leaf: '#3a8262', leafDark: '#1c4a36', leafLight: '#57a87c',
    flower: '#ffb7c9', darkness: 0.3,
  },
  dusk: {
    sky: ['#453052', '#2e2138', '#1a1226'],
    floor: ['#664f57', '#59434c'], floorDark: ['#382c3e', '#312636'],
    leaf: '#96683c', leafDark: '#5c3d20', leafLight: '#c08b4e',
    flower: '#ffd28a', darkness: 0.36,
  },
  mist: {
    sky: ['#1a3d47', '#122b34', '#0a1c23'],
    floor: ['#38606a', '#30535c'], floorDark: ['#1d3a42', '#19323a'],
    leaf: '#46857a', leafDark: '#25544c', leafLight: '#63ab9c',
    flower: '#bfe9ff', darkness: 0.42,
  },
  night: {
    sky: ['#23204a', '#171438', '#0c0a22'],
    floor: ['#403b6b', '#37325e'], floorDark: ['#26224a', '#201d40'],
    leaf: '#55559c', leafDark: '#303064', leafLight: '#7a7ac4',
    flower: '#e3c8ff', darkness: 0.48,
  },
  gearheart: {
    sky: ['#4a1f2b', '#33141f', '#1c0a12'],
    floor: ['#6b3b47', '#5e333e'], floorDark: ['#40222c', '#371c25'],
    leaf: '#96683c', leafDark: '#5c3d20', leafLight: '#d9a441',
    flower: '#ffb7c9', darkness: 0.5,
  },
};

// Difficulty buttons on the title poster; game.js hit-tests the same rects.
export const DIFF_BUTTONS = ['easy', 'normal', 'hard'].map((id, i) => ({
  id, x: 407 + i * 162, y: 556, w: 146, h: 46,
}));

const BOON_ICONS = { shield: '🛡', boots: '🥾', chrono: '⏳' };

export function cellGeometry(maze) {
  const size = Math.min(MAZE_RECT.width / maze.cols, MAZE_RECT.height / maze.rows);
  const width = size * maze.cols;
  const height = size * maze.rows;
  return {
    size,
    originX: MAZE_RECT.x + (MAZE_RECT.width - width) / 2,
    originY: MAZE_RECT.y + (MAZE_RECT.height - height) / 2,
  };
}

export function cellCenter(geo, cell) {
  return {
    x: geo.originX + (cell.x + 0.5) * geo.size,
    y: geo.originY + (cell.y + 0.5) * geo.size,
  };
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = String(Math.floor(whole / 60)).padStart(2, '0');
  const secs = String(whole % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

// Deterministic per-cell randomness for decoration, stable across frames.
function hash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 1274126177) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawGear(ctx, gx, gy, r, angle, style, lineWidth) {
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(angle);
  ctx.strokeStyle = style;
  ctx.lineWidth = lineWidth;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42);
    ctx.lineTo(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBackdrop(ctx, state, now) {
  const theme = THEMES[state.level.theme] || THEMES.dawn;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, theme.sky[0]);
  grad.addColorStop(0.55, theme.sky[1]);
  grad.addColorStop(1, theme.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Clockwork gears turning slowly behind the garden.
  drawGear(ctx, 1216, 36, 92, now / 9000, 'rgba(217,164,65,0.13)', 11);
  drawGear(ctx, 34, 706, 112, -now / 12000, 'rgba(217,164,65,0.11)', 12);
  drawGear(ctx, 884, 700, 68, now / 7000, 'rgba(217,164,65,0.10)', 9);
  drawGear(ctx, 640, -30, 58, -now / 8000, 'rgba(217,164,65,0.08)', 8);

  // Drifting fireflies / pollen.
  for (let i = 0; i < 30; i++) {
    const bx = hash(i, 7, 3) * VIEW.width;
    const by = hash(i, 13, 5) * VIEW.height;
    const x = bx + Math.sin(now / 1600 + i * 1.7) * 26;
    const y = by + Math.cos(now / 2100 + i * 2.3) * 18;
    const twinkle = 0.25 + 0.55 * Math.abs(Math.sin(now / 700 + i * 2.9));
    ctx.fillStyle = `rgba(255,233,168,${twinkle.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + hash(i, 3, 9) * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, state) {
  ctx.fillStyle = INK;
  ctx.font = '700 34px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('⚙ Brassroot Labyrinth', 28, 52);
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillStyle = '#b8c9b8';
  ctx.fillText(state.level.tagline, 30, 80);

  let seeds = `${'●'.repeat(state.seedsCollected.size)}${'○'.repeat(state.features.seeds.length - state.seedsCollected.size)}`;
  if (state.features.key) seeds += state.hasKey ? '  🗝✓' : '  🗝';
  const pills = [
    ['TIME', formatTime(state.timerSec), 112],
    ['STEPS', `${state.steps} / par ${state.par}`, 164],
    ['SUN-SEEDS', seeds, 178],
    ['DEPTH', `${state.depth + 1} / ${state.levelsTotal}`, 104],
    ['SCORE', String(state.score), 118],
  ];
  let x = 528;
  for (const [label, value, w] of pills) {
    roundRect(ctx, x, 22, w, 58, 12);
    ctx.fillStyle = 'rgba(10,34,38,0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,164,65,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#9fb8a4';
    ctx.font = '700 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, 43);
    ctx.fillStyle = label === 'SUN-SEEDS' ? '#ffd968' : INK;
    ctx.font = '700 23px Georgia, serif';
    ctx.fillText(value, x + w / 2, 71);
    x += w + 10;
  }
}

function drawFloor(ctx, state, geo) {
  const theme = THEMES[state.level.theme] || THEMES.dawn;
  const { size } = geo;
  for (const cell of state.maze.cells) {
    const explored = state.explored.has(`${cell.x},${cell.y}`);
    const px = geo.originX + cell.x * size;
    const py = geo.originY + cell.y * size;
    const checker = (cell.x + cell.y) % 2 === 0;
    const palette = explored ? theme.floor : theme.floorDark;
    ctx.fillStyle = checker ? palette[0] : palette[1];
    ctx.fillRect(px, py, size + 1, size + 1);
    if (!explored) continue;
    // Stone speckles, grass tufts and the odd tiny flower.
    ctx.fillStyle = 'rgba(243,233,207,0.13)';
    for (let i = 0; i < 3; i++) {
      const sx = px + hash(cell.x, cell.y, i + 1) * size;
      const sy = py + hash(cell.x, cell.y, i + 11) * size;
      ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    if (hash(cell.x, cell.y, 21) > 0.72) {
      const gx = px + size * (0.25 + hash(cell.x, cell.y, 22) * 0.5);
      const gy = py + size * 0.82;
      ctx.strokeStyle = theme.leafLight;
      ctx.lineWidth = 1.6;
      for (const lean of [-0.16, 0, 0.16]) {
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + lean * size, gy - size * 0.16,
          gx + lean * size * 1.6, gy - size * 0.3);
        ctx.stroke();
      }
    }
    if (hash(cell.x, cell.y, 31) > 0.9) {
      const fx = px + size * (0.2 + hash(cell.x, cell.y, 32) * 0.6);
      const fy = py + size * (0.2 + hash(cell.x, cell.y, 33) * 0.6);
      ctx.fillStyle = theme.flower;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 3, fy + Math.sin(a) * 3, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd968';
      ctx.beginPath(); ctx.arc(fx, fy, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function wallSegments(state, geo) {
  const { size, originX, originY } = geo;
  const segments = [];
  for (const cell of state.maze.cells) {
    const x0 = originX + cell.x * size;
    const y0 = originY + cell.y * size;
    const x1 = x0 + size;
    const y1 = y0 + size;
    if (cell.walls.n) segments.push([x0, y0, x1, y0, cell.x, cell.y, 0]);
    if (cell.walls.w) segments.push([x0, y0, x0, y1, cell.x, cell.y, 1]);
    if (cell.y === state.maze.rows - 1 && cell.walls.s) {
      segments.push([x0, y1, x1, y1, cell.x, cell.y, 2]);
    }
    if (cell.x === state.maze.cols - 1 && cell.walls.e) {
      segments.push([x1, y0, x1, y1, cell.x, cell.y, 3]);
    }
  }
  return segments;
}

function drawWalls(ctx, state, geo) {
  const theme = THEMES[state.level.theme] || THEMES.dawn;
  const { size } = geo;
  const segments = wallSegments(state, geo);
  ctx.lineCap = 'round';
  // Hedge body: dark base, leafy middle, brass glint along the top.
  for (const pass of [
    { width: size * 0.36, style: theme.leafDark, offset: size * 0.03 },
    { width: size * 0.26, style: theme.leaf, offset: 0 },
  ]) {
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of segments) {
      ctx.moveTo(x0, y0 + pass.offset);
      ctx.lineTo(x1, y1 + pass.offset);
    }
    ctx.stroke();
  }
  // Leaf blobs sprinkled along every hedge run.
  for (const [x0, y0, x1, y1, cx, cy, side] of segments) {
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4 + (hash(cx, cy, side * 10 + i) - 0.5) * 0.14;
      const bx = x0 + (x1 - x0) * t + (hash(cx, cy, side * 20 + i) - 0.5) * size * 0.14;
      const by = y0 + (y1 - y0) * t + (hash(cx, cy, side * 30 + i) - 0.5) * size * 0.14
        - size * 0.03;
      ctx.fillStyle = hash(cx, cy, side * 40 + i) > 0.45 ? theme.leafLight : theme.leaf;
      ctx.beginPath();
      ctx.arc(bx, by, size * (0.09 + hash(cx, cy, side * 50 + i) * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
    if (hash(cx, cy, side * 60 + 7) > 0.86) {
      ctx.fillStyle = theme.flower;
      ctx.beginPath();
      ctx.arc((x0 + x1) / 2, (y0 + y1) / 2 - size * 0.08, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSunSeed(ctx, cx, cy, r, now) {
  const pulse = 1 + Math.sin(now / 280) * 0.12;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 3.2);
  glow.addColorStop(0, 'rgba(255,217,104,0.55)');
  glow.addColorStop(1, 'rgba(255,217,104,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - r * 3.2, cy - r * 3.2, r * 6.4, r * 6.4);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ffd968';
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2 + now / 2400);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.6);
    ctx.lineTo(r * 0.34, -r * 0.55);
    ctx.lineTo(-r * 0.34, -r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r);
  grad.addColorStop(0, '#fff6d8');
  grad.addColorStop(1, '#e8a51c');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawKey(ctx, cx, cy, size, now) {
  const bobY = Math.sin(now / 420) * size * 0.05;
  const glow = ctx.createRadialGradient(cx, cy + bobY, 1, cx, cy + bobY, size * 0.85);
  glow.addColorStop(0, 'rgba(255,209,102,0.6)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - size * 0.85, cy + bobY - size * 0.85, size * 1.7, size * 1.7);
  ctx.save();
  ctx.translate(cx, cy + bobY);
  ctx.rotate(Math.sin(now / 900) * 0.35 - 0.5);
  ctx.strokeStyle = '#f0c75e';
  ctx.fillStyle = '#f0c75e';
  ctx.lineWidth = size * 0.09;
  ctx.beginPath(); ctx.arc(-size * 0.16, 0, size * 0.15, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.02, 0);
  ctx.lineTo(size * 0.34, 0);
  ctx.stroke();
  ctx.fillRect(size * 0.2, 0, size * 0.07, size * 0.16);
  ctx.fillRect(size * 0.31, 0, size * 0.07, size * 0.22);
  ctx.restore();
}

function drawDew(ctx, cx, cy, size, now, seed) {
  const bobY = Math.sin(now / 500 + seed) * size * 0.03;
  ctx.save();
  ctx.translate(cx, cy + bobY);
  const r = size * 0.13;
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.4, 1, 0, 0, r * 1.5);
  grad.addColorStop(0, '#eaf9ff');
  grad.addColorStop(0.55, '#8fd8f2');
  grad.addColorStop(1, '#3d9bc4');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.5);
  ctx.quadraticCurveTo(r * 1.05, r * 0.2, r * 0.8, r * 0.75);
  ctx.quadraticCurveTo(0, r * 1.35, -r * 0.8, r * 0.75);
  ctx.quadraticCurveTo(-r * 1.05, r * 0.2, 0, -r * 1.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(-r * 0.32, r * 0.1, r * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawGuard(ctx, guard, geo, now) {
  const { size } = geo;
  const px = geo.originX + (guard.px + 0.5) * size;
  const py = geo.originY + (guard.py + 0.5) * size;
  // Faint watch-cone in the facing direction.
  if (guard.face.x || guard.face.y) {
    const angle = Math.atan2(guard.face.y, guard.face.x);
    const cone = ctx.createRadialGradient(px, py, 2, px, py, size * 1.7);
    cone.addColorStop(0, 'rgba(255,107,94,0.20)');
    cone.addColorStop(1, 'rgba(255,107,94,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, size * 1.7, angle - 0.5, angle + 0.5);
    ctx.closePath();
    ctx.fill();
  }
  // Shadow and tread base.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(px, py + size * 0.36, size * 0.3, size * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3a22';
  roundRect(ctx, px - size * 0.3, py + size * 0.2, size * 0.6, size * 0.17, size * 0.08);
  ctx.fill();
  ctx.fillStyle = '#2c2113';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(px - size * 0.21 + i * size * 0.14, py + size * 0.285, size * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  // Brass dome body.
  const bodyGrad = ctx.createLinearGradient(px, py - size * 0.45, px, py + size * 0.25);
  bodyGrad.addColorStop(0, '#e8bc66');
  bodyGrad.addColorStop(0.55, '#b9832f');
  bodyGrad.addColorStop(1, '#7c5518');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(px, py + size * 0.22, size * 0.34, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,8,0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Rivets and chest gauge.
  ctx.fillStyle = '#5c4212';
  for (const dx of [-0.24, 0.24]) {
    ctx.beginPath(); ctx.arc(px + size * dx, py + size * 0.1, size * 0.035, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#f3e9cf';
  ctx.beginPath(); ctx.arc(px, py + size * 0.08, size * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a2f23';
  ctx.lineWidth = 2;
  const needle = Math.sin(now / 300 + guard.phase * 9) * 0.9 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(px, py + size * 0.08);
  ctx.lineTo(px + Math.cos(needle) * size * 0.07, py + size * 0.08 + Math.sin(needle) * size * 0.07);
  ctx.stroke();
  // Glowing red eye, tracking its facing.
  const eyeX = px + guard.face.x * size * 0.1;
  const eyeY = py - size * 0.14 + guard.face.y * size * 0.05;
  const eyeGlow = ctx.createRadialGradient(eyeX, eyeY, 1, eyeX, eyeY, size * 0.34);
  eyeGlow.addColorStop(0, 'rgba(255,80,60,0.75)');
  eyeGlow.addColorStop(1, 'rgba(255,80,60,0)');
  ctx.fillStyle = eyeGlow;
  ctx.fillRect(eyeX - size * 0.34, eyeY - size * 0.34, size * 0.68, size * 0.68);
  ctx.fillStyle = '#2c2113';
  ctx.beginPath(); ctx.arc(eyeX, eyeY, size * (guard.alert ? 0.16 : 0.13), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = guard.alert ? '#ff2e1f' : '#ff5040';
  ctx.beginPath(); ctx.arc(eyeX, eyeY, size * (guard.alert ? 0.105 : 0.075), 0, Math.PI * 2); ctx.fill();
  if (guard.alert) {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = `700 ${Math.max(14, size * 0.42)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', px + size * 0.34, py - size * 0.42 + Math.sin(now / 120) * 2);
  }
  ctx.fillStyle = '#ffd9d2';
  ctx.beginPath(); ctx.arc(eyeX - size * 0.025, eyeY - size * 0.03, size * 0.028, 0, Math.PI * 2); ctx.fill();
  // Spinning wind-up key on top.
  ctx.save();
  ctx.translate(px, py - size * 0.34);
  ctx.rotate(now / 240 + guard.phase * 6);
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = size * 0.055;
  for (const dx of [-0.11, 0.11]) {
    ctx.beginPath(); ctx.arc(size * dx, 0, size * 0.085, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#8a6a2f';
  ctx.lineWidth = size * 0.05;
  ctx.beginPath();
  ctx.moveTo(px, py - size * 0.2);
  ctx.lineTo(px, py - size * 0.34);
  ctx.stroke();
}

function drawFeatures(ctx, state, geo, now) {
  const { size } = geo;
  const theme = THEMES[state.level.theme] || THEMES.dawn;
  // Start marker: a little stone circle.
  const start = cellCenter(geo, state.features.start);
  ctx.strokeStyle = 'rgba(243,233,207,0.65)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(start.x, start.y, size * 0.36, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(243,233,207,0.8)';
  ctx.font = `700 ${Math.max(10, size * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('START', start.x, start.y + size * 0.62);

  // Sentry patrol routes, dotted so the danger is readable.
  for (const guard of state.guards) {
    ctx.fillStyle = 'rgba(255,150,130,0.35)';
    for (const cell of guard.path) {
      const c = cellCenter(geo, cell);
      ctx.beginPath(); ctx.arc(c.x, c.y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Dew drops.
  for (const drop of state.features.dew) {
    if (state.dewCollected.has(`${drop.x},${drop.y}`)) continue;
    const c = cellCenter(geo, drop);
    drawDew(ctx, c.x, c.y, size, now, drop.x * 1.3 + drop.y);
  }

  // Springs: paired cyan rings with rising bubbles.
  for (const spring of state.features.springs) {
    const c = cellCenter(geo, spring);
    const ripple = 1 + Math.sin(now / 360 + spring.x) * 0.08;
    ctx.strokeStyle = '#57d7e8';
    ctx.lineWidth = 3;
    for (const rr of [0.34, 0.22]) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, size * rr * ripple, size * rr * 0.62 * ripple, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(189,243,251,0.8)';
    for (let i = 0; i < 3; i++) {
      const rise = ((now / 900 + i / 3 + spring.x * 0.13) % 1);
      ctx.beginPath();
      ctx.arc(c.x + Math.sin(rise * 9 + i) * size * 0.12,
        c.y - rise * size * 0.42, 2.4 - rise * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#bdf3fb';
    ctx.font = `700 ${Math.max(10, size * 0.3)}px Georgia, serif`;
    ctx.fillText('≋', c.x, c.y + size * 0.12);
  }

  // Thorns: a wrong turn that costs five seconds.
  for (const thorn of state.features.thorns) {
    const c = cellCenter(geo, thorn);
    ctx.fillStyle = '#c94f7c';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const bx = c.x + Math.cos(a) * size * 0.26;
      const by = c.y + Math.sin(a) * size * 0.26;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(c.x + Math.cos(a) * size * 0.46, c.y + Math.sin(a) * size * 0.46);
      ctx.lineTo(c.x + Math.cos(a + 0.5) * size * 0.2, c.y + Math.sin(a + 0.5) * size * 0.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#7e2447';
    ctx.beginPath(); ctx.arc(c.x, c.y, size * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb7c9';
    ctx.beginPath(); ctx.arc(c.x, c.y, size * 0.055, 0, Math.PI * 2); ctx.fill();
  }

  // Treasure chests: brass-banded, glowing at the seams until opened.
  for (const chest of state.features.chests || []) {
    const c = cellCenter(geo, chest);
    const opened = state.chestsOpened.has(`${chest.x},${chest.y}`);
    const w = size * 0.62;
    const h = size * 0.48;
    if (!opened) {
      const glow = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, size * 0.95);
      const pulse = 0.45 + Math.sin(now / 340 + chest.x) * 0.18;
      glow.addColorStop(0, `rgba(255,217,104,${pulse.toFixed(3)})`);
      glow.addColorStop(1, 'rgba(255,217,104,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(c.x - size, c.y - size, size * 2, size * 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + h * 0.55, w * 0.55, size * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    const wood = ctx.createLinearGradient(c.x, c.y - h / 2, c.x, c.y + h / 2);
    wood.addColorStop(0, opened ? '#6b4a2a' : '#8a5a33');
    wood.addColorStop(1, opened ? '#4a3018' : '#5f3c1e');
    ctx.fillStyle = wood;
    roundRect(ctx, c.x - w / 2, c.y - h * 0.1, w, h * 0.62, 4);
    ctx.fill();
    // Domed lid, flipped open once looted.
    ctx.save();
    ctx.translate(c.x - w / 2, c.y - h * 0.1);
    if (opened) ctx.rotate(-0.9);
    ctx.fillStyle = opened ? '#7a5636' : '#a06a3a';
    ctx.beginPath();
    ctx.arc(w / 2, 0, w / 2, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (opened) {
      ctx.fillStyle = '#ffd968';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - h * 0.08, w * 0.36, h * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = Math.max(2, size * 0.05);
    ctx.strokeRect(c.x - w / 2, c.y - h * 0.1, w, h * 0.62);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - h * 0.52);
    ctx.lineTo(c.x, c.y + h * 0.52);
    ctx.stroke();
    ctx.fillStyle = '#f0c75e';
    roundRect(ctx, c.x - size * 0.07, c.y - h * 0.16, size * 0.14, size * 0.16, 3);
    ctx.fill();
    if (!opened) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = `700 ${Math.max(11, size * 0.3)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('✦', c.x + w * 0.42, c.y - h * 0.62 + Math.sin(now / 300) * 2);
    }
  }

  // The brass key.
  if (state.features.key && !state.hasKey) {
    const c = cellCenter(geo, state.features.key);
    drawKey(ctx, c.x, c.y, size, now);
  }

  // Sun-seeds still waiting in their dead ends.
  for (const seed of state.features.seeds) {
    if (state.seedsCollected.has(`${seed.x},${seed.y}`)) continue;
    const c = cellCenter(geo, seed);
    drawSunSeed(ctx, c.x, c.y, size * 0.3, now);
  }

  // The exit arch: barred until seeds (and key) are gathered.
  const exit = cellCenter(geo, state.features.exit);
  const open = state.seedsCollected.size >= state.features.seeds.length
    && (!state.features.key || state.hasKey);
  const glow = ctx.createRadialGradient(exit.x, exit.y, 2, exit.x, exit.y, size * 1.6);
  glow.addColorStop(0, open ? 'rgba(255,217,104,0.9)' : 'rgba(255,217,104,0.35)');
  glow.addColorStop(1, 'rgba(255,217,104,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(exit.x - size * 1.6, exit.y - size * 1.6, size * 3.2, size * 3.2);
  if (open) {
    // Light beam spilling from the open arch.
    const beam = ctx.createLinearGradient(exit.x, exit.y - size * 1.4, exit.x, exit.y + size * 0.5);
    beam.addColorStop(0, 'rgba(255,240,190,0)');
    beam.addColorStop(1, 'rgba(255,240,190,0.5)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(exit.x - size * 0.3, exit.y + size * 0.45);
    ctx.lineTo(exit.x + size * 0.3, exit.y + size * 0.45);
    ctx.lineTo(exit.x + size * 0.12, exit.y - size * 1.4);
    ctx.lineTo(exit.x - size * 0.12, exit.y - size * 1.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = Math.max(4, size * 0.13);
  ctx.beginPath();
  ctx.arc(exit.x, exit.y + size * 0.34, size * 0.36, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(exit.x - size * 0.36, exit.y + size * 0.34);
  ctx.lineTo(exit.x - size * 0.36, exit.y + size * 0.46);
  ctx.moveTo(exit.x + size * 0.36, exit.y + size * 0.34);
  ctx.lineTo(exit.x + size * 0.36, exit.y + size * 0.46);
  ctx.stroke();
  // Vines creeping over the arch.
  ctx.fillStyle = theme.leafLight;
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + (i / 5) * Math.PI;
    ctx.beginPath();
    ctx.arc(exit.x + Math.cos(a) * size * 0.38,
      exit.y + size * 0.34 + Math.sin(a) * size * 0.38, size * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!open) {
    ctx.strokeStyle = '#8a6a2f';
    ctx.lineWidth = Math.max(3, size * 0.08);
    for (const dx of [-0.2, 0, 0.2]) {
      ctx.beginPath();
      ctx.moveTo(exit.x + size * dx, exit.y - size * 0.3);
      ctx.lineTo(exit.x + size * dx, exit.y + size * 0.44);
      ctx.stroke();
    }
    // Padlock.
    ctx.fillStyle = '#5c4212';
    roundRect(ctx, exit.x - size * 0.11, exit.y + size * 0.02, size * 0.22, size * 0.2, 3);
    ctx.fill();
    ctx.strokeStyle = '#5c4212';
    ctx.lineWidth = Math.max(2.5, size * 0.06);
    ctx.beginPath(); ctx.arc(exit.x, exit.y + size * 0.02, size * 0.08, Math.PI, 0); ctx.stroke();
  }
  ctx.fillStyle = '#ffd968';
  ctx.font = `700 ${Math.max(12, size * 0.36)}px Georgia, serif`;
  ctx.fillText(open ? 'EXIT →' : '🔒 EXIT', exit.x - size * 0.62, exit.y + size * 0.1);
}

function drawTrailAndHint(ctx, state, geo, now) {
  if (state.hintPath && state.hintPath.length > 0) {
    state.hintPath.forEach((cell, i) => {
      const c = cellCenter(geo, cell);
      const pulse = 3.4 + Math.sin(now / 180 - i * 0.7) * 1.4;
      ctx.fillStyle = 'rgba(255,217,104,0.95)';
      ctx.beginPath(); ctx.arc(c.x, c.y, pulse, 0, Math.PI * 2); ctx.fill();
    });
  }
  if (state.walkPath && state.walkPath.length > 0) {
    ctx.fillStyle = 'rgba(243,233,207,0.55)';
    for (const cell of state.walkPath) {
      const c = cellCenter(geo, cell);
      ctx.beginPath(); ctx.arc(c.x, c.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawPlayer(ctx, state, geo, now) {
  const { size } = geo;
  const px = geo.originX + (state.player.px + 0.5) * size;
  const py = geo.originY + (state.player.py + 0.5) * size;
  const bob = state.moving ? Math.abs(Math.sin(now / 95)) * size * 0.05 : 0;
  const flicker = 1 + Math.sin(now / 130) * 0.06 + Math.sin(now / 47) * 0.03;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, size * 2 * flicker);
  glow.addColorStop(0, 'rgba(255,214,120,0.42)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - size * 2.1, py - size * 2.1, size * 4.2, size * 4.2);

  if (state.boons && state.boons.includes('shield')) {
    ctx.save();
    ctx.strokeStyle = 'rgba(159,232,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -now / 40;
    ctx.beginPath();
    ctx.arc(px, py, size * 0.58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  if (now < state.invulnUntil && Math.floor(now / 140) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.translate(px, py - bob);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.44 + bob, size * 0.28, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs mid-stride.
  const swing = state.moving ? Math.sin(now / 95) * size * 0.13 : 0;
  ctx.strokeStyle = '#5c3a24';
  ctx.lineWidth = size * 0.11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size * 0.1, size * 0.3);
  ctx.lineTo(-size * 0.1 + swing, size * 0.46);
  ctx.moveTo(size * 0.1, size * 0.3);
  ctx.lineTo(size * 0.1 - swing, size * 0.46);
  ctx.stroke();
  // Cloak body with a shaded fold.
  const cloak = ctx.createLinearGradient(-size * 0.3, 0, size * 0.3, 0);
  cloak.addColorStop(0, '#c75c33');
  cloak.addColorStop(0.6, '#b5502e');
  cloak.addColorStop(1, '#8f3d20');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.34);
  ctx.quadraticCurveTo(size * 0.36, -size * 0.08, size * 0.31, size * 0.37);
  ctx.quadraticCurveTo(0, size * 0.5, -size * 0.31, size * 0.37);
  ctx.quadraticCurveTo(-size * 0.36, -size * 0.08, 0, -size * 0.34);
  ctx.fill();
  // Scarf streaming behind.
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath();
  const flutter = Math.sin(now / 160) * size * 0.05;
  ctx.moveTo(-size * 0.12, -size * 0.22);
  ctx.quadraticCurveTo(-size * 0.5, -size * 0.12 + flutter, -size * 0.46, size * 0.1 + flutter);
  ctx.quadraticCurveTo(-size * 0.28, size * 0.02, -size * 0.1, -size * 0.08);
  ctx.closePath();
  ctx.fill();
  // Face with cheeks and a smile.
  ctx.fillStyle = '#f6cf9f';
  ctx.beginPath(); ctx.arc(0, -size * 0.16, size * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(232,123,163,0.55)';
  for (const dx of [-0.13, 0.13]) {
    ctx.beginPath(); ctx.arc(size * dx, -size * 0.1, size * 0.045, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#263238';
  const lookX = state.player.face.x * size * 0.05;
  const lookY = state.player.face.y * size * 0.04;
  for (const dx of [-0.08, 0.08]) {
    ctx.beginPath();
    ctx.arc(size * dx + lookX, -size * 0.17 + lookY, size * 0.034, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#8f5a33';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(lookX, -size * 0.1 + lookY, size * 0.07, 0.25, Math.PI - 0.25);
  ctx.stroke();
  // Gardener's hat with a brass gear pin and a sprout.
  ctx.fillStyle = '#2e6b4f';
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.3, size * 0.35, size * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -size * 0.32, size * 0.2, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#57a87c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(size * 0.05, -size * 0.5);
  ctx.quadraticCurveTo(size * 0.08, -size * 0.62, size * 0.16, -size * 0.64);
  ctx.stroke();
  ctx.fillStyle = '#57a87c';
  ctx.beginPath();
  ctx.ellipse(size * 0.19, -size * 0.63, size * 0.07, size * 0.04, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BRASS;
  ctx.beginPath(); ctx.arc(-size * 0.17, -size * 0.4, size * 0.06, 0, Math.PI * 2); ctx.fill();
  // Lantern in hand, flame flickering.
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(size * 0.3, size * 0.06, size * 0.18, size * 0.24);
  ctx.fillStyle = `rgba(255,233,168,${(0.85 + Math.sin(now / 90) * 0.15).toFixed(3)})`;
  ctx.fillRect(size * 0.335, size * 0.105, size * 0.11, size * 0.15);
  ctx.restore();
}

function drawParticles(ctx, state, geo) {
  for (const p of state.particles) {
    const c = cellCenter(geo, p);
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(c.x + p.vx * (1 - p.life) * 44, c.y + p.vy * (1 - p.life) * 44 - (1 - p.life) * 30,
      3.5 * p.life + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDarkness(ctx, state, geo, now) {
  const theme = THEMES[state.level.theme] || THEMES.dawn;
  const px = geo.originX + (state.player.px + 0.5) * geo.size;
  const py = geo.originY + (state.player.py + 0.5) * geo.size;
  const flicker = 1 + Math.sin(now / 140) * 0.04;
  const grad = ctx.createRadialGradient(px, py, geo.size * 1.6,
    px, py, geo.size * 7.5 * flicker);
  grad.addColorStop(0, 'rgba(2,8,12,0)');
  grad.addColorStop(1, `rgba(2,8,12,${theme.darkness})`);
  ctx.fillStyle = grad;
  ctx.fillRect(MAZE_RECT.x - 8, MAZE_RECT.y - 8, MAZE_RECT.width + 16, MAZE_RECT.height + 16);
}

function drawPanel(ctx, state) {
  const { x, y, width, height } = PANEL_RECT;
  roundRect(ctx, x, y, width, height, 16);
  ctx.fillStyle = 'rgba(8,30,34,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const starsTotal = state.depthStars.reduce((sum, s) => sum + (s || 0), 0);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(state.level.name, x + 20, y + 34);
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = '#b8c9b8';
  ctx.fillText('The map fills in as you explore.', x + 20, y + 56);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd968';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`★ ${starsTotal}/${state.levelsTotal * 3}`, x + width - 18, y + 56);
  ctx.textAlign = 'left';
  // Depth progress pips: cleared depths glow, the Gearheart waits last.
  for (let i = 0; i < state.levelsTotal; i++) {
    const px = x + width - 18 - (state.levelsTotal - 1 - i) * 26;
    ctx.beginPath();
    ctx.arc(px, y + 30, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < state.depth ? '#ffd968'
      : i === state.depth ? '#e87ba3' : 'rgba(243,233,207,0.18)';
    ctx.fill();
    ctx.fillStyle = i <= state.depth ? '#2a1c05' : '#9fb8a4';
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), px, y + 34);
  }
  ctx.textAlign = 'left';

  // Minimap: only explored cells are inked; the exit star is always marked.
  const mapX = x + 20;
  const mapY = y + 68;
  const mapW = width - 40;
  const mapH = 172;
  const cellW = mapW / state.maze.cols;
  const cellH = mapH / state.maze.rows;
  roundRect(ctx, mapX - 6, mapY - 6, mapW + 12, mapH + 12, 10);
  ctx.fillStyle = '#0e2a2e';
  ctx.fill();
  for (const cell of state.maze.cells) {
    if (!state.explored.has(`${cell.x},${cell.y}`)) continue;
    ctx.fillStyle = '#3d8a68';
    ctx.fillRect(mapX + cell.x * cellW + 0.5, mapY + cell.y * cellH + 0.5, cellW - 1, cellH - 1);
  }
  ctx.fillStyle = '#ffd968';
  ctx.font = '700 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('★', mapX + (state.features.exit.x + 0.5) * cellW,
    mapY + (state.features.exit.y + 0.5) * cellH + 6);
  for (const seed of state.features.seeds) {
    if (state.seedsCollected.has(`${seed.x},${seed.y}`)) continue;
    if (!state.explored.has(`${seed.x},${seed.y}`)) continue;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(mapX + (seed.x + 0.5) * cellW, mapY + (seed.y + 0.5) * cellH, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.features.key && !state.hasKey
      && state.explored.has(`${state.features.key.x},${state.features.key.y}`)) {
    ctx.font = '13px Georgia, serif';
    ctx.fillText('🗝', mapX + (state.features.key.x + 0.5) * cellW,
      mapY + (state.features.key.y + 0.5) * cellH + 5);
  }
  for (const guard of state.guards) {
    ctx.fillStyle = '#ff6b5e';
    ctx.beginPath();
    ctx.arc(mapX + (guard.x + 0.5) * cellW, mapY + (guard.y + 0.5) * cellH, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ff8c5a';
  ctx.beginPath();
  ctx.arc(mapX + (state.player.x + 0.5) * cellW, mapY + (state.player.y + 0.5) * cellH, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const exploredPct = Math.round(
    (state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText(`Explored ${exploredPct}%   ·   ★ = exit`, x + 20, mapY + mapH + 30);

  const seedsDone = state.seedsCollected.size >= state.features.seeds.length;
  const seedsLeft = state.features.seeds.length - state.seedsCollected.size;
  const objective = seedsDone && (!state.features.key || state.hasKey)
    ? 'The gate is open — run for the ★ exit!'
    : seedsDone
      ? 'Seeds gathered — find the brass key!'
      : `Gather ${seedsLeft} more sun-seed${seedsLeft === 1 ? '' : 's'}${state.features.key && !state.hasKey ? ' + the brass key' : ''} to unbar the exit.`;
  ctx.fillStyle = '#ffd968';
  ctx.font = '700 16px Georgia, serif';
  const objectiveEnd = wrapText(ctx, objective, x + 20, mapY + mapH + 56, width - 40, 21);

  const boonText = state.boons && state.boons.length
    ? state.boons.map((b) => BOON_ICONS[b]).join(' ')
    : 'none yet — open a chest!';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText(`Boons: ${boonText}    🏆 ${state.achievements ? state.achievements.size : 0}/8`,
    x + 20, objectiveEnd + 27);

  const legend = [
    ['☀', '#ffd968', 'sun-seed  +250'],
    ...(state.features.key ? [['🗝', '#f0c75e', state.hasKey ? 'brass key  ✓ in hand' : 'brass key  +300']] : []),
    ['🧰', '#f0c75e', `treasure chest  +150 & a boon (${state.chestsOpened.size}/${(state.features.chests || []).length})`],
    ['💧', '#9fe8ff', `dew drop  +25  (${state.dewCollected.size}/${state.features.dew.length})`],
    ['✸', '#e87ba3', 'thorn patch  +5s'],
    ...(state.features.springs.length ? [['≋', '#57d7e8', 'spring  teleports']] : []),
    ...(state.guards.length ? [['⚙', '#ff6b5e', 'sentry  hunts when close!']] : []),
    ['★', '#ffd968', 'exit arch'],
  ];
  let ly = objectiveEnd + 55;
  for (const [icon, color, text] of legend) {
    ctx.fillStyle = color;
    ctx.font = '700 17px Georgia, serif';
    ctx.fillText(icon, x + 22, ly);
    ctx.fillStyle = '#cfdccb';
    ctx.font = '15px Georgia, serif';
    ctx.fillText(text, x + 54, ly);
    ly += 22;
  }

  ctx.fillStyle = '#9fb8a4';
  ctx.font = '14px Georgia, serif';
  const controls = [
    'Move: WASD / arrows · click a cell to walk',
    'SHIFT dash · H hint · P pause · R restart · M mute',
  ];
  let cy = y + height - 36;
  for (const line of controls) { ctx.fillText(line, x + 20, cy); cy += 21; }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cursorY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cursorY);
  return cursorY;
}

function drawStars(ctx, cx, cy, earned, total, now, state) {
  const elapsed = now - state.fadeStart;
  for (let i = 0; i < total; i++) {
    const x = cx + (i - (total - 1) / 2) * 74;
    const pop = Math.min(1, Math.max(0, (elapsed - 250 - i * 260) / 280));
    const scale = pop <= 0 ? 0.6 : 0.6 + Math.sin(pop * Math.PI) * 0.55 + pop * 0.4;
    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(scale, scale);
    ctx.font = '54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = i < earned && pop > 0 ? '#ffd968' : 'rgba(243,233,207,0.25)';
    if (i < earned && pop > 0) {
      ctx.shadowColor = 'rgba(255,217,104,0.8)';
      ctx.shadowBlur = 18;
    }
    ctx.fillText('★', 0, 19);
    ctx.restore();
  }
}

function gradeFor(stars, maxStars) {
  const ratio = stars / maxStars;
  if (ratio >= 0.92) return 'S';
  if (ratio >= 0.75) return 'A';
  if (ratio >= 0.58) return 'B';
  if (ratio >= 0.42) return 'C';
  return 'D';
}

// The title poster: a full-bleed illustrated scene — giant sun-seed,
// turning gear rings, hedge hills, the gardener and a sentry face to
// face — so the first frame already tells the story.
function drawTitlePoster(ctx, state, now) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1a4a52');
  sky.addColorStop(0.45, '#123a3e');
  sky.addColorStop(0.78, '#2e2138');
  sky.addColorStop(1, '#17102a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawGear(ctx, 128, 118, 128, now / 14000, 'rgba(217,164,65,0.20)', 16);
  drawGear(ctx, 1158, 108, 104, -now / 11000, 'rgba(217,164,65,0.18)', 14);
  drawGear(ctx, 640, 196, 168, now / 26000, 'rgba(217,164,65,0.13)', 18);
  drawGear(ctx, 1080, 640, 84, now / 9000, 'rgba(217,164,65,0.14)', 11);
  drawGear(ctx, 196, 656, 72, -now / 10000, 'rgba(217,164,65,0.14)', 10);
  // Hedge hills along the bottom, leaf-blobbed and flower-dotted.
  for (const [baseY, color, light] of [
    [640, '#1c4a36', '#2e6b4f'], [682, '#14382a', '#1c4a36'],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, VIEW.height);
    for (let x = 0; x <= VIEW.width; x += 40) {
      ctx.lineTo(x, baseY + Math.sin(x / 150 + baseY) * 26);
    }
    ctx.lineTo(VIEW.width, VIEW.height);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 90; i++) {
      const bx = hash(i, baseY, 4) * VIEW.width;
      const by = baseY + Math.sin(bx / 150 + baseY) * 26 + hash(i, baseY, 8) * 46;
      ctx.fillStyle = hash(i, baseY, 9) > 0.82 ? '#ffb7c9' : light;
      ctx.beginPath();
      ctx.arc(bx, by, 3 + hash(i, baseY, 12) * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Fireflies.
  for (let i = 0; i < 46; i++) {
    const x = hash(i, 21, 3) * VIEW.width + Math.sin(now / 1500 + i * 1.9) * 24;
    const y = hash(i, 29, 5) * 560 + Math.cos(now / 1900 + i * 2.1) * 16;
    ctx.fillStyle = `rgba(255,233,168,${(0.3 + 0.5 * Math.abs(Math.sin(now / 650 + i))).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(x, y, 1.8 + hash(i, 3, 9) * 2, 0, Math.PI * 2); ctx.fill();
  }
  drawSunSeed(ctx, 640, 148, 52, now);
  // The gardener and a sentry, face to face at poster scale.
  const fake = { ...state, moving: true, invulnUntil: 0, boons: ['shield'],
    player: { x: 0, y: 0, px: 0, py: 0, face: { x: 1, y: 0 } } };
  drawPlayer(ctx, fake, { size: 156, originX: 118, originY: 398 }, now);
  drawGuard(ctx, { x: 0, y: 0, px: 0, py: 0, face: { x: -1, y: 0 }, phase: 0.4, alert: true },
    { size: 156, originX: 1006, originY: 398 }, now);

  ctx.textAlign = 'center';
  const titleGrad = ctx.createLinearGradient(0, 196, 0, 386);
  titleGrad.addColorStop(0, '#fff3c4');
  titleGrad.addColorStop(0.55, '#ffd968');
  titleGrad.addColorStop(1, '#d98a1c');
  ctx.font = '700 104px Georgia, serif';
  ctx.strokeStyle = 'rgba(42,28,5,0.9)';
  ctx.lineWidth = 12;
  ctx.shadowColor = 'rgba(255,190,60,0.45)';
  ctx.shadowBlur = 34;
  ctx.strokeText('BRASSROOT', 640, 292);
  ctx.fillStyle = titleGrad;
  ctx.fillText('BRASSROOT', 640, 292);
  ctx.strokeText('LABYRINTH', 640, 392);
  ctx.fillText('LABYRINTH', 640, 392);
  ctx.shadowBlur = 0;
  ctx.fillStyle = INK;
  ctx.font = 'italic 23px Georgia, serif';
  ctx.fillText('A clockwork garden maze — five depths to the Gearheart', 640, 436);

  const chips = ['☀ sun-seeds', '🗝 brass key', '🧰 chest boons', '⚙ hunting sentries', '🏆 8 achievements'];
  ctx.font = '700 16px Georgia, serif';
  const widths = chips.map((c) => ctx.measureText(c).width + 34);
  let chipX = 640 - (widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 10) / 2;
  chips.forEach((chip, i) => {
    roundRect(ctx, chipX, 458, widths[i], 36, 18);
    ctx.fillStyle = 'rgba(9,34,38,0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,164,65,0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(chip, chipX + widths[i] / 2, 482);
    chipX += widths[i] + 10;
  });

  ctx.fillStyle = '#cfe0cb';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Gather every seed, crack chests for boons, dash past the sentries — earn ★★★ per depth!',
    640, 528);
  for (const button of DIFF_BUTTONS) {
    const selected = state.difficulty === button.id;
    roundRect(ctx, button.x, button.y, button.w, button.h, 23);
    ctx.fillStyle = selected ? BRASS : 'rgba(10,34,38,0.92)';
    ctx.fill();
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = selected ? '#2a1c05' : INK;
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText(button.id[0].toUpperCase() + button.id.slice(1),
      button.x + button.w / 2, button.y + 30);
  }
  if (state.best > 0) {
    ctx.fillStyle = '#ffd968';
    ctx.font = '700 16px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`★ Best score  ${state.best}`, 36, 690);
    ctx.textAlign = 'center';
  }
  drawButton(ctx, '▶  Press ENTER or click to begin', 622);
}

function drawOverlay(ctx, state, now) {
  if (state.mode === 'playing') return;
  if (state.mode === 'title') { drawTitlePoster(ctx, state, now); return; }
  ctx.fillStyle = 'rgba(4,16,18,0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 680;
  const h = state.mode === 'victory' ? 470 : 420;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  roundRect(ctx, x, y, w, h, 22);
  const cardGrad = ctx.createLinearGradient(x, y, x, y + h);
  cardGrad.addColorStop(0, 'rgba(13,46,50,0.97)');
  cardGrad.addColorStop(1, 'rgba(7,28,32,0.97)');
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  ctx.stroke();
  drawGear(ctx, x + 46, y + 46, 26, now / 6000, 'rgba(217,164,65,0.5)', 5);
  drawGear(ctx, x + w - 46, y + 46, 26, -now / 6000, 'rgba(217,164,65,0.5)', 5);
  ctx.textAlign = 'center';

  if (state.mode === 'paused') {
    ctx.fillStyle = INK;
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText('Paused', VIEW.width / 2, y + 110);
    ctx.font = '20px Georgia, serif';
    ctx.fillText('The gears hold their breath…', VIEW.width / 2, y + 158);
    ctx.font = '17px Georgia, serif';
    ctx.fillStyle = '#b8c9b8';
    ctx.fillText('H hint · R restart depth · M mute · T title', VIEW.width / 2, y + 200);
    drawButton(ctx, 'Press P or ENTER to resume', y + h - 110);
  } else if (state.mode === 'depthClear') {
    ctx.fillStyle = '#ffd968';
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText(`Depth ${state.depth + 1} cleared!`, VIEW.width / 2, y + 84);
    drawStars(ctx, VIEW.width / 2, y + 140, state.lastStars, 3, now, state);
    drawRunStats(ctx, state, y + 196);
    drawButton(ctx, `▶  ENTER — descend to Depth ${state.depth + 2}`, y + h - 84);
  } else if (state.mode === 'victory') {
    const starsTotal = state.depthStars.reduce((sum, s) => sum + (s || 0), 0);
    const maxStars = state.levelsTotal * 3;
    ctx.fillStyle = '#ffd968';
    ctx.font = '700 46px Georgia, serif';
    ctx.fillText('You escaped the garden!', VIEW.width / 2, y + 72);
    drawStars(ctx, VIEW.width / 2 - 70, y + 140, Math.round(starsTotal / state.levelsTotal), 3, now, state);
    // Grade medallion with sun rays.
    const gx = VIEW.width / 2 + 165;
    const gy = y + 140;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(now / 5000);
    ctx.fillStyle = 'rgba(255,217,104,0.5)';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(0, -66);
      ctx.lineTo(9, -44);
      ctx.lineTo(-9, -44);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    const medal = ctx.createRadialGradient(gx - 14, gy - 16, 4, gx, gy, 50);
    medal.addColorStop(0, '#ffe9a8');
    medal.addColorStop(1, '#c98f2a');
    ctx.beginPath(); ctx.arc(gx, gy, 48, 0, Math.PI * 2);
    ctx.fillStyle = medal;
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#2a1c05';
    ctx.font = '700 56px Georgia, serif';
    ctx.fillText(gradeFor(starsTotal, maxStars), gx, gy + 20);
    ctx.fillStyle = '#ffd968';
    ctx.font = '700 19px Georgia, serif';
    ctx.fillText(`★ ${starsTotal} / ${maxStars} stars${state.newBest ? '   ·   NEW BEST!' : ''}`,
      VIEW.width / 2, y + 202);
    drawRunStats(ctx, state, y + 236);
    // Achievement wall: earned icons glow, the rest stay silhouetted.
    const all = ['☀', '🧰', '💧', '👻', '⚡', '💨', '🌻', '⚙'];
    const ids = ['first-seed', 'treasure', 'dew10', 'ghost', 'swift', 'dasher', 'full-bloom', 'heartbreaker'];
    ctx.font = '700 14px Georgia, serif';
    ctx.fillStyle = '#9fb8a4';
    ctx.fillText(`ACHIEVEMENTS  ${state.achievements ? state.achievements.size : 0} / 8`,
      VIEW.width / 2, y + 348);
    ids.forEach((id, i) => {
      const ax = VIEW.width / 2 + (i - 3.5) * 56;
      const earned = state.achievements && state.achievements.has(id);
      ctx.beginPath(); ctx.arc(ax, y + 378, 23, 0, Math.PI * 2);
      ctx.fillStyle = earned ? 'rgba(217,164,65,0.3)' : 'rgba(243,233,207,0.07)';
      ctx.fill();
      ctx.strokeStyle = earned ? BRASS : 'rgba(243,233,207,0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.save();
      if (!earned) ctx.globalAlpha = 0.3;
      ctx.font = '22px Georgia, serif';
      ctx.fillText(all[i], ax, y + 386);
      ctx.restore();
    });
    drawButton(ctx, '▶  ENTER — play again   (T for title)', y + h - 62);
  }
}

function drawRunStats(ctx, state, topY) {
  ctx.fillStyle = INK;
  ctx.font = '20px Georgia, serif';
  const rows = [
    `Time  ${formatTime(state.timerSec)}      Steps  ${state.steps} (par ${state.par})`,
    `💧 Dew ${state.stats.dew}   🧰 Chests ${state.stats.chests || 0}   💨 Dashes ${state.stats.dashes || 0}   ⚙ Caught ${state.stats.caught}`,
    `Score  ${state.score}${state.best ? `      Best  ${state.best}` : ''}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW.width / 2, topY + i * 34));
}

function drawButton(ctx, text, y) {
  const w = 470;
  const x = (VIEW.width - w) / 2;
  roundRect(ctx, x, y, w, 52, 26);
  const grad = ctx.createLinearGradient(x, y, x, y + 52);
  grad.addColorStop(0, '#eec25e');
  grad.addColorStop(1, '#c98f2a');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.fillStyle = '#2a1c05';
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, y + 34);
}

function drawFloaters(ctx, state, geo, now) {
  for (const f of state.floaters || []) {
    const age = (now - f.born) / 1500;
    if (age < 0 || age > 1) continue;
    const c = cellCenter(geo, f);
    ctx.save();
    ctx.globalAlpha = age < 0.15 ? age / 0.15 : 1 - Math.max(0, age - 0.6) / 0.4;
    ctx.font = `700 ${Math.max(15, geo.size * 0.42)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(6,24,27,0.85)';
    ctx.lineWidth = 4;
    const y = c.y - geo.size * 0.55 - age * 46;
    ctx.strokeText(f.text, c.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, c.x, y);
    ctx.restore();
  }
}

function drawBanner(ctx, state, now) {
  if (state.mode !== 'playing' || now > state.bannerUntil) return;
  const remain = state.bannerUntil - now;
  const alpha = Math.min(1, remain / 500, (1900 - remain) / 250 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = 'center';
  ctx.font = '700 21px Georgia, serif';
  ctx.fillStyle = '#ffd968';
  ctx.fillText(`— D E P T H   ${state.depth + 1}   O F   ${state.levelsTotal} —`,
    MAZE_RECT.x + MAZE_RECT.width / 2, 300);
  ctx.font = '700 58px Georgia, serif';
  ctx.strokeStyle = 'rgba(6,24,27,0.8)';
  ctx.lineWidth = 8;
  ctx.strokeText(state.level.name, MAZE_RECT.x + MAZE_RECT.width / 2, 362);
  const grad = ctx.createLinearGradient(0, 312, 0, 368);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(1, '#e8a51c');
  ctx.fillStyle = grad;
  ctx.fillText(state.level.name, MAZE_RECT.x + MAZE_RECT.width / 2, 362);
  ctx.restore();
}

function drawToast(ctx, state, now) {
  if (!state.toast) return;
  const age = now - state.toast.born;
  if (age > 4200) return;
  const slide = Math.min(1, age / 320);
  const fade = age > 3700 ? 1 - (age - 3700) / 500 : 1;
  const w = 330;
  const x = 24 - (1 - slide) * (w + 40);
  const y = VIEW.height - 92;
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  roundRect(ctx, x, y, w, 66, 14);
  ctx.fillStyle = 'rgba(9,34,38,0.95)';
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.font = '30px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.toast.icon, x + 16, y + 44);
  ctx.fillStyle = '#ffd968';
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText('ACHIEVEMENT UNLOCKED', x + 62, y + 24);
  ctx.fillStyle = INK;
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText(state.toast.name, x + 62, y + 50);
  ctx.restore();
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti || []) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

function drawMessage(ctx, state, now) {
  if (!state.message || now > state.messageUntil) return;
  const fade = Math.min(1, (state.messageUntil - now) / 350);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = '700 23px Georgia, serif';
  const w = ctx.measureText(state.message).width + 48;
  const x = MAZE_RECT.x + (MAZE_RECT.width - w) / 2;
  roundRect(ctx, x, MAZE_RECT.y + 14, w, 46, 23);
  ctx.fillStyle = 'rgba(9,34,38,0.92)';
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd968';
  ctx.textAlign = 'center';
  ctx.fillText(state.message, MAZE_RECT.x + MAZE_RECT.width / 2, MAZE_RECT.y + 45);
  ctx.restore();
}

export function render(ctx, state, now) {
  drawBackdrop(ctx, state, now);
  drawHud(ctx, state);
  const geo = cellGeometry(state.maze);

  ctx.save();
  if (now < state.shakeUntil) {
    const strength = (state.shakeUntil - now) / 420 * 7;
    ctx.translate(Math.sin(now / 31) * strength, Math.cos(now / 27) * strength);
  }
  roundRect(ctx, MAZE_RECT.x - 8, MAZE_RECT.y - 8, MAZE_RECT.width + 16, MAZE_RECT.height + 16, 18);
  ctx.fillStyle = 'rgba(6,24,27,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, MAZE_RECT.x - 8, MAZE_RECT.y - 8, MAZE_RECT.width + 16, MAZE_RECT.height + 16, 18);
  ctx.clip();
  drawFloor(ctx, state, geo);
  drawTrailAndHint(ctx, state, geo, now);
  drawWalls(ctx, state, geo);
  drawFeatures(ctx, state, geo, now);
  for (const guard of state.guards) drawGuard(ctx, guard, geo, now);
  drawPlayer(ctx, state, geo, now);
  drawParticles(ctx, state, geo);
  drawDarkness(ctx, state, geo, now);
  drawFloaters(ctx, state, geo, now);
  ctx.restore();
  ctx.restore();

  drawPanel(ctx, state);
  drawMessage(ctx, state, now);
  drawBanner(ctx, state, now);
  drawToast(ctx, state, now);

  if (now < state.flashUntil) {
    const alpha = (state.flashUntil - now) / 380 * 0.32;
    const grad = ctx.createRadialGradient(640, 360, 320, 640, 360, 780);
    grad.addColorStop(0, 'rgba(255,60,40,0)');
    grad.addColorStop(1, `rgba(255,60,40,${alpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  drawOverlay(ctx, state, now);
  drawConfetti(ctx, state);

  // Soft fade whenever a depth loads or clears.
  const fadeElapsed = now - state.fadeStart;
  if (fadeElapsed >= 0 && fadeElapsed < 450 && state.mode !== 'title') {
    ctx.fillStyle = `rgba(3,12,14,${(0.55 * (1 - fadeElapsed / 450)).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
