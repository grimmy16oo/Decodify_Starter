# Decodify: Decode December Online Preliminary Edition

Decodify is a 2D Phaser 3 + TypeScript platformer built for the **Decode December: Online Preliminary Hackathon** (5 hours, top 50 teams qualify for the Onsite Final).

Expanded from the 2-level starter into a 4-level campaign featuring **Double Jump**, **Glitch Dash**, shatterable **Corrupted Blocks**, **The Living Gallery** (dimension-hopping painting puzzles with optional AI curator dialogue + offline fallback), **TVA: The Temporal Facility** (4-zone laser/drone gauntlet with switches, Time Crystals, checkpoints, and a 3-state exit portal), plus procedural Canvas 2D art and Web Audio synthesized sound effects.

## Prerequisites and quickstart

Install **Node 22.12+ LTS** before running (`node -v` to verify).

```bash
npm install
npm run dev
```

On Windows PowerShell, if `npm` fails with a script execution policy error, run `npm.cmd` instead (`npm.cmd install`, `npm.cmd run dev`, `npm.cmd run check`). Open the printed URL, click the canvas if needed, and press `Enter` twice to play.

## Keep the name

The game preserves the required **Decodify** identity across the title screen (`TitleScene`), browser tab (`index.html`), this README heading, and `package.json`.

## Controls

| Action | Keys |
| :--- | :--- |
| Move left / right | `A` / `D` or `ArrowLeft` / `ArrowRight` |
| Jump / Double Jump | `Space`, `W`, `Z`, or `ArrowUp` (tap again in mid-air for double jump) |
| Down input | `S` or `ArrowDown` |
| Glitch Dash (with i-frames + shatter) | `Shift` (`ShiftLeft` / `ShiftRight`) or `X` |
| Interact (Portals / TVA Switches) | `E` |
| Start / Confirm / Next Level | `Enter` |
| Quick-Play unlocked level (Level Select) | `1`–`9` or `ArrowLeft` / `ArrowRight` + `Enter` |
| Restart current level | `R` (or **Restart level** in Pause menu) |
| Pause / Resume | `Esc` or `P` |
| Quit to Level Select (from Pause menu) | `Q` |
| **Judge shortcut:** Unlock all levels (Level Select) | `U` |
| Live physics tuning panel | `~` (backtick) |
| Erase saved progress (Title screen) | `R` twice on the Title screen |

Touch devices receive on-screen `◀`, `▶`, and `⤒` touch buttons automatically via `TouchControls`. Full procedural Web Audio sound effects (jumps, double jump, Glitch Dash, shatter, tutorial chimes, portals, canvas restoration, clock ticks, lasers, Time Crystals, TVA switches, level complete) are synthesized at runtime in `src/systems/SoundSynth.ts`.

## Hackathon rules and judging

- **Time and cutoff:** 5 hours. The top 50 teams qualify for the Onsite Final.
- **AI coding assistants:** Cursor, Copilot, Claude, Codex, and similar tools are allowed. Test and understand every change you submit.
- **Originality rule:** Copying tutorial examples from [docs/CHALLENGES.md](docs/CHALLENGES.md) (`Bouncer`, `Gem`, `npc.keeper`) unchanged only meets the minimum `R3`/`R4` baseline. High Creativity scores require original mechanics, enemies, level design, or visual identity.
- **Deliverables:** Your GitHub repository (or project folder), a **2 to 5 minute demo or explanatory video** showing your changes and gameplay, and a short change summary in your README (plus offline AI proof if you implement the AI track; a live URL is optional).

### Scoring rubric (100% Base + Up to 15% Bonus)

| Criterion | Weight | What judges look for |
| :--- | :---: | :--- |
| Gameplay and Fun | 30% | Playable, readable, fair progression, enjoyable for a first-time player |
| Technical Execution | 25% | Clean data-driven code, zero console errors, passes `npm run check` |
| Creativity and Identity | 25% | Original mechanics, enemies, level ideas, art, or theme |
| Craft and Polish | 20% | Controls, visual readability, juice, feedback, audio |
| AI Integration (Optional Bonus) | Up to +15% | Runtime AI feature (dialogue, levels, cast) with graceful offline fallback |

A strong non-AI game competes at full 100% weight. If you add AI, the game must still boot and finish with the AI gateway switched off.

## Levels, Custom Mechanics & Runtime AI

- **1-1 "First Steps"** (`src/levels/world1/1-1.json`): Expanded starter level with an interactive 3-step spawn movement tutorial (`MovementGuideState` + `MovementGuideOverlay`), tutorial energy barrier, coin arcs, stompable walkers, spring launch, and **Ultron** greeting NPC.
- **1-2 "The Toolkit"** (`src/levels/world1/1-2.json`): Introduces **Glitch Dash** (`Shift`/`X`, `DashState` with afterimage ghosts and invulnerability frames), shatterable **Corrupted Blocks** (`CorruptedBlock` that grant air-dash refresh & bounce), moving platforms, and **Cipher** NPC.
- **level-3 "The Living Gallery"** (`src/levels/level3.json`): Custom 3-zone painting-world level (`MAIN_HALL`, `STARRY_NIGHT`, `GOLDEN_AUTUMN`) with `E`-activated **Gallery Portals** (`GalleryPortal`), dimension-specific platforms/hazards (`DimensionPlatform`, `DimensionHazard`), **4 Missing Canvas Pieces** (`CanvasPiece`), an interactive **Masterpiece Easel** (`MasterpieceEasel`) to unlock the exit, **Orion** (`npc.curator`), and procedural SFX.
- **level-4 "TVA: The Temporal Facility"** (`src/levels/level4.json`): Continuous 4-zone TVA challenge (`ZONE 1 · TVA RECEPTION`, `ZONE 2 · TEMPORAL SECURITY`, `ZONE 3 · TIME CONTROL ROOM`, `ZONE 4 · TEMPORAL ESCAPE`) featuring:
  - Distinct per-zone parallax backgrounds, subtle floating amber motes, and colored vertical zone divider beams (`Zone 1`–`Zone 4`).
  - **Miss Minute** (`npc.keeper`) spawns beside the start with an automatic one-time briefing.
  - **Time Crystals (`3`)** & single-use **`E`-activated TVA Control Switches (`2`)** wired to unlock power-gated `MovingPlatform`s (`Switch 1`) and the 3-state **Temporal Exit Portal** (`LOCKED -> ACTIVATING -> ACTIVE`).
  - Timed **Temporal Laser Scanners** (`INACTIVE -> WARNING -> ACTIVE` cycle with telegraphing and hit invulnerability frames) and patrolling **Security Drones** (`SecurityDrone`).
  - Zone-based death checkpoints (`Zone 2 -> Zone 1`, `Zone 3 -> Zone 2`, `Zone 4 -> Zone 3`) preserving collected crystals and switches, while manual `R` / Pause restarts reset level progress cleanly (`GameState.restartCurrentLevel()`).
  - Dedicated HUD objective strip (`TIME CRYSTALS: 0/3`, `SWITCHES: 0/2`, active Zone pill, dynamic objectives) and Web Audio SFX (`SoundSynth.ts`).
- **Live & Offline AI Behavior (Track E — `src/ai/client.ts`):**
  - When playing **Level 3** in `MAIN_HALL`, `GameScene.refreshCuratorDialogue()` calls `askLines()` non-blockingly against `VITE_AI_BASE_URL` (default `/llm/v1`), `VITE_AI_API_KEY`, and `VITE_AI_MODEL` (via `.env.local`, never committed, zero hardcoded keys, `25s` timeout) to generate dynamic progress-aware poetic hints for **Orion**.
  - **Offline fallback:** If `.env.local` is absent or the LLM gateway is stopped/unreachable/times out, `askLines()` resolves to `null`, `GameScene` marks `aiOffline = true`, and Orion immediately uses deterministic, progress-aware `fallbackLines` from `DimensionState.buildCuratorHints()` so gameplay never stalls or crashes.
- **Physics, Tuning & Validation:** `JumpState` (coyote time, jump buffer, mid-air double jump), `DashState`, live `~` `TuningPanel` persisted to `localStorage`, and `npm run validate` (`validateLevel`).

## Asset Credits & Attribution

- **Custom Level 3 & Level 4 Visuals (`public/assets/`):** `bg_gallery_hall_two_portals.jpg`, `bg_painting_world.jpg`, `bg_autumn_painting.jpg`, `gallery_props.png`, `tva_bg_reception.jpg`, `tva_bg_security.jpg`, `tva_bg_control.jpg`, `tva_enemies_sheet.png`, and `tva_props_sheet.png` are custom pixel-art assets created/generated with AI image generation tooling (Google Gemini) for this submission, paired with automatic procedural Canvas 2D fallbacks in [`src/core/galleryTextures.ts`](src/core/galleryTextures.ts) and [`src/core/tvaTextures.ts`](src/core/tvaTextures.ts).
- **Procedural Canvas 2D Art (`src/core/textures.ts`):** In-game hero sprite strip, tiles, coins, spikes, springs, `CorruptedBlock`, `Ultron` silver-armor NPC, `Cipher` blue monitor-bot sprite, `Bit` & `Miss Minute` orange mascot sprite (drawn procedurally from custom Gemini-generated reference sheets), and particles are generated directly on HTML5 Canvas at boot.
- **Starter Kit Demo Sprites (`public/assets/`):** `demo-hero.png`, `demo-npc.png`, and `demo-enemy.png` are bundled from the official Decodify workshop starter repository.
- **Audio (`src/systems/SoundSynth.ts`):** All sound effects are procedurally synthesized in-browser via the Web Audio API (no external audio assets or third-party licenses required).
- **Typography:** Built-in system UI and monospace font stacks (`Trebuchet MS`, `system-ui`, `ui-monospace`, `Cascadia Mono`, `Menlo`) configured in [`src/config/game.ts`](src/config/game.ts).

## Project map

```text
src/
  main.ts                 Phaser config + scene list
  types.ts                shared, Phaser-free data types
  ai/client.ts            OpenAI-compatible /v1 client used by Level 3 (with offline fallback)
  config/                 game constants, depth layers, physics tuning, visual themes
  core/                   EventBus, entity registry, procedural art (textures, gallery, tva), animations
  content/                hero spec + entity registrations (coins, enemies, portals, TVA objects)
  data/legend.ts          map character -> tile kind rules
  entities/               Player, Enemy, Walker, SecurityDrone, Npc, Coin, CorruptedBlock,
                          GalleryPortal, CanvasPiece, MasterpieceEasel, MovingPlatform, tva/*
  levels/                 worlds.ts, world1/*.json, level3.json, level4.json
  scenes/                 Boot, Preload, Title, LevelSelect, Game, Hud, Pause, Result
  systems/                InputManager, JumpState, DashState, MovementGuideState, DimensionState,
                          TvaSystems, LevelManager, SaveManager, GameState, SoundSynth
  ui/                     Button, TuningPanel, MovementGuideOverlay, TouchControls
  utils/                  math, corruptedBlock, level validation
public/
  assets/                 custom Level 3/4 backgrounds & sheets + starter demo PNGs
  audio/                  optional audio placeholder notes (all SFX generated via Web Audio)
scripts/
  validate-levels.ts      level JSON validator
  verify-submission.ts    one-command pre-submission check (npm run check)
tests/
  unit/                   Vitest unit tests (50+ tests covering mechanics, validation, saves)
  e2e/                    Playwright smoke tests
docs/                     CHALLENGES.md, CHARACTERS.md, AI.md, EXTENDING.md, LEVEL_FORMAT.md, TUNING.md, ASSETS.md, Decodify_Problem_Statement.pdf
```

## Common tasks

| I want to... | Do this |
| :--- | :--- |
| Draw a character | Put art in `public/assets/`, load in `PreloadScene`, point a texture key at it |
| Change the hero's look | Draw a 256x32 sheet and point `PLAYER_SPEC.texture` at it |
| Change how the hero moves | Subclass `Player` and return it from `createPlayer` |
| Add an NPC | Add `"type": "npc.keeper"` in level JSON, or register a type in `src/content/index.ts` |
| Add an enemy | Copy `Walker`, change `tick()`, register in `src/content/index.ts` |
| Add a level | Copy `_template.json`, import and add it in `src/levels/worlds.ts` |
| Change physics feel | Press `~` and tune live, then copy values into `src/config/physics.ts` |
| Add sound | Follow [CHALLENGES.md](docs/CHALLENGES.md#challenge-11--give-it-a-voice) |
| Add runtime AI (Bonus) | Follow [docs/AI.md](docs/AI.md) |

## Scripts and submission check

Run `npm run check` before submitting. It verifies that the `Decodify` name is intact, checks `src/` for hardcoded API keys, and runs `validate`, `typecheck`, `test`, and `build`.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Start Vite dev server with hot reload |
| `npm run check` | Run Decodify identity check, secret scan, `validate`, `typecheck`, `test`, and `build` |
| `npm run build` | Type-check and build static files into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright smoke test (`npx playwright install chromium` once) |
| `npm run validate` | Validate every level JSON |
| `npm run format` | Run Prettier across the project |

## Deploying (optional)

`vite.config.ts` sets `base: './'`, so `dist/` works on Vercel, Netlify, or GitHub Pages. Never commit `.env.local` or put real provider keys in `VITE_` variables.

## Note for organizers and judges

Read [docs/Decodify_Problem_Statement.pdf](docs/Decodify_Problem_Statement.pdf) and [docs/CHALLENGES.md](docs/CHALLENGES.md) before kickoff. On Level Select, press **`U`** to unlock every level in a team's build immediately so you can reach custom levels in seconds.
