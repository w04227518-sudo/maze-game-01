// Seeded maze generation for Brassroot Labyrinth.
// A recursive-backtracker maze with a few loops knocked through, so a wrong
// turn can be recovered from instead of always ending in a dead end.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];

  const stack = [at(0, 0)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: at(current.x + dir.dx, current.y + dir.dy) }))
      .filter((option) => option.next && !option.next.visited);
    if (options.length === 0) { stack.pop(); continue; }
    const { dir, next } = options[Math.floor(rng() * options.length)];
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Knock through a handful of extra walls to make loops worth exploring.
  const loops = Math.floor(cols * rows / 14);
  for (let i = 0; i < loops; i++) {
    const cell = cells[Math.floor(rng() * cells.length)];
    const dir = DIRS[Math.floor(rng() * DIRS.length)];
    const next = at(cell.x + dir.dx, cell.y + dir.dy);
    if (next) { cell.walls[dir.wall] = false; next.walls[dir.opposite] = false; }
  }

  return { cols, rows, cells, at, rng };
}

export function openNeighbours(maze, cell) {
  const result = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const next = maze.at(cell.x + dir.dx, cell.y + dir.dy);
    if (next) result.push({ dir, cell: next });
  }
  return result;
}

// Pick spread-out special cells (sun-seeds, thorns, springs) away from the
// start and the exit, preferring dead ends for seeds so they reward detours.
export function placeFeatures(maze, counts) {
  const { cols, rows, rng } = maze;
  const start = { x: 0, y: rows - 1 };
  const exit = { x: cols - 1, y: 0 };
  const taken = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  const far = (cell) => Math.abs(cell.x - start.x) + Math.abs(cell.y - start.y) > 3;

  const shuffled = [...maze.cells].sort(() => rng() - 0.5);
  const deadEnds = shuffled.filter((cell) =>
    Object.values(cell.walls).filter(Boolean).length === 3 && far(cell));
  const rest = shuffled.filter((cell) => far(cell));

  function take(pool, count) {
    const picked = [];
    for (const cell of pool) {
      if (picked.length >= count) break;
      const key = `${cell.x},${cell.y}`;
      if (taken.has(key)) continue;
      taken.add(key);
      picked.push({ x: cell.x, y: cell.y });
    }
    return picked;
  }

  const seeds = take([...deadEnds, ...rest], counts.seeds);
  const thorns = take(rest, counts.thorns);
  // Springs come in pairs flung far apart, so riding one is a real shortcut.
  const springs = [];
  for (const cell of rest) {
    if (springs.length >= counts.springs * 2) break;
    const key = `${cell.x},${cell.y}`;
    if (taken.has(key)) continue;
    const partner = springs[springs.length - 1];
    if (springs.length % 2 === 1 && partner
        && Math.abs(cell.x - partner.x) + Math.abs(cell.y - partner.y) < cols * 0.7) continue;
    taken.add(key);
    springs.push({ x: cell.x, y: cell.y });
  }
  return { start, exit, seeds, thorns, springs };
}
