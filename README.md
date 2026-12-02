# cinder-coast-gp

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/doilpok/cinder-coast-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/doilpok/cinder-coast-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down 2D arcade racer on an original cliffside circuit — Cinder Coast Circuit — built for the make.fun best-racing-game bounty. Static files only: no build step, no network requests, no external libraries.

## Run it

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=224bpj8a&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

## The game

- **3 laps, 4 cars.** You are #7 **Kestrel** (cyan open-wheel single-seater) against #3 **Bramble** (orange coupe), #12 **Mako** (blue hatchback) and #21 **Juno** (yellow pickup). Each car has its own silhouette, pace and cornering style.
- **The track** is a hand-shaped coastal loop you can recognise at a glance: a long straight along the sea, a tight hairpin at the east end, two S-bends across the north, and a sweeping return — with grandstands, trees, a cliff edge, sand and surf around it.
- **Driving:** Arrow keys / WASD to accelerate, brake and steer, **Space** handbrake, **P** pause, **R** restart, **M** mute. The menu start button is clickable.
- **Race flow:** grid start under the light gantry, 3-2-1 countdown, 3 laps, chequered-flag results screen with places and lap times.
- **Feel:** grip-based physics with real slides — handbrake or hard steering at speed leaves tyre marks and kicks up dust; grass and gravel scrub speed; the wall bounces you back and costs pace. AI drivers follow their own racing lines, brake for corners, make occasional mistakes, and rubber-band just enough to keep the pack fighting.
- **HUD:** lap, position, speed in km/h, race time, best/last lap, plus a live minimap of the whole circuit in the corner — never over the road.
- **Sound:** synthesised WebAudio engine and skid noise. No audio files.

## Screenshot poses

The game supports deterministic staged frames for screenshots:

```
?shot=start&seed=1    grid, red lights
?shot=action&seed=1   lap 2, flat out through the S-bends
?shot=drift&seed=1    hairpin slide with tyre marks
?shot=finish&seed=1   results screen after the chequered flag
```

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | Page shell and canvas |
| `game/src/config.js` | Constants and tuning |
| `game/src/track.js` | Circuit geometry, racing line, scenery |
| `game/src/cars.js` | Drivers and car definitions |
| `game/src/physics.js` | Grip model, surfaces, walls |
| `game/src/ai.js` | AI drivers |
| `game/src/render.js` | World, track and car drawing |
| `game/src/hud.js` | HUD, minimap, menus, results |
| `game/src/audio.js` | Synthesised engine and skid sound |
| `game/src/input.js` | Keyboard and mouse |
| `game/src/shots.js` | Deterministic screenshot poses |
| `game/src/main.js` | State machine, race logic, main loop |

## License

MIT — see `LICENSE`.
