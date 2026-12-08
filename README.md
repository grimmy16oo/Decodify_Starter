# Decodify

Decodify is a 2D platformer built with Phaser 3, TypeScript, and Vite for the Decode December Hackathon. Starting from the two-level starter kit, this submission expands the campaign to four levels featuring Double Jump, Glitch Dash, shatterable Corrupted Blocks, a floating Cipher companion, dimension-hopping gallery puzzles, a four-zone laser-and-drone Chrono Vault facility, procedural Web Audio SFX, and asynchronous Gemini AI dialogue with complete offline fallbacks.

## Getting Started

1. Requires Node.js `>=22.12.0` (`node -v`).
2. Install dependencies:
   - `npm install` (or `npm.cmd install` on Windows PowerShell)
3. Run locally:
   - `npm run dev` (or `npm.cmd run dev`)
4. Optional AI configuration (`.env.local`, gitignored):
   - Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` (unprefixed, server-side only), `VITE_AI_BASE_URL=/gemini/v1beta`, and `VITE_AI_MODEL=gemini-3.5-flash-lite`, or configure `/llm/v1` via `FREELLMAPI_URL`.
   - Restart `npm run dev`. The full game boots and completes normally with no `.env.local` or AI server running.

---

## Levels

Registered in `src/levels/worlds.ts`:

| ID        | Name               | File                          | What It Teaches / Does |
| --------- | ------------------ | ----------------------------- | ---------------------- |
| `1-1`     | First Steps        | `src/levels/world1/1-1.json`  | Teaches horizontal movement (`A`/`D` or arrows) and jumping (`Space`) behind a 3-step tutorial barrier, then introduces coins, stompable Walkers, spikes, bounce springs, and the goal flag. |
| `1-2`     | The Toolkit        | `src/levels/world1/1-2.json`  | Combines horizontal moving platforms, high coin arcs via springs, spikes, and patrolling Walkers suited for Double Jump and Glitch Dash across pits. |
| `level-3` | The Living Gallery | `src/levels/level3.json`      | Dimension-switching hub where the player talks to Orion, warps (`E`) between `MAIN_HALL`, `STARRY_NIGHT`, and `GOLDEN_AUTUMN` paintings to recover 4 Canvas Pieces, and restores the Masterpiece Easel to unlock the exit. |
| `level-4` | The Chrono Vault   | `src/levels/level4.json`      | Four-zone temporal facility (`Vault Reception`, `Temporal Security`, `Time Control Room`, `Temporal Escape`) where players time past cycling lasers and hovering drones, collect 3 Time Crystals, and activate 2 switches to power open the exit portal. |

---

## Custom Mechanics and Entities

- **Double Jump** (`src/systems/JumpState.ts`, `src/entities/Player.ts`): Grants one mid-air jump (`doubleJumpRatio = 0.88`) alongside coyote time and jump buffering.
- **Glitch Dash** (`src/systems/DashState.ts`, `src/entities/Player.ts`): Triggers a horizontal dash burst on `Shift` or `X` with directional afterimages, temporary invulnerability frames against enemies/hazards, and wall-shattering force.
- **Corrupted Block (`corrupted.block`)** (`src/entities/CorruptedBlock.ts`, `src/utils/corruptedBlock.ts`, `src/content/index.ts`): Static obstacle with animated scanline/glitch jitter that blocks normal walking or jumping, shatters on Glitch Dash, refreshes the player's air-dash, and gives a vertical bounce.
- **Cipher Companion** (`src/entities/CipherCompanion.ts`, `src/entities/Npc.ts`, `src/scenes/GameScene.ts`): Non-physical floating companion sprite spawned in every level that defines an NPC named `"Cipher"`. Eases behind and above the player, attaches a camera-clamped timed speech bubble for level hints and adaptive lines, and stops speaking when paused, dying, or completed.
- **Interactive Tutorial Gate & Guide** (`src/systems/MovementGuideState.ts`, `src/ui/MovementGuideOverlay.ts`, `src/scenes/GameScene.ts`): Level 1 HUD checklist (`Left`, `Right`, `Jump`) paired with a full-height static containment barrier that lowers once all three inputs are demonstrated.
- **Gallery Dimensions & Masterpiece Restoration** (`src/systems/DimensionState.ts`, `src/entities/GalleryPortal.ts`, `src/entities/DimensionPlatform.ts`, `src/entities/DimensionHazard.ts`, `src/entities/CanvasPiece.ts`, `src/entities/MasterpieceEasel.ts`): Warps between `MAIN_HALL`, `STARRY_NIGHT`, and `GOLDEN_AUTUMN` on `E`, swapping backgrounds, one-way painting platforms, painting hazards (`ink_puddle` / `palette_knife`), 4 Canvas Pieces, curator NPC `Orion` hints, and the exit-unlocking `MasterpieceEasel`.
- **Chrono Vault Systems & Entities** (`src/systems/TvaSystems.ts`, `src/entities/tva/TimeCrystal.ts`, `src/entities/tva/TemporalLaser.ts`, `src/entities/tva/TvaSwitch.ts`, `src/entities/enemies/SecurityDrone.ts`, `src/entities/tva/TemporalPortal.ts`): Tracks 3 unique `TimeCrystal` pickups and 2 `E`-activated `TvaSwitch` pedestals (Switch `1` unlocks powered `MovingPlatform`s; Switch `2` transitions `TemporalPortal` from `LOCKED` -> `ACTIVATING` -> `ACTIVE`), manages cycling `INACTIVE -> WARNING -> ACTIVE` lasers, hovering `SecurityDrone` patrols, zone title transitions, and prior-zone checkpoint restoration across lives.
- **Procedural Audio & Live Tuning** (`src/systems/SoundSynth.ts`, `src/ui/TuningPanel.ts`, `src/config/physics.ts`): Synthesizes Web Audio sound effects for movement, pickups, portals, lasers, switches, and chimes, plus an in-game `~` physics tuning panel saved to `localStorage`.

---

## Controls

Verified from `src/systems/InputManager.ts`, `src/scenes/BootScene.ts`, `src/scenes/LevelSelectScene.ts`, `src/scenes/GameScene.ts`, `src/scenes/PauseScene.ts`, `src/scenes/ResultScene.ts`, and `src/ui/TouchControls.ts`:

### Default Kit Controls
- **Move Left / Right:** `A` / `D` or `ArrowLeft` / `ArrowRight`
- **Down:** `S` or `ArrowDown`
- **Jump:** `Space`, `Z`, `W`, or `ArrowUp` (hold for higher jump)
- **Confirm / Start / Next Level:** `Enter` (also `Space` or pointer tap on Title; `Space` on Level Select)
- **Level Select Navigation:** `ArrowLeft` / `ArrowRight`, `1`–`9` quick-play, `Esc` back to Title
- **Pause / Resume:** `Esc` or `P`
- **Restart Current Level:** `R` (in `GameScene`, `PauseScene`, or `ResultScene`)
- **Quit to Level Select (from Pause):** `Q`
- **Live Physics Tuning Panel:** `` ` `` / `~` (`BACKTICK`)
- **Erase Saved Progress (on Title screen):** Press `R` twice
- **Touch Controls:** On-screen `Left`, `Right`, and `Jump` buttons (`src/ui/TouchControls.ts`)

### Added Controls
- **Double Jump:** Press any Jump key (`Space`, `Z`, `W`, or `ArrowUp`) a second time while airborne
- **Glitch Dash:** `ShiftLeft` / `ShiftRight` or `X` (`DASH_KEYS` in `src/systems/InputManager.ts`)
- **Interact (Gallery Portals & Chrono Vault Switches):** `E` (`INTERACT_KEYS` in `src/systems/InputManager.ts`)
- **Judge Shortcut (Unlock All Levels):** `U` on Level Select (`LevelSelectScene.ts`)
- **Audio Mute:** Not present (no mute key or `M` binding is implemented in `SoundSynth.ts` or scene key handlers)

---

## Asset Credits

- **Generated in Code (Procedural Canvas 2D & Web Audio API):**
  - Core tiles, spikes, springs, coins, goal flag, Corrupted Blocks, particles, decorations, Hero spritesheet frames, Walker, generic NPC, Cipher, and Sentinel bot sprites are drawn in code via HTML5 Canvas (`src/core/textures.ts`).
  - Procedural fallback backdrops and entity graphics for Level 3 (`src/core/galleryTextures.ts`) and Level 4 (`src/core/tvaTextures.ts`) are generated in code when image files are absent.
  - All sound effects (jump, double jump, dash, shatter, coin/crystal pickup, switches, lasers, clock ticks, portals, chimes, level complete) are generated in code using the browser Web Audio API (`src/systems/SoundSynth.ts`).
- **Self-Made / Project-Bundled Visual Assets (`public/assets/`):**
  - `bg_gallery_hall_two_portals.jpg`, `bg_painting_world.jpg`, `bg_autumn_painting.jpg`, `gallery_props.png`, `tva_bg_reception.jpg`, `tva_bg_security.jpg`, `tva_bg_control.jpg`, `tva_enemies_sheet.png`, and `tva_props_sheet.png` were created for this project using Gemini image generation and sliced/composited in `src/core/galleryTextures.ts` and `src/core/tvaTextures.ts`.
- **Starter Kit & External Libraries:**
  - `demo-hero.png`, `demo-npc.png`, and `demo-enemy.png` in `public/assets/` come from the Decode December workshop starter repository.
  - Built with Phaser (`3.90.0`, MIT License) and Vite (`8.4.1`, MIT License). No third-party external sprite packs or audio files are bundled (`public/audio/` contains only `README.md`).

---

## AI and Offline Behaviour

Defined across `vite.config.ts`, `src/ai/client.ts`, `src/systems/DialogueManager.ts`, `src/systems/DimensionState.ts`, `src/entities/CipherCompanion.ts`, and `src/scenes/GameScene.ts`:

- **What the model decides:**
  - `GameScene.setupLevelBotDialogue()` asks for up to 2 short welcome lines (`<= 14` words each) for level NPCs once per level/bot and caches them in memory.
  - `GameScene.refreshCuratorDialogue()` generates progress-aware hint lines for Orion in Level 3 using `DimensionState.buildCuratorHints()`.
  - `DialogueManager` requests single-line Cipher reactions (`<= 14` words) for player deaths, collectible milestones (first, half, all), consecutive-death struggle tiers (subtle hint on 2nd consecutive death, direct hint on 3rd), and level completion.
  - Requests route asynchronously through Vite's server-side `/gemini` dev proxy (`x-goog-api-key` injected from `GEMINI_API_KEY` in `.env.local`, defaulting to `gemini-3.5-flash-lite`) or an optional `/llm/v1` gateway, keeping secrets off the client.
- **What the game guarantees:**
  - AI output never alters physics constants, tilemaps, collisions, pickups, level progression, or win/loss rules.
  - All AI calls run off the frame loop with a 25s `AbortController` timeout (`src/ai/client.ts`), 12s cooldown between `DialogueManager` requests, single in-flight request lock, quote/markdown stripping, word caps, and `eventEpoch` staleness checks so late replies never overwrite newer events or restarted runs.
- **Fallback when the server is off:**
  - When `.env.local` is absent, no proxy is active (e.g., static `dist/` preview), or any request fails/times out, `ask()` / `askLines()` catch errors and resolve to `null`.
  - Levels immediately use the hand-authored `lines` inside `1-1.json`, `1-2.json`, `level3.json`, and `level4.json`; Orion uses deterministic fragment-count hints from `DimensionState.buildCuratorHints()`; and `DialogueManager` immediately emits deterministic authored fallbacks (`DEATH_FALLBACKS`, `SUBTLE_HINTS`, `DIRECT_HINTS`, `COLLECTIBLE_FALLBACKS`, `COMPLETION_FALLBACKS`) while marking `aiOffline` where appropriate so movement and progression are never blocked.

---

## Verification Commands

- `npm run validate` — Validates all level JSON maps and object coordinates (`scripts/validate-levels.ts`)
- `npm run typecheck` — Runs TypeScript checks (`tsc --noEmit`)
- `npm test` — Runs the Vitest unit suite (`tests/unit/`)
- `npm run build` — Type-checks and builds `dist/`
- `npm run check` — Runs identity verification (`Decodify`), secret scanning in `src/`, `validate`, `typecheck`, `test`, and `build` (`scripts/verify-submission.ts`)
