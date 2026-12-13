// Canvas rendering for Brassroot Labyrinth v4: six themed depths, hedge
// walls with brass trim, a poster title screen with a living sky, portal
// pads, breathing gear gates, a combo meter, a garden-ledger victory
// table and an optional touch D-pad. Everything is drawn, nothing is
// loaded — the garden renders fully offline.

export const VIEW = { width: 1280, height: 720 };
export const MAZE_RECT = { x: 28, y: 108, width: 864, height: 584 };
export const PANEL_RECT = { x: 916, y: 108, width: 336, height: 584 };

const INK = '#f3e9cf';
const BRASS = '#d9a441';
const GOLD = '#ffd968';

const THEMES = {
  dawn: {
    sky: ['#1d5c4d', '#123c3a', '#0a2426'], floor: ['#2e6852', '#265a46'],
    floorDark: ['#1a3d40', '#16353a'], leaf: '#3a8262', leafDark: '#1c4a36',
    leafLight: '#57a87c', flower: '#ffb7c9', darkness: 0.22, accent: '#8fe3b0',
  },
  dusk: {
    sky: ['#4a2a52', '#33203f', '#1d1428'], floor: ['#664f57', '#59434c'],
    floorDark: ['#382c3e', '#312636'], leaf: '#96683c', leafDark: '#5c3d20',
    leafLight: '#c08b4e', flower: '#ffd28a', darkness: 0.3, accent: '#ffb3d1',
  },
  mist: {
    sky: ['#1a3d47', '#122b34', '#0a1c23'], floor: ['#38606a', '#30535c'],
    floorDark: ['#1d3a42', '#19323a'], leaf: '#46857a', leafDark: '#25544c',
    leafLight: '#63ab9c', flower: '#bfe9ff', darkness: 0.42, accent: '#9fe8ff',
  },
  night: {
    sky: ['#23204a', '#171438', '#0c0a22'], floor: ['#403b6b', '#37325e'],
    floorDark: ['#26224a', '#201d40'], leaf: '#55559c', leafDark: '#303064',
    leafLight: '#7a7ac4', flower: '#e3c8ff', darkness: 0.48, accent: '#c8b8ff',
  },
  gearheart: {
    sky: ['#4a1f2b', '#33141f', '#1c0a12'], floor: ['#6b3b47', '#5e333e'],
    floorDark: ['#40222c', '#371c25'], leaf: '#96683c', leafDark: '#5c3d20',
    leafLight: '#d9a441', flower: '#ffb7c9', darkness: 0.46, accent: '#ffb35e',
  },
  sunspire: {
    sky: ['#7a4a7e', '#4a3566', '#2a2044'], floor: ['#6e4f7a', '#60456c'],
    floorDark: ['#402c4a', '#372640'], leaf: '#a87f3f', leafDark: '#6e5223',
    leafLight: '#e0b45e', flower: '#ffe9a8', darkness: 0.34, accent: '#ffe9a8',
  },
};

export const MODE_BUTTONS = [
  { id: 'story', label: '✿ Story Garden', x: 378, y: 446, w: 252, h: 46 },
  { id: 'daily', label: '☀ Daily Garden', x: 650, y: 446, w: 252, h: 46 },
];
export const DIFF_BUTTONS = ['easy', 'normal', 'hard'].map((id, i) => ({
  id, x: 401 + i * 164, y: 506, w: 150, h: 44,
}));

// Touch controls: D-pad bottom-left over the maze, actions bottom-right.
export const TOUCH_BUTTONS = [
  { id: 'up', dir: 0, label: '▲', x: 104, y: 520, w: 56, h: 56 },
  { id: 'left', dir: 3, label: '◀', x: 44, y: 580, w: 56, h: 56 },
  { id: 'down', dir: 2, label: '▼', x: 104, y: 580, w: 56, h: 56 },
  { id: 'right', dir: 1, label: '▶', x: 164, y: 580, w: 56, h: 56 },
  { id: 'dash', label: '💨', x: 1092, y: 580, w: 56, h: 56 },
  { id: 'portal', label: '◎', x: 1156, y: 580, w: 56, h: 56 },
  { id: 'hint', label: '✦', x: 1156, y: 516, w: 56, h: 56 },
];

const BOON_ICONS = { shield: '🛡', boots: '🥾', chrono: '⏳' };

export function cellGeometry(maze) {
  const size = Math.min(MAZE_RECT.width / maze.cols, MAZE_RECT.height / maze.rows);
  const width = size * maze.cols;
  const height = size * maze.rows;
  return {
    size, width, height,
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
  const total = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${
    String(total % 60).padStart(2, '0')}`;
}

function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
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
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32);
    ctx.lineTo(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18);
    ctx.stroke();
  }
  ctx.restore();
}

function themeOf(state) {
  return THEMES[state.level.theme] || THEMES.dawn;
}

function drawBackdrop(ctx, state, now) {
  const theme = themeOf(state);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, theme.sky[0]);
  grad.addColorStop(0.55, theme.sky[1]);
  grad.addColorStop(1, theme.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Slow aurora ribbons drifting behind the garden.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = -40; x <= VIEW.width + 40; x += 40) {
      const y = 90 + band * 70
        + Math.sin(x / 260 + now / 4200 + band * 1.7) * 34;
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = band === 1
      ? 'rgba(255,217,104,0.05)' : 'rgba(120,230,200,0.055)';
    ctx.lineWidth = 46 - band * 10;
    ctx.stroke();
  }
  ctx.restore();

  const t = now / 1000;
  drawGear(ctx, 90, 120, 120, t * 0.05, 'rgba(217,164,65,0.13)', 15);
  drawGear(ctx, 1210, 90, 150, -t * 0.04, 'rgba(217,164,65,0.11)', 17);
  drawGear(ctx, 1180, 660, 105, t * 0.06, 'rgba(217,164,65,0.09)', 13);
  drawGear(ctx, 70, 680, 85, -t * 0.07, 'rgba(217,164,65,0.08)', 11);

  // Fireflies / drifting spores.
  for (let i = 0; i < 46; i++) {
    const fx = (hash(i, 7, 3) * VIEW.width
      + now * 0.008 * (1 + hash(i, 1))) % VIEW.width;
    const fy = hash(i, 13, 5) * VIEW.height
      + Math.sin(now / 900 + i * 1.3) * 12;
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(now / 700 + i * 2.1));
    ctx.fillStyle = `rgba(255,233,168,${tw * 0.5})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 1.6 + hash(i, 3) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function hudChip(ctx, x, label, value, accent = false) {
  const w = 146;
  ctx.fillStyle = 'rgba(8,26,28,0.82)';
  roundRect(ctx, x, 18, w, 66, 12);
  ctx.fill();
  ctx.strokeStyle = accent ? GOLD : 'rgba(217,164,65,0.75)';
  ctx.lineWidth = accent ? 2.4 : 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(243,233,207,0.72)';
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, 40);
  ctx.fillStyle = accent ? GOLD : INK;
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText(value, x + w / 2, 70);
  return x + w + 12;
}

function drawHud(ctx, state, now) {
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '700 33px Georgia, serif';
  ctx.fillText('⚙ Brassroot Labyrinth', 28, 52);
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillStyle = 'rgba(243,233,207,0.82)';
  const modeTag = state.runMode === 'daily' ? ' · ☀ daily' : '';
  ctx.fillText(`${state.level.tagline}${modeTag}`, 30, 80);

  let x = 470;
  const sunLeft = state.level.parTime - state.timerSec;
  x = hudChip(ctx, x, 'TIME', formatTime(state.timerSec));
  x = hudChip(ctx, x, 'SUN-CLOCK',
    sunLeft > 0 ? `⏱ ${formatTime(sunLeft)}` : '⏱ —', sunLeft > 0);
  const seeds = state.features.seeds.length;
  const got = state.seedsCollected.size;
  const keyMark = state.features.key ? (state.hasKey ? ' 🗝✓' : ' 🗝·') : '';
  x = hudChip(ctx, x, 'SUN-SEEDS',
    `${'●'.repeat(got)}${'○'.repeat(Math.max(0, seeds - got))}${keyMark}`);
  x = hudChip(ctx, x, 'DEPTH', `${state.depth + 1} / ${state.levelsTotal}`);
  hudChip(ctx, x, 'SCORE', String(state.score));

  // Combo meter under the chips: chain count + shrinking window bar.
  if (state.combo >= 2 && now < state.comboUntil) {
    const frac = Math.max(0, (state.comboUntil - now) / 4000);
    const cx = 470;
    const barW = 462;
    ctx.fillStyle = 'rgba(40,18,8,0.9)';
    roundRect(ctx, cx, 86, barW, 20, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,179,94,0.8)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const grad = ctx.createLinearGradient(cx, 0, cx + barW, 0);
    grad.addColorStop(0, '#ff8a3d');
    grad.addColorStop(1, GOLD);
    ctx.fillStyle = grad;
    roundRect(ctx, cx + 2, 88, Math.max(14, (barW - 4) * frac), 16, 8);
    ctx.fill();
    ctx.font = '700 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(42,22,8,0.9)';
    ctx.lineWidth = 3.5;
    ctx.strokeText(`🔥 COMBO ×${state.combo} — chain the next pickup!`,
      cx + barW / 2, 100);
    ctx.fillStyle = '#fff3c4';
    ctx.fillText(`🔥 COMBO ×${state.combo} — chain the next pickup!`,
      cx + barW / 2, 100);
  }
}

function drawFloor(ctx, state, geo) {
  const theme = themeOf(state);
  ctx.save();
  roundRect(ctx, MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height, 16);
  ctx.clip();
  ctx.fillStyle = theme.floorDark[0];
  ctx.fillRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height);
  for (let y = 0; y < state.maze.rows; y++) {
    for (let x = 0; x < state.maze.cols; x++) {
      const explored = state.explored.has(`${x},${y}`);
      const palette = explored ? theme.floor : theme.floorDark;
      ctx.fillStyle = palette[(x + y) % 2];
      ctx.fillRect(geo.originX + x * geo.size, geo.originY + y * geo.size,
        geo.size + 1, geo.size + 1);
      if (explored && hash(x, y, 11) > 0.72) {
        const cx = geo.originX + (x + 0.2 + hash(x, y, 12) * 0.6) * geo.size;
        const cy = geo.originY + (y + 0.2 + hash(x, y, 13) * 0.6) * geo.size;
        ctx.strokeStyle = theme.leafLight;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - 3, cy - 5);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + 3, cy - 6);
        ctx.stroke();
        if (hash(x, y, 14) > 0.8) {
          ctx.fillStyle = theme.flower;
          ctx.beginPath();
          ctx.arc(cx, cy - 7, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(217,164,65,0.8)';
  ctx.lineWidth = 2.4;
  roundRect(ctx, MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height, 16);
  ctx.stroke();
}

function wallSegments(state, geo) {
  const segments = [];
  for (const cell of state.maze.cells) {
    const x0 = geo.originX + cell.x * geo.size;
    const y0 = geo.originY + cell.y * geo.size;
    const x1 = x0 + geo.size;
    const y1 = y0 + geo.size;
    if (cell.walls.n) segments.push([x0, y0, x1, y0, cell.x, cell.y, 0]);
    if (cell.walls.w) segments.push([x0, y0, x0, y1, cell.x, cell.y, 1]);
    if (cell.x === state.maze.cols - 1 && cell.walls.e) {
      segments.push([x1, y0, x1, y1, cell.x, cell.y, 2]);
    }
    if (cell.y === state.maze.rows - 1 && cell.walls.s) {
      segments.push([x0, y1, x1, y1, cell.x, cell.y, 3]);
    }
  }
  return segments;
}

function drawWalls(ctx, state, geo) {
  const theme = themeOf(state);
  const segments = wallSegments(state, geo);
  ctx.save();
  ctx.lineCap = 'round';
  const passes = [
    { width: geo.size * 0.38, style: 'rgba(0,0,0,0.35)', offset: geo.size * 0.05 },
    { width: geo.size * 0.34, style: theme.leafDark, offset: geo.size * 0.03 },
    { width: geo.size * 0.25, style: theme.leaf, offset: 0 },
    { width: geo.size * 0.1, style: theme.leafLight, offset: -geo.size * 0.045 },
  ];
  for (const pass of passes) {
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = Math.max(3, pass.width);
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of segments) {
      ctx.moveTo(x0, y0 + pass.offset);
      ctx.lineTo(x1, y1 + pass.offset);
    }
    ctx.stroke();
  }
  for (const [x0, y0, x1, y1, cx, cy, side] of segments) {
    for (let i = 0; i < 3; i++) {
      const h = hash(cx, cy, side * 40 + i);
      if (h < 0.45) continue;
      const t = 0.18 + h * 0.64;
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t - geo.size * 0.06;
      ctx.fillStyle = h > 0.86 ? theme.flower : theme.leafLight;
      ctx.beginPath();
      ctx.arc(px, py, h > 0.86 ? 2.8 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function glowDot(ctx, cx, cy, r, color) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.6);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawSunSeed(ctx, cx, cy, r, now) {
  const pulse = 1 + Math.sin(now / 280) * 0.1;
  glowDot(ctx, cx, cy, r, 'rgba(255,217,104,0.5)');
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(now / 2400);
  ctx.fillStyle = GOLD;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.55 * pulse);
    ctx.lineTo(r * 0.22, -r * 0.2);
    ctx.lineTo(-r * 0.22, -r * 0.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const grad = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, 1,
    cx, cy, r * 0.62 * pulse);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(0.6, GOLD);
  grad.addColorStop(1, '#e08a1e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.58 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath();
  ctx.arc(cx - r * 0.18, cy - r * 0.05, r * 0.07, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.18, cy - r * 0.05, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = Math.max(1.2, r * 0.07);
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.08, r * 0.24, 0.25, Math.PI - 0.25);
  ctx.stroke();
}

function drawKey(ctx, cx, cy, size, now) {
  const bob = Math.sin(now / 360) * size * 0.05;
  glowDot(ctx, cx, cy + bob, size * 0.3, 'rgba(232,182,76,0.45)');
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(-0.6);
  ctx.strokeStyle = '#e8b64c';
  ctx.lineWidth = Math.max(2.4, size * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-size * 0.16, 0, size * 0.15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.02, 0);
  ctx.lineTo(size * 0.34, 0);
  ctx.moveTo(size * 0.24, 0);
  ctx.lineTo(size * 0.24, size * 0.16);
  ctx.moveTo(size * 0.34, 0);
  ctx.lineTo(size * 0.34, size * 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawDew(ctx, cx, cy, size, now, seed) {
  const bob = Math.sin(now / 420 + seed * 2.3) * size * 0.04;
  ctx.save();
  ctx.translate(cx, cy + bob);
  const r = size * 0.17;
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.5, 1, 0, 0, r * 1.5);
  grad.addColorStop(0, '#e8fbff');
  grad.addColorStop(0.55, '#7fd4f2');
  grad.addColorStop(1, '#2e7fb8');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.5);
  ctx.bezierCurveTo(r, -r * 0.4, r * 0.9, r * 0.7, 0, r);
  ctx.bezierCurveTo(-r * 0.9, r * 0.7, -r, -r * 0.4, 0, -r * 1.5);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.25, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawThorn(ctx, cx, cy, size) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#e87ba3';
  ctx.lineWidth = Math.max(1.8, size * 0.06);
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const r1 = size * 0.1;
    const r2 = size * (0.3 + hash(i, 3) * 0.12);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.fillStyle = '#c94f7e';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpring(ctx, cx, cy, size, now) {
  const squash = 1 + Math.sin(now / 300) * 0.08;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, squash);
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = ring % 2 ? '#57d7e8' : '#2e9db8';
    ctx.lineWidth = Math.max(2, size * 0.07);
    ctx.beginPath();
    ctx.ellipse(0, size * (0.16 - ring * 0.13),
      size * (0.34 - ring * 0.07), size * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#bdf3fb';
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.14, size * 0.13, size * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPortal(ctx, cx, cy, size, now, index) {
  const hue = index % 2 ? '#9fe8ff' : '#c8b8ff';
  glowDot(ctx, cx, cy, size * 0.42, index % 2
    ? 'rgba(87,215,232,0.4)' : 'rgba(160,130,255,0.42)');
  ctx.save();
  ctx.translate(cx, cy);
  for (let ring = 0; ring < 3; ring++) {
    ctx.save();
    ctx.rotate(now / (700 + ring * 350) * (ring % 2 ? -1 : 1));
    ctx.strokeStyle = hue;
    ctx.globalAlpha = 0.95 - ring * 0.22;
    ctx.lineWidth = Math.max(2, size * (0.075 - ring * 0.014));
    ctx.setLineDash([size * 0.22, size * 0.13]);
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.4 - ring * 0.1), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff';
  ctx.font = `700 ${Math.round(size * 0.42)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('◎', 0, 1);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function drawChest(ctx, cx, cy, size, opened) {
  ctx.save();
  ctx.translate(cx, cy);
  const w = size * 0.66;
  const h = size * 0.5;
  if (!opened) glowDot(ctx, 0, 0, size * 0.34, 'rgba(255,217,104,0.35)');
  ctx.fillStyle = opened ? '#6e4a26' : '#8a5a2c';
  roundRect(ctx, -w / 2, -h * 0.1, w, h * 0.62, 4);
  ctx.fill();
  ctx.fillStyle = opened ? '#7d552e' : '#a06a34';
  ctx.beginPath();
  if (opened) {
    ctx.save();
    ctx.translate(-w / 2, -h * 0.1);
    ctx.rotate(-0.9);
    roundRect(ctx, 0, -h * 0.42, w, h * 0.42, 6);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.08, w * 0.36, h * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.arc(0, -h * 0.08, w / 2, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = Math.max(1.8, size * 0.055);
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h * 0.08);
  ctx.lineTo(w / 2, -h * 0.08);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  roundRect(ctx, -size * 0.07, -h * 0.2, size * 0.14, size * 0.2, 3);
  ctx.fill();
  ctx.restore();
}

function drawExit(ctx, state, geo, now) {
  const exit = state.features.exit;
  const { x: cx, y: cy } = cellCenter(geo, exit);
  const size = geo.size;
  const open = state.seedsCollected.size >= state.features.seeds.length
    && (!state.features.key || state.hasKey);
  if (open) glowDot(ctx, cx, cy, size * 0.55, 'rgba(255,217,104,0.55)');
  ctx.save();
  ctx.translate(cx, cy);
  // Arch pillars + lintel.
  ctx.fillStyle = open ? '#a87f3f' : '#5e4a30';
  roundRect(ctx, -size * 0.42, -size * 0.34, size * 0.16, size * 0.78, 4);
  ctx.fill();
  roundRect(ctx, size * 0.26, -size * 0.34, size * 0.16, size * 0.78, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -size * 0.3, size * 0.42, Math.PI, 0);
  ctx.lineTo(size * 0.42, -size * 0.14);
  ctx.arc(0, -size * 0.3, size * 0.26, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  // Doorway glow / barred dark.
  const grad = ctx.createLinearGradient(0, -size * 0.4, 0, size * 0.45);
  if (open) {
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(1, '#e8a83e');
  } else {
    grad.addColorStop(0, '#241a20');
    grad.addColorStop(1, '#120c12');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-size * 0.26, size * 0.44);
  ctx.lineTo(-size * 0.26, -size * 0.28);
  ctx.arc(0, -size * 0.28, size * 0.26, Math.PI, 0);
  ctx.lineTo(size * 0.26, size * 0.44);
  ctx.closePath();
  ctx.fill();
  if (!open) {
    ctx.strokeStyle = '#8a8f9a';
    ctx.lineWidth = Math.max(2, size * 0.06);
    for (const bx of [-0.15, 0, 0.15]) {
      ctx.beginPath();
      ctx.moveTo(size * bx, -size * 0.42);
      ctx.lineTo(size * bx, size * 0.44);
      ctx.stroke();
    }
    ctx.font = `${Math.round(size * 0.34)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('🔒', 0, size * 0.12);
  } else {
    const tw = 0.7 + Math.sin(now / 240) * 0.3;
    ctx.fillStyle = `rgba(122,74,18,${tw})`;
    ctx.font = `700 ${Math.round(size * 0.44)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('★', 0, size * 0.18);
  }
  ctx.fillStyle = open ? GOLD : 'rgba(243,233,207,0.75)';
  ctx.font = `700 ${Math.max(10, Math.round(size * 0.3))}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', 0, -size * 0.52);
  ctx.restore();
}

// Gear gates sit on a passage between two cells: a brass portcullis that
// breathes open and shut on its clock, blinking before it closes.
function drawGearGates(ctx, state, geo, now) {
  for (const gate of state.features.gearGates) {
    const a = cellCenter(geo, { x: gate.ax, y: gate.ay });
    const b = cellCenter(geo, { x: gate.bx, y: gate.by });
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const vertical = gate.ax !== gate.bx; // passage runs east-west
    const t = (state.depthClockSec + gate.phase * 3) % 6;
    const openFrac = t < 3 ? 1 : 0;
    const warning = t > 2.2 && t < 3;
    const blink = warning && Math.floor(now / 160) % 2 === 0;
    const size = geo.size;
    ctx.save();
    ctx.translate(mx, my);
    if (!vertical) ctx.rotate(Math.PI / 2);
    // Frame posts.
    ctx.fillStyle = '#6e5223';
    roundRect(ctx, -size * 0.09, -size * 0.52, size * 0.18, size * 0.2, 3);
    ctx.fill();
    roundRect(ctx, -size * 0.09, size * 0.32, size * 0.18, size * 0.2, 3);
    ctx.fill();
    // Portcullis bars slide sideways as the gate opens.
    const slide = openFrac * size * 0.34;
    ctx.strokeStyle = blink ? '#ff6b5e' : (openFrac ? '#c8b8ff' : BRASS);
    ctx.lineWidth = Math.max(2.2, size * 0.07);
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const yy = i * size * 0.19;
      ctx.beginPath();
      ctx.moveTo(-size * 0.05 + slide * (i % 2 ? 1 : -1) * 0.4, yy);
      ctx.lineTo(size * 0.05 + slide * (i % 2 ? 1 : -1) * 0.4, yy);
      ctx.stroke();
      if (!openFrac) {
        ctx.beginPath();
        ctx.moveTo(0, yy - size * 0.09);
        ctx.lineTo(0, yy + size * 0.09);
        ctx.stroke();
      }
    }
    // The little gear that drives it, always turning.
    drawGear(ctx, 0, -size * 0.62, size * 0.14, now / 600 * (gate.phase ? -1 : 1),
      blink ? '#ff6b5e' : BRASS, Math.max(1.6, size * 0.045));
    ctx.restore();
  }
}

function drawFeatures(ctx, state, geo, now) {
  const f = state.features;
  const size = geo.size;
  const seen = (cell) => state.explored.has(`${cell.x},${cell.y}`);
  drawExit(ctx, state, geo, now);
  f.portals.forEach((pad, i) => {
    if (!seen(pad)) return;
    const c = cellCenter(geo, pad);
    drawPortal(ctx, c.x, c.y, size, now, i);
  });
  for (const spring of f.springs) {
    if (!seen(spring)) continue;
    const c = cellCenter(geo, spring);
    drawSpring(ctx, c.x, c.y, size, now);
  }
  for (const thorn of f.thorns) {
    if (!seen(thorn)) continue;
    const c = cellCenter(geo, thorn);
    drawThorn(ctx, c.x, c.y, size);
  }
  f.dew.forEach((drop, i) => {
    if (state.dewCollected.has(`${drop.x},${drop.y}`) || !seen(drop)) return;
    const c = cellCenter(geo, drop);
    drawDew(ctx, c.x, c.y, size, now, i);
  });
  for (const chest of f.chests) {
    if (!seen(chest)) continue;
    const c = cellCenter(geo, chest);
    drawChest(ctx, c.x, c.y, size,
      state.chestsOpened.has(`${chest.x},${chest.y}`));
  }
  for (const seed of f.seeds) {
    if (state.seedsCollected.has(`${seed.x},${seed.y}`)) continue;
    const c = cellCenter(geo, seed);
    // Seeds glimmer through the dark: a beacon even before discovery.
    if (!seen(seed)) {
      glowDot(ctx, c.x, c.y, size * 0.3, 'rgba(255,217,104,0.28)');
      continue;
    }
    drawSunSeed(ctx, c.x, c.y, size * 0.42, now);
  }
  if (f.key && !state.hasKey) {
    const c = cellCenter(geo, f.key);
    if (seen(f.key)) drawKey(ctx, c.x, c.y, size, now);
    else glowDot(ctx, c.x, c.y, size * 0.26, 'rgba(232,182,76,0.25)');
  }
  drawGearGates(ctx, state, geo, now);
}

function drawGuard(ctx, guard, geo, now) {
  const cx = geo.originX + (guard.px + 0.5) * geo.size;
  const cy = geo.originY + (guard.py + 0.5) * geo.size;
  const s = geo.size;
  const bob = Math.sin(now / 220 + guard.phase * 9) * s * 0.03;
  ctx.save();
  ctx.translate(cx, cy + bob);
  // Shadow + alert ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.38, s * 0.3, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  if (guard.alert) {
    ctx.strokeStyle = `rgba(255,107,94,${0.55 + Math.sin(now / 130) * 0.35})`;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.52, now / 500, now / 500 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Dome body.
  const grad = ctx.createLinearGradient(0, -s * 0.42, 0, s * 0.4);
  grad.addColorStop(0, '#c89a4e');
  grad.addColorStop(0.55, '#96683c');
  grad.addColorStop(1, '#5c3d20');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, s * 0.34);
  ctx.quadraticCurveTo(-s * 0.38, -s * 0.3, 0, -s * 0.36);
  ctx.quadraticCurveTo(s * 0.38, -s * 0.3, s * 0.34, s * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,38,14,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Rivets + belly dial.
  ctx.fillStyle = GOLD;
  for (const rx of [-0.24, 0, 0.24]) {
    ctx.beginPath();
    ctx.arc(s * rx, s * 0.26, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f3e9cf';
  ctx.beginPath();
  ctx.arc(0, s * 0.1, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.1);
  const hand = now / 900 + guard.phase * 6;
  ctx.lineTo(Math.cos(hand) * s * 0.1, s * 0.1 + Math.sin(hand) * s * 0.1);
  ctx.stroke();
  // Eye stalk: calm amber, hunting red.
  ctx.strokeStyle = '#5c3d20';
  ctx.lineWidth = Math.max(2.4, s * 0.07);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.34);
  ctx.quadraticCurveTo(s * 0.06, -s * 0.52, s * 0.14, -s * 0.56);
  ctx.stroke();
  const eyeX = s * 0.16 + guard.face.x * s * 0.04;
  const eyeY = -s * 0.58 + guard.face.y * s * 0.03;
  glowDot(ctx, eyeX, eyeY, s * 0.14, guard.alert
    ? 'rgba(255,80,60,0.65)' : 'rgba(255,190,80,0.5)');
  ctx.fillStyle = guard.alert ? '#ff5040' : '#ffb35e';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, s * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1608';
  ctx.beginPath();
  ctx.arc(eyeX + guard.face.x * s * 0.04, eyeY + guard.face.y * s * 0.03,
    s * 0.045, 0, Math.PI * 2);
  ctx.fill();
  // Crown gear.
  drawGear(ctx, -s * 0.18, -s * 0.44, s * 0.13, now / 700 + guard.phase * 5,
    BRASS, Math.max(1.8, s * 0.05));
  if (guard.alert) {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = `700 ${Math.round(s * 0.5)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', s * 0.42, -s * 0.52 + Math.sin(now / 140) * 2);
  }
  ctx.restore();
}

function drawPlayer(ctx, state, geo, now) {
  const p = state.player;
  const cx = geo.originX + (p.px + 0.5) * geo.size;
  const cy = geo.originY + (p.py + 0.5) * geo.size;
  const s = geo.size;
  const walking = state.moving;
  const bob = walking ? Math.abs(Math.sin(now / 95)) * s * 0.06
    : Math.sin(now / 480) * s * 0.02;
  const invuln = now < state.invulnUntil;
  ctx.save();
  ctx.translate(cx, cy);
  if (invuln && Math.floor(now / 120) % 2 === 0) ctx.globalAlpha = 0.45;
  // Lantern light pool.
  glowDot(ctx, p.face.x * s * 0.3, -s * 0.1, s * 0.85,
    'rgba(255,214,120,0.34)');
  // Shadow + selection ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.4, s * 0.28, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(159,232,255,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(0, s * 0.05, s * 0.5, now / 800, now / 800 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(0, -bob);
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -s * 0.2, 0, s * 0.42);
  cloak.addColorStop(0, '#d95f43');
  cloak.addColorStop(1, '#a83e28');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-s * 0.26, s * 0.4);
  ctx.quadraticCurveTo(-s * 0.3, -s * 0.12, 0, -s * 0.18);
  ctx.quadraticCurveTo(s * 0.3, -s * 0.12, s * 0.26, s * 0.4);
  ctx.quadraticCurveTo(0, s * 0.48, -s * 0.26, s * 0.4);
  ctx.fill();
  // Scarf tail streaming opposite the facing.
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = Math.max(3, s * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-p.face.x * s * 0.12, -s * 0.14);
  ctx.quadraticCurveTo(-p.face.x * s * 0.42,
    -s * 0.05 + Math.sin(now / 200) * s * 0.05,
    -p.face.x * s * 0.52, s * 0.12);
  ctx.stroke();
  // Face.
  ctx.fillStyle = '#f6cfa8';
  ctx.beginPath();
  ctx.arc(0, -s * 0.24, s * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33302e';
  const lookX = p.face.x * s * 0.045;
  const lookY = p.face.y * s * 0.03;
  ctx.beginPath();
  ctx.arc(-s * 0.075 + lookX, -s * 0.25 + lookY, s * 0.028, 0, Math.PI * 2);
  ctx.arc(s * 0.075 + lookX, -s * 0.25 + lookY, s * 0.028, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(240,140,140,0.75)';
  ctx.beginPath();
  ctx.arc(-s * 0.14, -s * 0.17, s * 0.045, 0, Math.PI * 2);
  ctx.arc(s * 0.14, -s * 0.17, s * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(lookX, -s * 0.19 + lookY, s * 0.07, 0.3, Math.PI - 0.3);
  ctx.stroke();
  // Leaf hat with sprout + sun pin.
  ctx.fillStyle = '#2e7d5b';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.4, s * 0.34, s * 0.11, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.4);
  ctx.quadraticCurveTo(0, -s * 0.72, s * 0.2, -s * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3f9e6e';
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(s * 0.05, -s * 0.62);
  ctx.quadraticCurveTo(s * 0.16, -s * 0.8, s * 0.3, -s * 0.82);
  ctx.stroke();
  ctx.fillStyle = '#57c785';
  ctx.beginPath();
  ctx.ellipse(s * 0.33, -s * 0.83, s * 0.09, s * 0.05, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(-s * 0.16, -s * 0.44, s * 0.055, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in the facing hand.
  const lx = p.face.x >= 0 ? s * 0.36 : -s * 0.36;
  const ly = s * 0.08 + Math.sin(now / 260) * s * 0.03;
  glowDot(ctx, lx, ly, s * 0.3, 'rgba(255,220,140,0.6)');
  ctx.fillStyle = '#5c3d20';
  roundRect(ctx, lx - s * 0.09, ly - s * 0.13, s * 0.18, s * 0.26, 3);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, lx - s * 0.055, ly - s * 0.09, s * 0.11, s * 0.18, 2);
  ctx.fill();
  // Shield bubble.
  if (state.boons.includes('shield')) {
    ctx.strokeStyle = 'rgba(159,232,255,0.65)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -s * 0.05, s * 0.56, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrailAndHint(ctx, state, geo, now) {
  if (state.hintPath.length > 0) {
    state.hintPath.forEach((cell, i) => {
      const c = cellCenter(geo, cell);
      const tw = 0.45 + 0.4 * Math.sin(now / 220 - i * 0.7);
      glowDot(ctx, c.x, c.y, geo.size * 0.2, `rgba(255,233,168,${tw})`);
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(2.4, geo.size * 0.07), 0, Math.PI * 2);
      ctx.fill();
    });
  }
  if (state.walkDest && state.walkPath.length > 0) {
    const c = cellCenter(geo, state.walkDest);
    ctx.strokeStyle = 'rgba(159,232,255,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(c.x, c.y, geo.size * (0.3 + Math.sin(now / 240) * 0.05),
      0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, state, geo) {
  for (const p of state.particles) {
    const cx = geo.originX + (p.x + 0.5 + p.vx * (1 - p.life) * 0.7) * geo.size;
    const cy = geo.originY + (p.y + 0.5 + p.vy * (1 - p.life) * 0.7
      - (1 - p.life) * 0.35) * geo.size;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1.6, geo.size * 0.06 * p.life), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDarkness(ctx, state, geo, now) {
  const theme = themeOf(state);
  const p = cellCenter(geo, { x: state.player.px, y: state.player.py });
  const flicker = Math.sin(now / 340) * 6;
  const radius = geo.size * 6.4 + flicker;
  const grad = ctx.createRadialGradient(p.x, p.y, geo.size * 2.2,
    p.x, p.y, radius);
  grad.addColorStop(0, 'rgba(2,8,12,0)');
  grad.addColorStop(1, `rgba(2,8,12,${theme.darkness})`);
  ctx.save();
  roundRect(ctx, MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height, 16);
  ctx.clip();
  ctx.fillStyle = grad;
  ctx.fillRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height);
  // Vignette corners.
  const vig = ctx.createRadialGradient(460, 400, 320, 460, 400, 760);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height);
  if (now < state.flashUntil) {
    ctx.fillStyle = `rgba(255,70,50,${0.22 * (state.flashUntil - now) / 380})`;
    ctx.fillRect(MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height);
  }
  ctx.restore();
}

function drawPanel(ctx, state, now) {
  const { x, y, width, height } = PANEL_RECT;
  ctx.fillStyle = 'rgba(7,24,26,0.88)';
  roundRect(ctx, x, y, width, height, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.8)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '700 22px Georgia, serif';
  ctx.fillText(state.level.name, x + 20, y + 36);
  // Depth pips.
  for (let i = 0; i < state.levelsTotal; i++) {
    const px = x + width - 20 - (state.levelsTotal - i) * 26;
    ctx.fillStyle = i < state.depth ? '#57a87c'
      : i === state.depth ? GOLD : 'rgba(243,233,207,0.25)';
    ctx.beginPath();
    ctx.arc(px + 9, y + 28, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i <= state.depth ? '#241a08' : INK;
    ctx.font = '700 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), px + 9, y + 32);
  }
  ctx.textAlign = 'left';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = 'rgba(243,233,207,0.78)';
  ctx.fillText('The map inks itself in as you explore.', x + 20, y + 60);
  const stars = state.depthStars.reduce((sum, s) => sum + (s || 0), 0);
  ctx.fillStyle = GOLD;
  ctx.font = '700 16px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`★ ${stars}/${state.levelsTotal * 3}`, x + width - 20, y + 60);
  ctx.textAlign = 'left';

  // Minimap.
  const mapX = x + 20;
  const mapY = y + 74;
  const mapW = width - 40;
  const cell = Math.min(mapW / state.maze.cols, 168 / state.maze.rows);
  const mapH = cell * state.maze.rows;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  roundRect(ctx, mapX - 6, mapY - 6, mapW + 12, mapH + 12, 10);
  ctx.fill();
  for (let cy = 0; cy < state.maze.rows; cy++) {
    for (let cx = 0; cx < state.maze.cols; cx++) {
      const explored = state.explored.has(`${cx},${cy}`);
      ctx.fillStyle = explored ? '#2e7d6b' : 'rgba(90,110,105,0.28)';
      ctx.fillRect(mapX + cx * cell, mapY + cy * cell, cell - 1, cell - 1);
    }
  }
  const dot = (cellPos, color, r = 3.4) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mapX + (cellPos.x + 0.5) * cell, mapY + (cellPos.y + 0.5) * cell,
      r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const seed of state.features.seeds) {
    if (!state.seedsCollected.has(`${seed.x},${seed.y}`)) dot(seed, GOLD, 3.8);
  }
  for (const pad of state.features.portals) dot(pad, '#c8b8ff', 3);
  if (state.features.key && !state.hasKey) dot(state.features.key, '#e8b64c', 3.6);
  for (const guard of state.guards) dot(guard, guard.alert ? '#ff5040' : '#ff9a5e');
  dot(state.player, '#fff', 4.2);
  ctx.fillStyle = GOLD;
  ctx.font = `700 ${Math.max(12, cell)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('★', mapX + (state.features.exit.x + 0.5) * cell,
    mapY + (state.features.exit.y + 0.72) * cell);
  ctx.textAlign = 'left';

  let ly = mapY + mapH + 34;
  const exploredPct = Math.round(
    state.explored.size / (state.maze.cols * state.maze.rows) * 100);
  ctx.fillStyle = INK;
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText(`Explored ${exploredPct}%   ·   ★ = exit`, x + 20, ly);
  ly += 26;
  const seedsLeft = state.features.seeds.length - state.seedsCollected.size;
  const objective = seedsLeft > 0
    ? `Gather ${seedsLeft} more sun-seed${seedsLeft > 1 ? 's' : ''} to unbar the exit.`
    : state.features.key && !state.hasKey
      ? 'Seeds done — find the 🗝 brass key!'
      : 'The arch is open — run for the ★!';
  ctx.fillStyle = GOLD;
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText(objective, x + 20, ly);
  ly += 28;
  const boonText = state.boons.length
    ? state.boons.map((b) => BOON_ICONS[b]).join(' ') : '—';
  ctx.fillStyle = INK;
  ctx.font = '16px Georgia, serif';
  ctx.fillText(`Boons: ${boonText}    🏆 ${state.achievements.size}/12`, x + 20, ly);
  ly += 12;

  const legend = [
    ['☀', 'sun-seed +250 (combo scales!)'],
    ['🗝', state.hasKey ? 'brass key ✓ in hand' : 'brass key +300'],
    ['🧰', 'treasure chest +150 & a boon'],
    ['◎', 'portal pad — press E to ride'],
    ['⚙', 'gear gate — breathes open/shut'],
    ['💧', `dew drop +25 (${state.dewCollected.size}/${state.features.dew.length})`],
    ['✸', 'thorn patch +5s, combo lost'],
    ['≋', 'spring flings you across'],
    ['👁', 'sentry hunts when close!'],
  ];
  ctx.font = '15px Georgia, serif';
  for (const [icon, text] of legend) {
    ly += 21;
    ctx.fillStyle = GOLD;
    ctx.fillText(icon, x + 22, ly);
    ctx.fillStyle = 'rgba(243,233,207,0.92)';
    ctx.fillText(text, x + 52, ly);
  }
  ly += 28;
  ctx.fillStyle = 'rgba(243,233,207,0.72)';
  ctx.font = '14px Georgia, serif';
  ctx.fillText(state.touchMode
    ? 'Tap a cell to walk · swipe to step'
    : 'Move: WASD / arrows · click a cell to walk', x + 20, ly);
  ctx.fillText((state.touchMode
    ? 'D-pad + 💨 dash · ◎ portal · ✦ hint'
    : 'SHIFT dash · E portal · H hint · P pause')
    + ` · steps ${state.steps}/${state.par}`, x + 20, ly + 19);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

function drawStars(ctx, cx, cy, earned, total, now, animateFrom = 0) {
  for (let i = 0; i < total; i++) {
    const sx = cx + (i - (total - 1) / 2) * 54;
    const pop = animateFrom
      ? Math.max(0, Math.min(1, (now - animateFrom - i * 260) / 300)) : 1;
    const scale = pop <= 0 ? 0 : 0.6 + pop * 0.55;
    ctx.save();
    ctx.translate(sx, cy);
    ctx.scale(scale, scale);
    ctx.rotate((1 - pop) * -0.7);
    ctx.font = '44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = i < earned ? GOLD : 'rgba(243,233,207,0.22)';
    if (i < earned) glowDot(ctx, 0, -14, 20, 'rgba(255,217,104,0.45)');
    ctx.fillText('★', 0, 0);
    ctx.restore();
  }
}

function gradeFor(stars, maxStars) {
  const frac = stars / maxStars;
  if (frac >= 0.94) return 'S';
  if (frac >= 0.8) return 'A';
  if (frac >= 0.64) return 'B';
  if (frac >= 0.47) return 'C';
  return 'D';
}

function bigButton(ctx, x, y, w, h, label, selected) {
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (selected) {
    grad.addColorStop(0, '#f2c14e');
    grad.addColorStop(1, '#d98a2b');
  } else {
    grad.addColorStop(0, 'rgba(10,34,36,0.92)');
    grad.addColorStop(1, 'rgba(7,24,26,0.92)');
  }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffe9a8' : 'rgba(217,164,65,0.85)';
  ctx.lineWidth = selected ? 2.6 : 1.8;
  ctx.stroke();
  ctx.fillStyle = selected ? '#3a2408' : INK;
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
}

function drawTitlePoster(ctx, state, now) {
  const t = now / 1000;
  // Rising sun with rotating rays + halo.
  const sunX = 640;
  const sunY = 118;
  glowDot(ctx, sunX, sunY, 120, 'rgba(255,200,80,0.5)');
  ctx.save();
  ctx.translate(sunX, sunY);
  ctx.rotate(t * 0.12);
  ctx.fillStyle = 'rgba(242,193,78,0.9)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath();
    ctx.moveTo(0, -92);
    ctx.lineTo(13, -44);
    ctx.lineTo(-13, -44);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const sunGrad = ctx.createRadialGradient(sunX - 18, sunY - 20, 6,
    sunX, sunY, 58);
  sunGrad.addColorStop(0, '#fff3c4');
  sunGrad.addColorStop(0.55, GOLD);
  sunGrad.addColorStop(1, '#e08a1e');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 56, 0, Math.PI * 2);
  ctx.fill();

  // Hills silhouette.
  ctx.fillStyle = 'rgba(16,52,44,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 720);
  ctx.quadraticCurveTo(300, 618, 640, 662);
  ctx.quadraticCurveTo(980, 706, 1280, 640);
  ctx.lineTo(1280, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(24,74,58,0.9)';
  ctx.beginPath();
  ctx.moveTo(0, 720);
  ctx.quadraticCurveTo(420, 656, 820, 690);
  ctx.quadraticCurveTo(1080, 712, 1280, 682);
  ctx.lineTo(1280, 720);
  ctx.closePath();
  ctx.fill();

  // Mascots: gardener left, sentry right (drawn at poster scale).
  const fakeGeo = { originX: 96, originY: 392, size: 150 };
  drawPlayer(ctx, { ...state, player: { x: 0, y: 0, px: 0, py: 0,
    face: { x: 1, y: 0 } }, moving: false, invulnUntil: 0, boons: [] },
  fakeGeo, now);
  drawGuard(ctx, { px: 0, py: 0, face: { x: -1, y: 0 }, phase: 0.4,
    alert: true },
  { originX: 1024, originY: 404, size: 140 }, now);

  // Title with layered shadow + gold gradient.
  ctx.textAlign = 'center';
  const titleGrad = ctx.createLinearGradient(0, 168, 0, 330);
  titleGrad.addColorStop(0, '#fff3c4');
  titleGrad.addColorStop(0.5, '#f2c14e');
  titleGrad.addColorStop(1, '#d98a2b');
  ctx.font = '900 92px Georgia, serif';
  for (const [line, ly] of [['BRASSROOT', 238], ['LABYRINTH', 326]]) {
    ctx.fillStyle = 'rgba(58,36,8,0.9)';
    ctx.fillText(line, 644, ly + 5);
    ctx.strokeStyle = '#5c3d10';
    ctx.lineWidth = 7;
    ctx.strokeText(line, 640, ly);
    ctx.fillStyle = titleGrad;
    ctx.fillText(line, 640, ly);
  }
  ctx.font = 'italic 23px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('A clockwork garden maze — six depths to the Sunspire', 640, 362);

  // Feature chips.
  const chips = ['☀ sun-seeds', '🗝 brass key', '◎ portals', '⚙ gear gates',
    '🔥 combos', '🏆 12 achievements'];
  ctx.font = '700 16px Georgia, serif';
  const widths = chips.map((c) => ctx.measureText(c).width + 30);
  let chipX = 640 - (widths.reduce((a, b) => a + b, 0)
    + (chips.length - 1) * 10) / 2;
  chips.forEach((chip, i) => {
    ctx.fillStyle = 'rgba(7,24,26,0.85)';
    roundRect(ctx, chipX, 380, widths[i], 34, 17);
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,164,65,0.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillText(chip, chipX + widths[i] / 2, 402);
    chipX += widths[i] + 10;
  });
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = 'rgba(243,233,207,0.92)';
  ctx.fillText('Chain pickups for combos, ride portals, beat the sun-clock — '
    + 'earn ★★★ per depth!', 640, 434);

  for (const button of MODE_BUTTONS) {
    bigButton(ctx, button.x, button.y, button.w, button.h, button.label,
      state.runMode === button.id);
  }
  const diffLabels = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
  for (const button of DIFF_BUTTONS) {
    bigButton(ctx, button.x, button.y, button.w, button.h,
      diffLabels[button.id], state.difficulty === button.id);
  }
  const pulse = 1 + Math.sin(now / 320) * 0.012;
  ctx.save();
  ctx.translate(640, 592);
  ctx.scale(pulse, pulse);
  bigButton(ctx, -235, -27, 470, 54,
    state.runMode === 'daily'
      ? '▶  Press ENTER — today’s garden awaits'
      : '▶  Press ENTER or click to begin', true);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '700 17px Georgia, serif';
  if (state.best > 0) ctx.fillText(`★ Best score  ${state.best}`, 28, 700);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(243,233,207,0.75)';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('G story/daily · 1/2/3 difficulty · WASD · SHIFT dash · E portal',
    1252, 700);
}

const LEDGER_RIVALS = [
  ['Mossbeard the Elder', 11240],
  ['Lady Fern', 10380],
  ['Old Tinker Cog', 9210],
  ['Pippa Vale', 8640],
  ['Brother Cog', 7310],
  ['Nixie of the Mist', 6120],
];

function drawLedger(ctx, state, cx, topY) {
  const rows = [...LEDGER_RIVALS, ['You, the Gardener', state.score]]
    .sort((a, b) => b[1] - a[1]);
  const w = 460;
  const x = cx - w / 2;
  ctx.fillStyle = 'rgba(7,24,26,0.88)';
  roundRect(ctx, x, topY, w, rows.length * 30 + 52, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = '700 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('📜 The Garden Ledger', cx, topY + 30);
  rows.forEach(([name, score], i) => {
    const ry = topY + 58 + i * 30;
    const you = name.startsWith('You');
    if (you) {
      ctx.fillStyle = 'rgba(242,193,78,0.22)';
      roundRect(ctx, x + 10, ry - 20, w - 20, 27, 8);
      ctx.fill();
    }
    ctx.fillStyle = you ? GOLD : 'rgba(243,233,207,0.9)';
    ctx.font = `${you ? '700 ' : ''}16px Georgia, serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${name}${you ? '  ★' : ''}`, x + 26, ry);
    ctx.textAlign = 'right';
    ctx.fillText(String(score), x + w - 26, ry);
  });
  ctx.textAlign = 'center';
  return topY + rows.length * 30 + 52;
}

function drawOverlay(ctx, state, now) {
  ctx.fillStyle = 'rgba(4,12,14,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = 640;
  if (state.mode === 'paused') {
    ctx.fillStyle = INK;
    ctx.font = '700 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('⏸ Paused', cx, 320);
    ctx.font = '20px Georgia, serif';
    ctx.fillText('The gears hold their breath. P or click to resume.', cx, 364);
    return;
  }
  if (state.mode === 'depthClear') {
    ctx.fillStyle = GOLD;
    ctx.font = '700 52px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${state.level.name} — cleared!`, cx, 238);
    drawStars(ctx, cx, 312, state.lastStars, 3, now, state.fadeStart);
    ctx.fillStyle = INK;
    ctx.font = '21px Georgia, serif';
    ctx.fillText(`Time ${formatTime(state.timerSec)} · steps ${state.steps}`
      + ` / par ${state.par} · bonus +${state.lastBonus}`, cx, 356);
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillStyle = 'rgba(243,233,207,0.85)';
    ctx.fillText(state.depth + 1 < state.levelsTotal
      ? `Next: depth ${state.depth + 2} of ${state.levelsTotal} — `
        + 'the garden deepens…'
      : '', cx, 392);
    bigButton(ctx, cx - 210, 428, 420, 54, '▶  Press ENTER to descend', true);
    return;
  }
  if (state.mode === 'victory') {
    const stars = state.depthStars.reduce((sum, s) => sum + (s || 0), 0);
    const grade = gradeFor(stars, state.levelsTotal * 3);
    ctx.fillStyle = GOLD;
    ctx.font = '700 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('☀ You escaped the Sunspire!', cx, 104);
    // Grade medallion.
    ctx.save();
    ctx.translate(cx - 330, 196);
    glowDot(ctx, 0, 0, 62, 'rgba(255,217,104,0.5)');
    const medal = ctx.createRadialGradient(-16, -18, 6, 0, 0, 58);
    medal.addColorStop(0, '#fff3c4');
    medal.addColorStop(0.6, GOLD);
    medal.addColorStop(1, '#c97e1e');
    ctx.fillStyle = medal;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a12';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#5c3d10';
    ctx.font = '900 58px Georgia, serif';
    ctx.fillText(grade, 0, 21);
    ctx.restore();
    drawStars(ctx, cx - 130, 200, Math.min(3, state.lastStars), 3, now,
      state.fadeStart);
    ctx.fillStyle = INK;
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText(`Score ${state.score}`
      + (state.newBest ? '  ★ NEW BEST!' : `  ·  best ${state.best}`),
    cx + 185, 188);
    ctx.font = '19px Georgia, serif';
    ctx.fillStyle = 'rgba(243,233,207,0.92)';
    ctx.fillText(`★ ${stars}/${state.levelsTotal * 3} · time `
      + `${formatTime(state.timerSec)} · best combo ×${state.comboBest}`
      + ` · 🏆 ${state.achievements.size}/12`, cx + 185, 220);
    const ledgerBottom = drawLedger(ctx, state, cx, 258);
    ctx.fillStyle = 'rgba(243,233,207,0.85)';
    ctx.font = '17px Georgia, serif';
    ctx.fillText(`dew ${state.stats.dew} · chests ${state.stats.chests}`
      + ` · portals ${state.stats.portals} · gear gates ${state.stats.gates}`
      + ` · caught ${state.stats.caught} · thorns ${state.stats.thorns}`,
    cx, ledgerBottom + 30);
    bigButton(ctx, cx - 235, ledgerBottom + 48, 470, 52,
      '▶  ENTER — garden again (T for title)', true);
  }
}

function drawBanner(ctx, state, now) {
  if (now > state.bannerUntil || state.mode !== 'playing') return;
  const remain = state.bannerUntil - now;
  const alpha = Math.min(1, remain / 500);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(7,24,26,0.72)';
  roundRect(ctx, 300, 300, 680, 104, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = '700 40px Georgia, serif';
  ctx.fillText(`Depth ${state.depth + 1} — ${state.level.name}`, 640, 348);
  ctx.fillStyle = INK;
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(state.level.tagline, 640, 380);
  ctx.restore();
}

function drawToast(ctx, state, now) {
  if (!state.toast) return;
  const age = now - state.toast.born;
  if (age > 3600) return;
  const slide = age < 350 ? age / 350 : age > 3100 ? (3600 - age) / 500 : 1;
  const x = 28;
  const y = 720 - 96 * slide;
  ctx.fillStyle = 'rgba(7,24,26,0.92)';
  roundRect(ctx, x, y, 330, 72, 14);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,217,104,0.85)';
  ctx.font = '700 12px Georgia, serif';
  ctx.fillText('ACHIEVEMENT UNLOCKED', x + 64, y + 26);
  ctx.fillStyle = INK;
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText(state.toast.name, x + 64, y + 54);
  ctx.font = '30px Georgia, serif';
  ctx.fillText(state.toast.icon, x + 18, y + 50);
}

function drawMessage(ctx, state, now) {
  if (!state.message || now > state.messageUntil) return;
  ctx.font = '700 20px Georgia, serif';
  const w = ctx.measureText(state.message).width + 44;
  const x = 460 - w / 2;
  ctx.fillStyle = 'rgba(7,24,26,0.88)';
  roundRect(ctx, x, 122, w, 42, 21);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.85)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(state.message, 460, 149);
}

function drawFloaters(ctx, state, geo, now) {
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const age = (now - f.born) / 1500;
    if (age < 0 || age > 1) continue;
    const cx = geo.originX + (f.x + 0.5) * geo.size;
    const cy = geo.originY + (f.y + 0.5) * geo.size - age * geo.size * 1.1;
    ctx.globalAlpha = 1 - age * age;
    ctx.font = `700 ${Math.max(15, geo.size * 0.44)}px Georgia, serif`;
    ctx.strokeStyle = 'rgba(20,12,4,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, cx, cy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, cy);
  }
  ctx.globalAlpha = 1;
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

function drawTouchPad(ctx, state) {
  if (!state.touchMode || state.mode !== 'playing') return;
  for (const button of TOUCH_BUTTONS) {
    ctx.fillStyle = 'rgba(7,24,26,0.62)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,164,65,0.75)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '700 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + 37);
  }
}

export function render(ctx, state, now) {
  const shake = now < state.shakeUntil
    ? (state.shakeUntil - now) / 420 * 7 : 0;
  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  drawBackdrop(ctx, state, now);
  if (state.mode === 'title') {
    drawTitlePoster(ctx, state, now);
    drawConfetti(ctx, state);
    ctx.restore();
    return;
  }
  const geo = cellGeometry(state.maze);
  drawHud(ctx, state, now);
  drawFloor(ctx, state, geo);
  ctx.save();
  roundRect(ctx, MAZE_RECT.x, MAZE_RECT.y, MAZE_RECT.width, MAZE_RECT.height, 16);
  ctx.clip();
  drawTrailAndHint(ctx, state, geo, now);
  drawFeatures(ctx, state, geo, now);
  drawWalls(ctx, state, geo);
  for (const guard of state.guards) drawGuard(ctx, guard, geo, now);
  drawPlayer(ctx, state, geo, now);
  drawParticles(ctx, state, geo);
  ctx.restore();
  drawDarkness(ctx, state, geo, now);
  drawPanel(ctx, state, now);
  drawFloaters(ctx, state, geo, now);
  drawMessage(ctx, state, now);
  drawBanner(ctx, state, now);
  drawTouchPad(ctx, state);
  if (state.mode === 'depthClear' || state.mode === 'victory'
      || state.mode === 'paused') {
    drawOverlay(ctx, state, now);
  }
  drawToast(ctx, state, now);
  drawConfetti(ctx, state);
  ctx.restore();
}
