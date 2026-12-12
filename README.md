# maze-game-01

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/w04227518-sudo/maze-game-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/w04227518-sudo/maze-game-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Brassroot Labyrinth** — a clockwork garden maze in three depths. Gather
every sun-seed hidden in the dead ends to unbar the exit arch, dodge thorn
patches that cost five seconds, ride springs that fling you across the
garden, and escape while your map inks itself in as you explore. Every run
is timed and counted against par steps.

## Play

Open `game/index.html` in a desktop browser — it plays fully offline from
its own static files, no network request. Move with WASD or the arrow keys,
or click any cell and the gardener walks the shortest route there.
`H` shows a firefly hint trail, `P` pauses, `R` restarts the depth,
`M` mutes the synthesised chimes.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
