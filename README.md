# orbit-ember-arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/alkiz/orbit-ember-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/alkiz/orbit-ember-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Orbit Ember is an original 2D slingshot arcade game that plays offline in a desktop browser. You pilot a living ember through a field of ringed planets: drag from the ember to aim, release to fly, and let each planet's gravity bend your path. Collect every star shard to clear the wave, chain quick pickups into a combo multiplier, and dodge drifting void mines and tumbling asteroids. Each wave adds shards, planets, mines and speed. Score, lives (3 hearts) and the wave number are always on screen; game over shows your final score and best score.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests, no external files — the game is plain static files under `game/`, with synthesised WebAudio sound effects (pickup blips, explosions, wave fanfares) and a best score kept in localStorage.

Controls: drag with the mouse (or one finger) to aim the slingshot and release to launch; WASD or arrow keys nudge the ember mid-flight; Enter starts and restarts; P pauses; M mutes. Add `?seed=N` for a deterministic field, or `?shot=start|play|wave|end&seed=1` to stage a screenshot scene.

---

<sub>Entered on [make.fun](https://make.fun/?ref=1skn9zwy&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
