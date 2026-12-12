// Canvas rendering for Brassroot Labyrinth: the hedge maze, the gardener,
// the explored-map panel and every overlay. Pure drawing, no game rules.

export const VIEW = { width: 1280, height: 720 };
export const MAZE_RECT = { x: 28, y: 108, width: 864, height: 584 };
export const PANEL_RECT = { x: 916, y: 108, width: 336, height: 584 };

const INK = '#f3e9cf';
const BRASS = '#d9a441';
const LEAF = '#2e6b4f';
const LEAF_DARK = '#173d2c';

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

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0d2b30');
  grad.addColorStop(0.55, '#0a2226');
  grad.addColorStop(1, '#061619');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Faint clockwork gears turning behind the garden.
  ctx.save();
  ctx.strokeStyle = 'rgba(217,164,65,0.10)';
  ctx.lineWidth = 10;
  for (const [gx, gy, gr] of [[1210, 40, 90], [40, 700, 110], [880, 690, 70]]) {
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * gr * 0.75, gy + Math.sin(a) * gr * 0.75);
      ctx.lineTo(gx + Math.cos(a) * gr * 1.12, gy + Math.sin(a) * gr * 1.12);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHud(ctx, state) {
  ctx.fillStyle = INK;
  ctx.font = '700 34px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('⚙ Brassroot Labyrinth', 28, 52);
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillStyle = '#b8c9b8';
  ctx.fillText(state.level.tagline, 30, 80);

  const seeds = `${'●'.repeat(state.seedsCollected.size)}${'○'.repeat(state.features.seeds.length - state.seedsCollected.size)}`;
  const pills = [
    ['TIME', formatTime(state.timerSec)],
    ['STEPS', `${state.steps} / par ${state.par}`],
    ['SUN-SEEDS', seeds],
    ['DEPTH', `${state.depth + 1} / 3`],
    ['SCORE', String(state.score)],
  ];
  let x = 560;
  for (const [label, value] of pills) {
    const w = label === 'STEPS' ? 168 : label === 'SUN-SEEDS' ? 150 : 118;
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
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText(value, x + w / 2, 71);
    x += w + 10;
  }
}

function drawFloor(ctx, state, geo) {
  for (const cell of state.maze.cells) {
    const explored = state.explored.has(`${cell.x},${cell.y}`);
    const px = geo.originX + cell.x * geo.size;
    const py = geo.originY + cell.y * geo.size;
    const checker = (cell.x + cell.y) % 2 === 0;
    ctx.fillStyle = explored
      ? (checker ? '#27584a' : '#21503f')
      : (checker ? '#16323a' : '#132c33');
    ctx.fillRect(px, py, geo.size + 1, geo.size + 1);
    if (explored) {
      ctx.fillStyle = 'rgba(243,233,207,0.10)';
      ctx.beginPath();
      ctx.arc(px + geo.size / 2, py + geo.size / 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWalls(ctx, state, geo) {
  const { size, originX, originY } = geo;
  ctx.lineCap = 'round';
  for (const pass of [
    { width: size * 0.34, style: LEAF_DARK, offset: 0 },
    { width: size * 0.24, style: LEAF, offset: 0 },
    { width: 2.5, style: 'rgba(217,164,65,0.8)', offset: -size * 0.07 },
  ]) {
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    for (const cell of state.maze.cells) {
      const x0 = originX + cell.x * size;
      const y0 = originY + cell.y * size;
      const x1 = x0 + size;
      const y1 = y0 + size;
      if (cell.walls.n) { ctx.moveTo(x0, y0 + pass.offset); ctx.lineTo(x1, y0 + pass.offset); }
      if (cell.walls.w) { ctx.moveTo(x0 + pass.offset, y0); ctx.lineTo(x0 + pass.offset, y1); }
      if (cell.y === state.maze.rows - 1 && cell.walls.s) {
        ctx.moveTo(x0, y1 + pass.offset); ctx.lineTo(x1, y1 + pass.offset);
      }
      if (cell.x === state.maze.cols - 1 && cell.walls.e) {
        ctx.moveTo(x1 + pass.offset, y0); ctx.lineTo(x1 + pass.offset, y1);
      }
    }
    ctx.stroke();
  }
}

function drawSunSeed(ctx, cx, cy, r, now) {
  const pulse = 1 + Math.sin(now / 280) * 0.12;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ffd968';
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2 + now / 2400);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.55);
    ctx.lineTo(r * 0.34, -r * 0.55);
    ctx.lineTo(-r * 0.34, -r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, r);
  grad.addColorStop(0, '#fff3c4');
  grad.addColorStop(1, '#e8a51c');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFeatures(ctx, state, geo, now) {
  const { size } = geo;
  // Start marker.
  const start = cellCenter(geo, state.features.start);
  ctx.fillStyle = 'rgba(243,233,207,0.75)';
  ctx.font = `700 ${Math.max(11, size * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('START', start.x + size * 0.55, start.y - size * 0.3);

  // Springs: paired cyan rings that fling you across the garden.
  for (const spring of state.features.springs) {
    const c = cellCenter(geo, spring);
    ctx.strokeStyle = '#57d7e8';
    ctx.lineWidth = 3;
    for (const rr of [0.34, 0.22]) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, size * rr, size * rr * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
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
      const a = (i / 7) * Math.PI * 2;
      const bx = c.x + Math.cos(a) * size * 0.26;
      const by = c.y + Math.sin(a) * size * 0.26;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(c.x + Math.cos(a) * size * 0.44, c.y + Math.sin(a) * size * 0.44);
      ctx.lineTo(c.x + Math.cos(a + 0.5) * size * 0.2, c.y + Math.sin(a + 0.5) * size * 0.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#7e2447';
    ctx.beginPath(); ctx.arc(c.x, c.y, size * 0.13, 0, Math.PI * 2); ctx.fill();
  }

  // Sun-seeds still waiting in their dead ends.
  for (const seed of state.features.seeds) {
    if (state.seedsCollected.has(`${seed.x},${seed.y}`)) continue;
    const c = cellCenter(geo, seed);
    drawSunSeed(ctx, c.x, c.y, size * 0.3, now);
  }

  // The exit arch: barred until every seed is gathered, then wide open.
  const exit = cellCenter(geo, state.features.exit);
  const open = state.seedsCollected.size >= state.features.seeds.length;
  const glow = ctx.createRadialGradient(exit.x, exit.y, 2, exit.x, exit.y, size * 1.5);
  glow.addColorStop(0, open ? 'rgba(255,217,104,0.85)' : 'rgba(255,217,104,0.35)');
  glow.addColorStop(1, 'rgba(255,217,104,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(exit.x - size * 1.5, exit.y - size * 1.5, size * 3, size * 3);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = Math.max(4, size * 0.13);
  ctx.beginPath();
  ctx.arc(exit.x, exit.y + size * 0.34, size * 0.36, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(exit.x - size * 0.36, exit.y + size * 0.34);
  ctx.lineTo(exit.x - size * 0.36, exit.y + size * 0.44);
  ctx.moveTo(exit.x + size * 0.36, exit.y + size * 0.34);
  ctx.lineTo(exit.x + size * 0.36, exit.y + size * 0.44);
  ctx.stroke();
  if (!open) {
    ctx.strokeStyle = '#8a6a2f';
    ctx.lineWidth = Math.max(3, size * 0.08);
    for (const dx of [-0.2, 0, 0.2]) {
      ctx.beginPath();
      ctx.moveTo(exit.x + size * dx, exit.y - size * 0.3);
      ctx.lineTo(exit.x + size * dx, exit.y + size * 0.42);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffd968';
  ctx.font = `700 ${Math.max(12, size * 0.36)}px Georgia, serif`;
  ctx.fillText(open ? 'EXIT →' : '🔒 EXIT', exit.x - size * 0.62, exit.y + size * 0.1);
}

function drawTrailAndHint(ctx, state, geo) {
  if (state.hintPath && state.hintPath.length > 0) {
    ctx.fillStyle = 'rgba(255,217,104,0.9)';
    for (const cell of state.hintPath) {
      const c = cellCenter(geo, cell);
      ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
    }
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
  const bob = state.moving ? Math.sin(now / 90) * size * 0.04 : 0;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, size * 1.9);
  glow.addColorStop(0, 'rgba(255,214,120,0.4)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - size * 2, py - size * 2, size * 4, size * 4);

  ctx.save();
  ctx.translate(px, py + bob);
  // Cloak body.
  ctx.fillStyle = '#b5502e';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.34);
  ctx.quadraticCurveTo(size * 0.34, -size * 0.1, size * 0.3, size * 0.36);
  ctx.quadraticCurveTo(0, size * 0.48, -size * 0.3, size * 0.36);
  ctx.quadraticCurveTo(-size * 0.34, -size * 0.1, 0, -size * 0.34);
  ctx.fill();
  // Face.
  ctx.fillStyle = '#f6cf9f';
  ctx.beginPath(); ctx.arc(0, -size * 0.16, size * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#263238';
  const lookX = state.player.face.x * size * 0.05;
  const lookY = state.player.face.y * size * 0.04;
  for (const dx of [-0.08, 0.08]) {
    ctx.beginPath();
    ctx.arc(size * dx + lookX, -size * 0.17 + lookY, size * 0.032, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gardener's hat with a brass gear pin.
  ctx.fillStyle = '#2e6b4f';
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.3, size * 0.34, size * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -size * 0.32, size * 0.2, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = BRASS;
  ctx.beginPath(); ctx.arc(size * 0.16, -size * 0.4, size * 0.06, 0, Math.PI * 2); ctx.fill();
  // Lantern in hand.
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(size * 0.3, size * 0.08, size * 0.17, size * 0.22);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(size * 0.33, size * 0.12, size * 0.11, size * 0.14);
  ctx.restore();
}

function drawParticles(ctx, state, geo) {
  for (const p of state.particles) {
    const c = cellCenter(geo, p);
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(c.x + p.vx * (1 - p.life) * 40, c.y + p.vy * (1 - p.life) * 40 - (1 - p.life) * 26,
      3.5 * p.life + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPanel(ctx, state) {
  const { x, y, width, height } = PANEL_RECT;
  roundRect(ctx, x, y, width, height, 16);
  ctx.fillStyle = 'rgba(8,30,34,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText(`Depth ${state.depth + 1} — ${state.level.name}`, x + 20, y + 36);
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = '#b8c9b8';
  ctx.fillText('The map fills in as you explore.', x + 20, y + 60);

  // Minimap: only explored cells are inked; the exit star is always marked.
  const mapX = x + 20;
  const mapY = y + 76;
  const mapW = width - 40;
  const mapH = 222;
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
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`Explored ${exploredPct}%   ·   ★ = exit`, x + 20, mapY + mapH + 34);

  const objective = state.seedsCollected.size >= state.features.seeds.length
    ? 'The gate is open — run for the ★ exit!'
    : `Gather ${state.features.seeds.length} sun-seeds to unbar the exit.`;
  ctx.fillStyle = '#ffd968';
  ctx.font = '700 17px Georgia, serif';
  wrapText(ctx, objective, x + 20, mapY + mapH + 64, width - 40, 22);

  ctx.fillStyle = '#cfdccb';
  ctx.font = '16px Georgia, serif';
  const legend = [
    ['☀', '#ffd968', 'sun-seed  +250'],
    ['✸', '#e87ba3', 'thorn patch  +5s'],
    ['≋', '#57d7e8', 'spring  teleports'],
    ['★', '#ffd968', 'exit arch'],
  ];
  let ly = mapY + mapH + 106;
  for (const [icon, color, text] of legend) {
    ctx.fillStyle = color;
    ctx.font = '700 18px Georgia, serif';
    ctx.fillText(icon, x + 22, ly);
    ctx.fillStyle = '#cfdccb';
    ctx.font = '16px Georgia, serif';
    ctx.fillText(text, x + 52, ly);
    ly += 24;
  }

  ctx.fillStyle = '#9fb8a4';
  ctx.font = '15px Georgia, serif';
  const controls = [
    'Move: WASD / arrow keys',
    'Mouse: click a cell to walk there',
    'H hint · P pause · R restart · M mute',
  ];
  let cy = y + height - 56;
  for (const line of controls) { ctx.fillText(line, x + 20, cy); cy += 23; }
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
}

function drawOverlay(ctx, state) {
  if (state.mode === 'playing') return;
  ctx.fillStyle = 'rgba(4,16,18,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640;
  const h = state.mode === 'title' ? 430 : 360;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = 'rgba(9,34,38,0.97)';
  ctx.fill();
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';

  if (state.mode === 'title') {
    ctx.fillStyle = '#ffd968';
    ctx.font = '700 54px Georgia, serif';
    ctx.fillText('Brassroot Labyrinth', VIEW.width / 2, y + 84);
    ctx.fillStyle = INK;
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('A clockwork garden maze in three depths', VIEW.width / 2, y + 120);
    ctx.font = '19px Georgia, serif';
    const lines = [
      'Gather every ☀ sun-seed to unbar the exit arch,',
      'then escape before the gears wind down.',
      'Thorns cost 5 seconds · springs fling you across ·',
      'your map inks itself in as you explore.',
      '',
      'WASD / arrows to move · click a cell to walk there',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 172 + i * 30));
    drawButton(ctx, '▶  Press ENTER or click to begin', y + h - 78);
  } else if (state.mode === 'paused') {
    ctx.fillStyle = INK;
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText('Paused', VIEW.width / 2, y + 110);
    ctx.font = '20px Georgia, serif';
    ctx.fillText('The gears hold their breath…', VIEW.width / 2, y + 156);
    drawButton(ctx, 'Press P or ENTER to resume', y + h - 110);
  } else if (state.mode === 'depthClear') {
    ctx.fillStyle = '#ffd968';
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText(`Depth ${state.depth + 1} cleared!`, VIEW.width / 2, y + 92);
    drawRunStats(ctx, state, y + 150);
    drawButton(ctx, `▶  ENTER — descend to Depth ${state.depth + 2}`, y + h - 92);
  } else if (state.mode === 'victory') {
    ctx.fillStyle = '#ffd968';
    ctx.font = '700 48px Georgia, serif';
    ctx.fillText('🌻 You escaped the garden!', VIEW.width / 2, y + 92);
    drawRunStats(ctx, state, y + 150);
    drawButton(ctx, '▶  ENTER — play again', y + h - 92);
  }
}

function drawRunStats(ctx, state, topY) {
  ctx.fillStyle = INK;
  ctx.font = '22px Georgia, serif';
  const rows = [
    `Time  ${formatTime(state.timerSec)}`,
    `Steps  ${state.steps}  (par ${state.par})`,
    `Explored  ${Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100)}%`,
    `Score  ${state.score}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW.width / 2, topY + i * 36));
}

function drawButton(ctx, text, y) {
  const w = 440;
  const x = (VIEW.width - w) / 2;
  roundRect(ctx, x, y, w, 52, 26);
  ctx.fillStyle = BRASS;
  ctx.fill();
  ctx.fillStyle = '#2a1c05';
  ctx.font = '700 21px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, y + 34);
}

function drawMessage(ctx, state, now) {
  if (!state.message || now > state.messageUntil) return;
  ctx.font = '700 24px Georgia, serif';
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
}

export function render(ctx, state, now) {
  drawBackdrop(ctx);
  drawHud(ctx, state);
  const geo = cellGeometry(state.maze);
  roundRect(ctx, MAZE_RECT.x - 8, MAZE_RECT.y - 8, MAZE_RECT.width + 16, MAZE_RECT.height + 16, 18);
  ctx.fillStyle = 'rgba(6,24,27,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawFloor(ctx, state, geo);
  drawTrailAndHint(ctx, state, geo);
  drawWalls(ctx, state, geo);
  drawFeatures(ctx, state, geo, now);
  drawPlayer(ctx, state, geo, now);
  drawParticles(ctx, state, geo);
  drawPanel(ctx, state);
  drawMessage(ctx, state, now);
  drawOverlay(ctx, state);
}
