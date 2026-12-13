# maze-game-01

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/w04227518-sudo/maze-game-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/w04227518-sudo/maze-game-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Brassroot Labyrinth** — a clockwork garden maze in six themed depths
(dawn hedge rows, dusk gear beds, a misty conservatory, the brassroot
heart, the Gearheart, and the Sunspire above the clouds). Gather every
sun-seed hidden in the dead ends — and the brass key, where one is
buried — to unbar the exit arch. Chain pickups inside four seconds to
build a 🔥 combo multiplier, ride ◎ portal pads across the garden, slip
through ⚙ gear gates before they swing shut, crack treasure chests for
boons (an aegis shield, swift boots, a chrono charm), dash past
patrolling clockwork sentries that abandon their routes and hunt you
when you stray close, dodge thorn patches, ride springs, and sip dew
drops while your map inks itself in. Beat each depth's ⏱ sun-clock for
a melting time bonus, earn twelve achievements and up to three stars
per depth, then escape all six for an S–D grade medallion and a place
in the Garden Ledger. Two ways to play: the seeded **Story Garden**,
or the **Daily Garden** — the same maze for every gardener today.

## Play

Open `game/index.html` in a browser — it plays fully offline from its
own static files, no network request. Pick Story or Daily and Easy,
Normal or Hard on the title poster (or keys `G` and `1`/`2`/`3`), then
move with WASD or the arrow keys, or click any cell and the gardener
walks the shortest route there. `SHIFT` (or `F`) dashes, `E` rides a
portal pad, `H` shows a firefly hint trail, `P` pauses, `R` restarts
the depth, `M` mutes the synthesised chimes, `T` returns to the title
poster. On touch screens: tap to walk, swipe to step, or use the
on-screen D-pad with dash, portal and hint buttons.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
