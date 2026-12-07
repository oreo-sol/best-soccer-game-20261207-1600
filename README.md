# Liga Kampung Cup — Kijang Jakarta vs Rimba Bandung

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/oreo-sol/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/oreo-sol/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original five-a-side soccer game for the make.fun best-soccer-game bounty.
Kijang Jakarta (red) host Rimba Bandung (blue) under the lights: three minutes,
one cup, keyboard and mouse.

## Play

Serve `game/` and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

- **Move** — WASD / arrow keys (you control the red player with the yellow ring)
- **Sprint** — SHIFT, drains stamina; tired legs run slower
- **Pass** — X, or click where the pass should go
- **Shoot** — SPACE, or SHIFT+click (shots rise over the keeper)
- **Tackle / press** — Z
- **Pause** — P · **Restart** — R · **Sound** — M

The nearest red outfield player to the ball is yours; control switches
automatically when possession changes. Teammates hold a shifting 2-1-1 shape,
the away side presses, passes and shoots, and both keepers track the ball and
dive at driven shots. Goals bring a crowd roar, a GOOOL! banner and a
celebration; at 03:00 the whistle blows three times and the full-time screen
shows the result.

## Structure

- `game/index.html` — the page; a canvas and one module script
- `game/src/config.js` — pitch, teams, speeds, stamina, match length
- `game/src/input.js` — keyboard and mouse state
- `game/src/audio.js` — synthesised whistle, kicks and crowd (WebAudio, no files)
- `game/src/ball.js` — ball physics, bounce, shot height, goal detection
- `game/src/players.js` — rosters, formation anchors, keeper dives, stamina
- `game/src/render.js` — pitch, crowd, players, ball, scoreboard, screens
- `game/src/shots.js` — staged `?shot=` states (kickoff / play / goal / fulltime)
- `game/src/main.js` — the match loop: states, possession, AI, the clock

`?shot=kickoff|play|goal|fulltime` renders an honest staged state of the
game's own code, used for the screenshots in `screenshots/`.

Everything is original: invented club names, drawn art, synthesised sound.
No network requests, no build step, no copied assets.
