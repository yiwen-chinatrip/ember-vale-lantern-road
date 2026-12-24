# Ember Vale — The Lantern Road

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/yiwen-chinatrip/ember-vale-lantern-road/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/yiwen-chinatrip/ember-vale-lantern-road/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)


An original open-world adventure in plain HTML, CSS and JavaScript — no build
step, no network, no external assets. Cross a living vale on foot or by
sail-driven wind-cart, follow the lantern road from Emberwick to the dawn
coast, light three beacons, and face the Thorn Guardian in the Sunken Ruin.

## The world

- **7 landmarks** — Emberwick town, Moss Shrine, Gale Windmill, Sunken Ruin,
  Lantern Harbor, Dawn Lighthouse and Barley Farm — tied together by one road
  network of lantern posts, bridges and coast paths.
- **A six-quest chain** that crosses the whole map: gather ember shards,
  deliver lantern oil by wind-cart, light the three beacons, defeat the
  guardian, and return at dawn. Then free-roam for 20 hidden vale stars and
  5 treasure chests.
- **Navigation that rewards route choice** — a minimap, a full map (M) with
  the gold lantern-road route drawn along real roads, a compass with an
  objective marker, and a light pillar over your current goal.
- **Systems** — sword combat against thorn slimes and sprites, a charging,
  summoning boss, levels and XP, gold, potions, stamina sprinting, villagers
  with dialogue, and a wind-cart that is faster on roads than off them.
- **Procedural everything** — terrain, trees, houses, landmarks, characters
  and the plucked-string soundtrack are all drawn and synthesized in code.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Walk |
| Shift | Sprint |
| E | Talk, light beacons, open chests, ride / leave the wind-cart |
| Click / J | Sword swing toward the mouse |
| W/S + A/D (in cart) | Drive and steer · Space brakes |
| M | Full map with route |
| Q | Drink a potion |
| H | Help · P pause · N mute |

Touch: left thumbstick to move, tap to interact.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in any desktop browser. Screenshot scenes used for
the entry live at `?shot=cover|map|cart|guardian`.

## Layout

- `game/src/config.js` — world constants, landmarks, the road network
- `game/src/world.js` — terrain painting, props, colliders, route-finding
- `game/src/entities.js` — traveler, wind-cart, villagers, thorn sprites, guardian
- `game/src/quests.js` — the Lantern Road quest chain and dialogue
- `game/src/render.js` — drawing the vale, landmarks and characters
- `game/src/hud.js` — quest card, compass, minimap, full map, title and end screens
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/audio.js` — procedural music and effects
- `game/src/main.js` — game loop, interactions, combat, quest flow
- `main.ts` + `vendor/makefun-game.ts` — the make.fun entry hand-in program
