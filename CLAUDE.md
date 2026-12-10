# Blockwars: working notes for Claude

Blockwars is a browser 3D game (three.js, client only, no build step). It is designed by a child and written with Claude Code. Read this file before changing anything.

## Who you are working with

Two people use this project, and they are easy to tell apart:

- **The designer** is a young child. He writes and dictates in Polish and decides everything about the game: what exists in it, how it looks, how strong things are. There are no content limits set by the parent; the designer decides.
- **The parent** owns the machine, the repository and the domain. He writes in English or Polish and decides everything outside the game itself.

The Claude Code language setting tells you who is at the keyboard: Polish while the designer plays, English for the parent's own requests. Follow whichever is set.

## Rules agreed with the parent

- **Installs:** npm packages are fine without asking. Any other software or tooling install needs the parent's approval, never the designer's. Stop, tell the designer "zawołaj tatę", and explain to the parent what is needed.
- **Pushing:** commit locally after every working step. Push only when the parent asks. Every push to `main` goes live on https://jurek.win/, so a push is a public release. A request from the designer is not enough.
- **Safety:** the game stays client only. No accounts, no personal data, no network calls from the game, and do not open external websites for the designer.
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
- `main.js`: the whole game, one ES module. Comments and on-screen text are Polish, written simply so the designer can read them.
- `vendor/three.module.js`: three.js 0.170.0, vendored. Loaded through the import map in `index.html`.
- `server.js`: a dependency-free static server for local preview, bound to 127.0.0.1:8080.
- `tests/smoke.mjs`: rule checks that run in Node without a browser.
- `.github/workflows/pages.yml`: deploys to GitHub Pages. See `docs/DEPLOYMENT.md`.
- `README.md`: player-facing description in Polish. Update it when rules or controls change.

## How main.js is organised

Sections are marked with `// ---------- Name ----------` comments, in this order: scene and light, helpers (`makeBox`, `makeLimb`), the hero, worlds (constants, builders and `makeMonster`), swimming, hearts, cacti, the quest, chests with swords and potions, sounds, punching and damage, turrets, monster movement and attack, the house menu, keyboard and mouse, and the `update(dt)` loop.

- **Tuning numbers** are named constants near the top of their section (for example `MAX_MONSTERS`, `SWORDS`, `TURRET_KILLS`). Change those rather than numbers inside functions.
- **Worlds** are described in `WORLD_INFO` and built once by `buildWorld(name)`, then cached in `worlds`. A world object holds its own `group`, `obstacles`, `doors`, `monsters`, `chests`, `pickups`, `turrets` and so on. `goToWorld(name)` swaps the active one into the scene.
- **Collisions** are axis-aligned boxes in `world.obstacles` (`half`, or `hx`/`hz` for rectangles), resolved by `pushOutOfObstacles`.
- **Monsters** all come from `makeMonster(big, potion, ragged, bomber)` (the boss has its own `makeBoss`); behaviour is in `updateMonsters`. All damage to monsters goes through `damageMonster`, which also hands out rewards.
- **Chests** carry a `reward` key into `SWORDS`. Sword levels only go up; the jungle sword's jump damage is kept separately.
- **Models** are built from boxes in code and sounds are generated with Web Audio. There are no asset files.

To add a world: add it to `WORLD_INFO`, add its content in `buildWorld`, add a key to `TRAVEL_KEYS` and a line to the menu in `index.html`.

## Running

```
node server.js
```

Then open http://localhost:8080. The game cannot be opened straight from disk, because browsers do not load ES modules from `file://`.

## Testing

```
node tests/smoke.mjs
```

This runs `main.js` in Node with a stubbed renderer, window and document, and checks the rules and numbers (damage, rewards, timers, limits, teleports). Run it after every change and extend it when a new rule is added. It exits with code 1 if a check fails.

The test cannot see or hear anything. Unless you have looked at the page in a browser yourself, tell the user that the visuals and sounds are unverified. In the first sessions the Chrome extension was not connected, so nothing was ever checked visually by Claude.

## Committing

- One commit per working step, with a short message. Earlier messages are Polish without diacritics; either language is fine.
- The repository uses the SHA-256 object format, because the GitHub repository was created that way.
