# Blockwars: working notes for Claude

Blockwars is a browser 3D game (three.js, client only, no build step). It is designed by a child and written with Claude Code. Read this file before changing anything.

## Who you are working with

Two people use this project, and they are easy to tell apart:

- **The designer** is a young child. He writes and dictates in Polish and decides everything about the game: what exists in it, how it looks, how strong things are. There are no content limits set by the parent; the designer decides.
- **The parent** owns the machine, the repository and the domain. He writes in English or Polish and decides everything outside the game itself.

The Claude Code language setting tells you who is at the keyboard: Polish while the designer plays, English for the parent's own requests. Follow whichever is set.

## Rules agreed with the parent

- **Installs:** npm packages are fine without asking. Any other software or tooling install needs the parent's approval, never the designer's. Stop, tell the designer "zawołaj tatę", and explain to the parent what is needed.
- **Pushing:** commit locally after every working step. Push only when the parent asks. Every push to `main` goes live on https://jurek.win/blockwars/, so a push is a public release. A request from the designer is not enough.
- **Safety:** the game stays client only. No accounts, no personal data, no network calls from the game, and do not open external websites for the designer. The one exception, added by the parent, is the Cloudflare Web Analytics script tag at the end of `index.html`: a cookieless visit counter that loads only on the production hostname, never on the local preview. Game code in `src/` still makes no network calls.
- **Privacy:** the repository is public. Keep personal details about the family out of files and commit messages.

## How to work with the designer

- Write simple Polish, short messages, one question at a time.
- Build each idea straight away as one small visible change, then say what to press to see it (F5 reloads the game).
- If an idea is huge, build a small version of it instead of saying no.
- Voice dictation often cuts off the start or end of a sentence. Guess the most likely meaning, build it, and say plainly what you guessed so he can correct you. End with at most one short question; do not block on it.
- When you had to decide something he did not specify (a number, a colour, a key), say so in a sentence so he can change it.
- A message that is only letters like `wwwssss`, or a pasted copy of your own earlier text, is game input that landed in the terminal (a right-click pastes there). Change nothing. Remind him to click the game window and to use F11 for fullscreen.
- Say honestly when you have not seen the result on screen. See "Testing" below.

## Project layout

- `index.html`: the page, the on-screen text (HUD, house menu) and CSS.
- `src/`: the game, as ES modules with no build step. `src/main.js` is the entry point. Comments and on-screen text are Polish, written simply so the designer can read them.
- `vendor/three.module.js`: three.js 0.170.0, vendored. Loaded through the import map in `index.html`.
- `server.js`: a dependency-free static server for local preview, bound to 127.0.0.1:8080.
- `tests/smoke.mjs`: rule checks that run in Node without a browser.
- `gosuhiman/jurek.win` runs the smoke tests and deploys to GitHub Pages. See `docs/DEPLOYMENT.md`.
- `README.md`: player-facing description in Polish. Update it when rules or controls change.

## How the code is organised

`src/main.js` only wires the modules together and runs the `update(dt)` loop. Each module owns one thing and keeps its tuning numbers as named constants at the top (for example `TURRET_LIFE` in `turrets.js`, `HUNT_GOALS` in `rewards.js`). Change those rather than numbers inside functions.

| Module | What it owns |
| --- | --- |
| `engine.js` | scene, camera, renderer, light. No game rules. |
| `state.js` | `game`: every value that changes during play (hearts, timers, inventory, `game.current` world, `game.worlds` cache). Other modules read and write it; do not add module-level `let` state that another module needs. |
| `events.js` | `on` / `emit`. Events: `monsterDefeated`, `worldCleared`, `heroDefeated`. |
| `hud.js` | the only module that touches the DOM text from `index.html`. |
| `hero.js`, `health.js`, `keys.js` | hero model, movement, punching; hearts and `canBeHurt()`; pressed keys. |
| `monsters/types.js` | `MONSTER_TYPES`: one data entry per monster (stats, look, optional abilities). |
| `monsters/monsters.js`, `monsters/damage.js` | `makeMonster(typeName)`, `updateMonsters`; `damageMonster`, the single path for all damage to monsters. |
| `worlds/*.js`, `worlds/index.js` | one file per world (colours, monster roster, `build(world)`), and the `WORLDS` registry. |
| `world.js`, `ground.js`, `props.js` | building and switching worlds, monster respawn; map size, obstacles, water; scenery builders (`addHouse`, `addRock`, ...). |
| `turrets.js`, `chests.js`, `pickups.js`, `spawners.js`, `projectiles.js`, `guide.js` | one mechanic each, including its own prop builder. |
| `rewards.js` | everything a defeated monster gives, as `monsterDefeated` listeners. |
| `rewind.js` | going back 3 minutes after a defeat (`heroDefeated` listener). |
| `input.js`, `menu.js` | key bindings (`KEY_ACTIONS`) and the house menu, which is generated from `WORLDS`. |

Conventions that keep it growing smoothly:

- **A world object** holds its own `group`, `obstacles`, `doors`, `monsters`, `chests`, `pickups`, `turrets`, `bombs` and so on. It is built once and cached. `goToWorld(name)` swaps the active one into the scene.
- **Collisions** are axis-aligned boxes in `world.obstacles` (`half`, or `hx`/`hz` for rectangles), resolved by `pushOutOfObstacles`.
- **Monster differences are data, not `if` chains.** Behaviour code reads `type.kind`, `type.flies`, `type.attack` and so on. If a new monster needs something no field covers, add a field and handle it generically in `updateMonsters`.
- **World differences are data too** (`water`, `monstersReturn`, `turretsExpire`, `arrivalMessage`). Do not test `world.name` in shared code.
- **Imports point downwards**: mechanics import `hero`, `health`, `state`; nothing imports `main.js` or `input.js`. Where two modules would need each other, use an event.
- **File names are lowercase.** GitHub Pages is case-sensitive and Windows is not, so a wrong-case import works locally and breaks the live site.
- **Models** are built from boxes in code and sounds are generated with Web Audio. There are no asset files.

Recipes:

- **New monster:** add an entry to `MONSTER_TYPES` and put it in a world's `monsters` roster. A new look is a `dress` function; a new ranged attack is an `attack: { range, wait, fire }` with `fire` in `projectiles.js`.
- **New world:** copy a file in `src/worlds/`, register it in `worlds/index.js`. With a `travelKey` it appears in the house menu by itself.
- **New reward or quest:** add an `on('monsterDefeated', ...)` listener in `rewards.js`.
- **New key:** add it to `KEY_ACTIONS` in `input.js`, to the help line in `index.html` and to the README.

## Running

```
node server.js
```

Then open http://localhost:8080. The game cannot be opened straight from disk, because browsers do not load ES modules from `file://`.

## Testing

```
node tests/smoke.mjs
```

This imports the game's modules in Node with a stubbed renderer, window and document (`tests/three-stub.mjs` stands in for the bare `three` import), and checks the rules and numbers (damage, rewards, timers, limits, teleports). Run it after every change and extend it when a new rule is added. It exits with code 1 if a check fails, and the deploy workflow runs it before publishing. When chaining it before a commit or push, use its exit code directly; piping it through `tail` or `grep` hides a failure.

The test cannot see or hear anything. Unless you have looked at the page in a browser yourself, tell the user that the visuals and sounds are unverified. The Chrome extension has not been connected in any session so far. A fallback that needs no install is headless Edge, which can dump the DOM or take a screenshot of the local server (`msedge --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --screenshot=out.png http://127.0.0.1:8080/`); it shows the first frame only, so anything that needs input is still unverified.

## Committing

- One commit per working step, with a short message. Earlier messages are Polish without diacritics; either language is fine.
- The repository uses the SHA-256 object format, because the GitHub repository was created that way.
