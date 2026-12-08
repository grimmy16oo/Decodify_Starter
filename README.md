# Decodify: Decode December Online Preliminary Edition

Decodify is a 2D platformer built with Phaser 3, TypeScript, and Vite. Starting from the two-level workshop kit, this version expands the game into a four-level campaign featuring Double Jump, Glitch Dash, shatterable Corrupted Blocks, dimension-hopping gallery puzzles, a four-zone TVA laser-and-drone facility, procedural Web Audio sound effects, and non-blocking Gemini AI dialogue with full offline fallback.

------------------------------------------------------------------------

## Step 1: Prerequisites and Running the Game

1. Install Node.js 22.12+ LTS (check with `node -v`).
2. Install dependencies:
   `npm install` (or `npm.cmd install` on Windows PowerShell)
3. Start the local dev server:
   `npm run dev` (or `npm.cmd run dev`)
4. Open the printed localhost URL in your browser, click the canvas if needed, and press `Enter` twice to start Level 1.

Optional AI Setup (Local Development):
The game boots and finishes completely without an API key. To enable live Gemini AI dialogue during `npm run dev`:
1. Copy `.env.example` to `.env.local` (`.env.local` is ignored by git).
2. Add your server-only key in `.env.local`:
   `GEMINI_API_KEY=your-key-here`
   `VITE_AI_BASE_URL=/gemini/v1beta`
   `VITE_AI_MODEL=gemini-3.5-flash-lite`
3. Restart `npm run dev`. Never prefix your API key with `VITE_`.

------------------------------------------------------------------------

## Step 2: Controls

- Move left / right: `A` / `D` or `ArrowLeft` / `ArrowRight`
- Jump / Double Jump: `Space`, `W`, `Z`, or `ArrowUp` (press again in mid-air for Double Jump)
- Down input: `S` or `ArrowDown`
- Glitch Dash: `Shift` (`ShiftLeft` / `ShiftRight`) or `X` (burst dash with invulnerability frames; shatters Corrupted Blocks)
- Interact (enter Gallery Portals / toggle TVA Switches): `E`, `W`, or `ArrowUp`
- Confirm / Start / Next Level: `Enter`
- Quick-play unlocked level (on Level Select): `1`-`9` or `ArrowLeft` / `ArrowRight` + `Enter`
- Unlock all levels (judge shortcut on Level Select): `U`
- Restart current level: `R` (or via the Pause menu)
- Pause / Resume: `Esc` or `P`
- Quit to Level Select (from Pause menu): `Q`
- Live physics tuning panel: `~` (backtick)
- Erase saved progress (on Title screen): press `R` twice
- Touch devices: automatic on-screen Left, Right, and Jump buttons

------------------------------------------------------------------------

## Step 3: Levels and How to Play Them

Level 1: First Steps (`src/levels/world1/1-1.json`)
- Objective: Complete the movement tutorial, cross the meadow course, and reach the east goal flag.
- How to play:
  1. Follow the top-center 3-step movement guide: move left (`A` / `ArrowLeft`), move right (`D` / `ArrowRight`), and jump (`Space`).
  2. A full-height cyan tutorial barrier blocks both you and the first Walker enemy from crossing until all three steps are completed.
  3. Once the barrier opens, talk to Ultron, collect coins, stomp Walkers from above, use the spring pad, and reach the flag.

Level 2: The Toolkit (`src/levels/world1/1-2.json`)
- Objective: Cross moving platforms, avoid spikes, and reach the exit portal frame.
- How to play:
  1. Walk past Cipher for level tips displayed in a speech bubble above his head.
  2. Ride horizontal moving platforms over wide pits and use the spring to reach high coin arcs.
  3. Use Double Jump and Glitch Dash (`Shift` / `X`) to clear spikes and patrolling Walkers cleanly.

Level 3: The Living Gallery (`src/levels/level3.json`)
- Objective: Recover all 4 Missing Canvas Pieces from two painting worlds, restore the Masterpiece Easel, and exit the Main Hall.
- How to play:
  1. Start in `MAIN_HALL` and speak with Orion (`npc.curator`).
  2. Stand in front of Portal 1 (left, `Starry Night`) or Portal 2 (right, `Golden Autumn`) and press `E` to warp between dimensions.
  3. Each painting swaps active backgrounds, platforms (`DimensionPlatform`), and hazards (`DimensionHazard`: ink puddles in Starry Night, palette knives in Golden Autumn).
  4. Collect 2 Canvas Pieces in Starry Night and 2 in Golden Autumn (4 total), return to `MAIN_HALL`, touch the Masterpiece Easel (`MasterpieceEasel`) to restore the painting, and step into the unlocked exit.

Level 4: TVA: The Temporal Facility (`src/levels/level4.json`)
- Objective: Collect 3 Time Crystals, activate 2 Control Switches, power up the Temporal Exit Portal, and escape through all 4 facility zones.
- How to play:
  1. Zone 1 (TVA Reception): Listen to Miss Minute's spawn briefing and collect the first Time Crystal while timing your movement past vertical and horizontal Temporal Lasers (`INACTIVE -> WARNING -> ACTIVE`).
  2. Zone 2 (Temporal Security): Ride platforms past hovering Security Drones (`SecurityDrone`), grab the second Time Crystal, and press `E` at Switch 1 to power online the gated moving platforms.
  3. Zone 3 (Time Control Room): Use the newly powered platforms and Glitch Dash to collect the third Time Crystal and navigate past lasers and drones.
  4. Zone 4 (Temporal Escape): Press `E` at Switch 2 to charge the Temporal Exit Portal (`LOCKED -> ACTIVATING -> ACTIVE`) and enter the Timedoor to finish.
  5. Zone checkpoints: If you lose a life with lives remaining in Zones 2-4, you respawn at a safe checkpoint in the prior zone with collected Time Crystals and activated Switches preserved.

------------------------------------------------------------------------

## Step 4: Gameplay and UI Features Added

- Double Jump (`src/systems/JumpState.ts`, `src/entities/Player.ts`): Mid-air second jump (`doubleJumpRatio = 0.88`) with particle burst and synthesized audio, alongside coyote time and jump buffering.
- Glitch Dash and Corrupted Blocks (`src/systems/DashState.ts`, `src/entities/CorruptedBlock.ts`): Horizontal burst (`Shift` / `X`) with afterimage ghosts, hazard/enemy i-frames, and dash-breakable barriers that refresh air-dash and bounce the player upward.
- Tier 1 Interactive Tutorial Containment (`src/systems/MovementGuideState.ts`, `src/ui/MovementGuideOverlay.ts`, `src/scenes/GameScene.ts`): 3-step movement practice HUD and full-height (`y = 0..480`) static physics barrier blocking both player jumps and Enemy 1 until completed.
- Level Select Alignment (`src/scenes/LevelSelectScene.ts`): Four evenly spaced cards labeled `Level 1` through `Level 4` with aligned titles, stats, and status badges.
- Camera-Clamped NPC Speech Bubbles (`src/entities/Npc.ts`): Dark-blue rounded speech bubbles with light borders and directional pointers anchored above each NPC, clamped inside the viewport (`x` in `[130, width - 130]`, `y >= 70`, flipping below the NPC near the top of the screen) and fading out after 3.6 seconds without blocking the ground or top-center hint toasts.
- Procedural Audio and Tuning (`src/systems/SoundSynth.ts`, `src/ui/TuningPanel.ts`): Web Audio SFX for jumps, dashes, shatters, portals, lasers, crystals, switches, and tutorial chimes; live `~` tuning panel saved to `localStorage`.

------------------------------------------------------------------------

## Step 5: Gemini AI Implementation

1. Secure Local Proxy (`vite.config.ts`, `.env.example`):
   - Vite configures a server-side `/gemini` dev proxy targeting `https://generativelanguage.googleapis.com`.
   - `GEMINI_API_KEY` is read only in Node inside `vite.config.ts` and injected via the `x-goog-api-key` header on `proxyReq`.
   - The key is never read from `VITE_*` variables, never sent by browser code, and never bundled into `dist/`.
   - An optional `/llm` OpenAI-compatible proxy (`FREELLMAPI_URL`) is also preserved.

2. Shared AI Client (`src/ai/client.ts`):
   - Exposes `ask()`, `askJson()`, and `askLines()` with a 25-second `AbortController` timeout and `null`-on-failure contract.
   - Uses Gemini's native REST endpoint `/v1beta/models/{model}:generateContent` (default model `gemini-3.5-flash-lite`) and preserves the OpenAI-compatible `/chat/completions` branch.
   - All requests run asynchronously outside the game loop so slow responses or offline mode never block physics or input.

3. Cipher AI Companion (`src/systems/DialogueManager.ts`):
   - Player death reactions (`onPlayerDeath`): Reacts to `enemy`, `hazard`, `pit`, and `laser` life losses, surviving `GameScene` restarts for respawns (shown in the NPC speech bubble when visible in view) and updating `ResultScene` on Game Over.
   - Level completion reactions (`onLevelComplete`): Generates a short reaction on `ResultScene` when finishing a level, updating the Result screen card asynchronously if Gemini responds after transition.
   - Collectible milestone reactions (`onCollectibleMilestone`): Triggers once at first (1), 50%, and 100% milestones for coins, Level 3 Canvas Pieces, and Level 4 Time Crystals without reacting to every pickup.
   - Struggle detection (`resolveStruggleTier`): Tracks consecutive deaths within a level; triggers a subtle hint after 2 consecutive deaths and a direct hint after 3 consecutive deaths, resetting on level completion, new runs, and game resets.
   - Guardrails: 14-word line cap, 12-second minimum AI cooldown, single in-flight request lock, duplicate-event and `eventEpoch` staleness protection, and immediate deterministic fallbacks when offline or timed out.

4. Level Bot Speech Bubbles (`src/entities/Npc.ts`, `src/scenes/GameScene.ts`):
   - Level 3 (`Orion`): `GameScene.refreshCuratorDialogue()` generates progress-aware hints based on remaining painting fragments (`DimensionState.buildCuratorHints()`), falling back to deterministic hints if offline.
   - Levels 1, 2, and 4 (`Ultron`, `Cipher`, `Miss Minute`): `GameScene.setupLevelBotDialogue()` generates short level-specific welcome lines once per level/bot using the bot's personality and authored level details, caching results across respawns and displaying them in the NPC's speech bubble (with authored JSON lines preserved as fallback).

------------------------------------------------------------------------

## Step 6: Project Structure

- `src/main.ts` - Phaser game configuration and scene registration
- `src/types.ts` - Shared TypeScript interfaces and EventBus event map
- `src/ai/client.ts` - Gemini REST and OpenAI-compatible async client
- `src/config/` - Game dimensions/depths, physics tuning, and themes
- `src/core/` - EventBus, entity registry, procedural Canvas textures, animations
- `src/content/` - Hero spec and entity factory registrations
- `src/entities/` - `Player`, `Enemy`, `Walker`, `SecurityDrone`, `Npc`, `Coin`, `CorruptedBlock`, `GalleryPortal`, `CanvasPiece`, `MasterpieceEasel`, `MovingPlatform`, and `tva/` entities
- `src/levels/` - `worlds.ts`, `world1/1-1.json`, `world1/1-2.json`, `level3.json`, `level4.json`
- `src/scenes/` - `Boot`, `Preload`, `Title`, `LevelSelect`, `Game`, `Hud`, `Pause`, `Result`
- `src/systems/` - `InputManager`, `JumpState`, `DashState`, `MovementGuideState`, `DimensionState`, `TvaSystems`, `DialogueManager`, `LevelManager`, `SaveManager`, `GameState`, `SoundSynth`
- `src/ui/` - `Button`, `TuningPanel`, `MovementGuideOverlay`, `TouchControls`
- `src/utils/` - Math helpers, Corrupted Block resolution, level validator
- `scripts/` - `validate-levels.ts` and `verify-submission.ts`
- `tests/` - Vitest unit tests (`tests/unit/`) and Playwright smoke tests (`tests/e2e/`)

------------------------------------------------------------------------

## Step 7: Verification Commands

- `npm run validate` - Validate all level JSON maps and object coordinates
- `npm run typecheck` - Run TypeScript compiler checks (`tsc --noEmit`)
- `npm test` - Run Vitest unit test suite
- `npm run build` - Type-check and build static production files into `dist/`
- `npm run check` - Run identity check, secret scan in `src/`, `validate`, `typecheck`, `test`, and `build`
- `npm run preview` - Serve the built `dist/` bundle locally
- `npm run test:e2e` - Run Playwright smoke tests (requires `npx playwright install chromium`)

------------------------------------------------------------------------

## Step 8: Asset Credits and Notes

- Custom Level 3 and Level 4 backgrounds/sprite sheets in `public/assets/` (`bg_gallery_hall_two_portals.jpg`, `bg_painting_world.jpg`, `bg_autumn_painting.jpg`, `gallery_props.png`, `tva_bg_reception.jpg`, `tva_bg_security.jpg`, `tva_bg_control.jpg`, `tva_enemies_sheet.png`, `tva_props_sheet.png`) were created using Gemini image generation and include procedural Canvas 2D fallbacks in `src/core/galleryTextures.ts` and `src/core/tvaTextures.ts`.
- Hero, tiles, coins, spikes, springs, Corrupted Blocks, `Ultron`, `Cipher`, `Bit`, `Miss Minute`, and particles are drawn procedurally via Canvas 2D in `src/core/textures.ts`.
- Starter demo sprites (`demo-hero.png`, `demo-npc.png`, `demo-enemy.png`) are from the Decodify workshop starter repository.
- All sound effects are synthesized in-browser via Web Audio API in `src/systems/SoundSynth.ts`.
- Built static output (`dist/`) uses `base: './'` for portable static hosting; live Gemini requests in production require deploying a server-side proxy for `/gemini/v1beta/...` so `GEMINI_API_KEY` stays off the client.
