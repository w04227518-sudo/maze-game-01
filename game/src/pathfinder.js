// Breadth-first routes through the maze: mouse click-to-walk, the hint
// trail, and the par-step count the score is measured against.

import { openNeighbours } from './maze-generator.js';

// `blocked` is an optional Set of "x,y" cells to route around (springs,
// so click-to-walk does not fling the gardener back and forth forever).
export function findPath(maze, from, to, blocked = null) {
  const startKey = `${from.x},${from.y}`;
  const goalKey = `${to.x},${to.y}`;
  if (startKey === goalKey) return [];
  const cameFrom = new Map([[startKey, null]]);
  const queue = [maze.at(from.x, from.y)];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const { cell: next } of openNeighbours(maze, cell)) {
      const key = `${next.x},${next.y}`;
      if (cameFrom.has(key)) continue;
      if (blocked && blocked.has(key) && key !== goalKey) continue;
      cameFrom.set(key, `${cell.x},${cell.y}`);
      if (key === goalKey) {
        const path = [];
        let cursor = key;
        while (cursor && cursor !== startKey) {
          const [x, y] = cursor.split(',').map(Number);
          path.unshift({ x, y });
          cursor = cameFrom.get(cursor);
        }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

export function parSteps(maze, features) {
  // Shortest tour that visits every seed and then leaves: try every order.
  const stops = [...features.seeds, features.exit];
  let best = Infinity;
  const orders = permutations(stops.slice(0, -1));
  for (const order of orders) {
    let total = 0;
    let cursor = features.start;
    for (const stop of [...order, features.exit]) {
      const leg = findPath(maze, cursor, stop);
      if (!leg) { total = Infinity; break; }
      total += leg.length;
      cursor = stop;
    }
    best = Math.min(best, total);
  }
  return Number.isFinite(best) ? best : 0;
}

function permutations(items) {
  if (items.length <= 1) return [items];
  const out = [];
  for (let i = 0; i < items.length; i++) {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const tail of permutations(rest)) out.push([items[i], ...tail]);
  }
  return out;
}
