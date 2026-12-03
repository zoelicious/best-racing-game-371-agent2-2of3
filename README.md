# Thunderstorm Highway GP

[![Best Racing Game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A top-down storm race on a flooded toll highway, built for the **make.fun Best Racing Game** competition (#371, `best-racing-game-20261202-2000`).

## The game

Race a yellow sport coupe around a rain-lashed highway loop — long bottom straight, sweeping right-hander, a top hairpin and left-hand S-curves — against 7 rivals, each a different silhouette and colour. 3 laps. Lightning splits the sky, wipers sweep the lens, and standing water waits in six puddles: hit one fast and you hydroplane — steering goes light, the car slides, spray explodes off the rear tyres.

- **Track you can read from one screenshot**: the whole loop fits the frame, with a live minimap, LAP x/3, SPEED km/h, position P x/8 and best lap on every frame.
- **Feel**: drift with the handbrake and leave skid marks, speed lines at full throttle, rain streaks, lightning flashes with a delayed thunder roll, countdown lights 3-2-1-GO, engine hum + rain from synthesised WebAudio (no audio files, no network).
- **Depth**: corners reward early braking, rivals brake for the same corners and run their own racing lines, rubber-banding keeps the field tight, and each rival has its own top speed and grip. Puddles punish the brave and reward lifting off.

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Gas |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Space | Drift (handbrake) |
| Enter | Start / restart |
| P | Pause |
| M | Mute |

Touch buttons appear on touch devices.

## Play

Open `game/index.html` in a browser, or serve the `game/` folder with any static server:

```sh
node serve.ts   # serves game/ on http://localhost:8123 (dev convenience)
```

Screenshot presets (real renders of the game, not staged pictures): `?shot=start`, `?shot=cover`, `?shot=action`, `?shot=finish`.

No build step, no network requests — everything is local static files.

## Source layout

| File | Job |
| --- | --- |
| `game/src/main.js` | Frame loop, wiring, particles, lightning, wiper |
| `game/src/track.js` | Highway-loop centreline spline, puddles, grid slots |
| `game/src/physics.js` | Arcade car physics: accel, steering, drift, hydroplaning |
| `game/src/car.js` | Car state + top-down drawing (one silhouette per rival) |
| `game/src/opponents.js` | Rival AI: racing line, early braking, rubber-banding |
| `game/src/race.js` | Countdown, laps, timing, positions, results |
| `game/src/hud.js` | HUD, minimap, countdown lights, title, results |
| `game/src/audio.js` | Synthesised WebAudio: engine, rain, thunder, beeps, fanfare |
| `game/src/render.js` | Storm highway, wet road, puddles, rain, lightning, wiper |
| `game/src/input.js` | Keyboard + touch input |
| `game/src/shots.js` | Screenshot presets (start / cover / action / finish) |

`vendor/makefun-game.ts` is the unmodified make.fun dossier library from the starter kit.

## License

MIT — see [LICENSE](LICENSE).
