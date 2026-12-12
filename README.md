# maze-game-01

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/w04227518-sudo/maze-game-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/w04227518-sudo/maze-game-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Brassroot Labyrinth** — a clockwork garden maze in four themed depths
(dawn hedge rows, dusk gear beds, a misty conservatory, and the brassroot
heart). Gather every sun-seed hidden in the dead ends — and the brass key,
where one is buried — to unbar the exit arch. Dodge thorn patches that
cost five seconds, slip past patrolling clockwork sentries (caught means
back to the start, +10s), ride springs that fling you across the garden,
and sip dew drops for bonus points while your map inks itself in as you
explore. Every depth is timed, counted against par steps, and graded with
up to three stars; finish all four for an S–D rank and a best score that
the garden remembers.

## Play

Open `game/index.html` in a desktop browser — it plays fully offline from
its own static files, no network request. Pick Easy, Normal or Hard on the
title card (or keys `1`/`2`/`3`), then move with WASD or the arrow keys,
or click any cell and the gardener walks the shortest route there.
`H` shows a firefly hint trail, `P` pauses, `R` restarts the depth,
`M` mutes the synthesised chimes, `T` returns to the title card.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
