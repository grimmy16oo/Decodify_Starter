import Phaser from 'phaser';
import { askLines } from '@/ai/client';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { TVA_COLORS, resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { CanvasPiece } from '@/entities/CanvasPiece';
import type { Coin } from '@/entities/Coin';
import type { CorruptedBlock } from '@/entities/CorruptedBlock';
import type { Enemy } from '@/entities/Enemy';
import type { GalleryPortal } from '@/entities/GalleryPortal';
import type { MasterpieceEasel } from '@/entities/MasterpieceEasel';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import type { TemporalLaser } from '@/entities/tva/TemporalLaser';
import { TemporalPortal } from '@/entities/tva/TemporalPortal';
import type { TimeCrystal } from '@/entities/tva/TimeCrystal';
import type { TvaSwitch } from '@/entities/tva/TvaSwitch';
import { getLevel, nextLevel } from '@/levels/worlds';
import { DimensionState, zoneBoundsFor, type GalleryDimension } from '@/systems/DimensionState';
import { dialogueManager, type DeathCause } from '@/systems/DialogueManager';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { MovementGuideState } from '@/systems/MovementGuideState';
import { save } from '@/systems/SaveManager';
import { soundSynth } from '@/systems/SoundSynth';
import {
  TvaMissionState,
  tvaRespawnPointForDeathZone,
  tvaZoneForCol,
  tvaZoneTitle,
} from '@/systems/TvaSystems';
import { resolveCorruptedBlockHit } from '@/utils/corruptedBlock';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult, TvaZoneId } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  corruptedBlocks: Phaser.Physics.Arcade.StaticGroup;
  portals: Phaser.Physics.Arcade.StaticGroup;
  dimensionPlatforms: Phaser.Physics.Arcade.Group;
  canvasPieces: Phaser.Physics.Arcade.Group;
  tvaCrystals: Phaser.Physics.Arcade.Group;
  tvaLasers: Phaser.Physics.Arcade.StaticGroup;
  tvaSwitches: Phaser.Physics.Arcade.StaticGroup;
}

interface GameSceneData {
  levelId?: string;
}

const BOT_PERSONALITIES: Record<string, string> = {
  Ultron: 'calculating, dryly witty, yet surprisingly helpful Meadow Sector sentinel bot',
  Bit: 'friendly, upbeat Meadow Sector guide bot',
  Cipher: 'mysterious, intelligent, slightly sarcastic, and encouraging AI companion',
  'Miss Minute': 'brisk, sharp-tongued temporal facility keeper bot',
};

const botDialogueCache = new Map<string, string[]>();

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private gameOverScheduled = false;
  private hitstopRemaining = 0;
  private tuning?: TuningPanel;
  private guideState?: MovementGuideState;
  private guideLastSnapshot = '';
  private tutorialBarrier?: Phaser.GameObjects.Rectangle;
  private tutorialBarrierWall?: Phaser.GameObjects.Rectangle;
  private tutorialBarrierCollider?: Phaser.Physics.Arcade.Collider;
  private tutorialEnemyCollider?: Phaser.Physics.Arcade.Collider;
  private levelTotalCoins = 0;
  easel?: MasterpieceEasel;
  private dimensionState?: DimensionState;
  private dimensionObjects = new Map<GalleryDimension, Phaser.GameObjects.GameObject[]>();
  private dimensionBgs?: Record<GalleryDimension, Phaser.GameObjects.Image>;
  private portalCooldownUntil = 0;
  private nearPortal?: GalleryPortal;
  private curatorNpc?: Npc;
  private lastAiHintKey = '';
  private aiOffline = false;
  private lastGoalLockedToastAt = -10000;
  private tvaMission?: TvaMissionState;
  private tvaPortal?: TemporalPortal;
  private tvaElapsedMs = 0;
  private tvaLastClockTickSec = -1;
  private tvaCurrentZone: TvaZoneId = 1;
  private nearTvaSwitch?: TvaSwitch;
  private tvaZoneBgs?: {
    reception: Phaser.GameObjects.Image;
    security: Phaser.GameObjects.Image;
    control: Phaser.GameObjects.Image;
    escape: Phaser.GameObjects.Image;
  };
  private tvaZoneWash?: Phaser.GameObjects.Rectangle;
  private tvaRespawnNotice?: string;
  private tvaAmbientEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  get canPause(): boolean {
    return !this.finished && !this.dying;
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.gameOverScheduled = false;
    this.hitstopRemaining = 0;
    this.guideState = undefined;
    this.guideLastSnapshot = '';
    this.tutorialBarrier = undefined;
    this.tutorialBarrierWall = undefined;
    this.tutorialBarrierCollider = undefined;
    this.tutorialEnemyCollider = undefined;
    this.easel = undefined;
    this.dimensionState = undefined;
    this.dimensionObjects.clear();
    this.dimensionBgs = undefined;
    this.portalCooldownUntil = 0;
    this.nearPortal = undefined;
    this.curatorNpc = undefined;
    this.lastAiHintKey = '';
    this.aiOffline = false;
    this.lastGoalLockedToastAt = -10000;
    this.tvaMission = undefined;
    this.tvaPortal = undefined;
    this.tvaElapsedMs = 0;
    this.tvaLastClockTickSec = -1;
    this.tvaCurrentZone = 1;
    this.nearTvaSwitch = undefined;
    this.tvaZoneBgs = undefined;
    this.tvaZoneWash = undefined;
    this.tvaRespawnNotice = undefined;
    this.tvaAmbientEmitter = undefined;
    this.platformPrev.clear();
    gameState.startLevel(def.id);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    if (def.id === 'level-3') {
      this.cameras.main.setBackgroundColor(0x0b0e18);
      this.dimensionState = new DimensionState(4);
      this.createGalleryBackgrounds();
    } else if (def.id === 'level-4') {
      this.cameras.main.setBackgroundColor(TVA_COLORS.charcoal);
      this.tvaMission = new TvaMissionState(3, 2);
      this.createTvaBackground((def.map[0]?.length ?? 0) * GAME.TILE_SIZE);
    } else {
      const theme = resolveTheme(def.theme);
      createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);
    }

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      corruptedBlocks: this.physics.add.staticGroup(),
      portals: this.physics.add.staticGroup(),
      dimensionPlatforms: this.physics.add.group({ allowGravity: false }),
      canvasPieces: this.physics.add.group({ allowGravity: false }),
      tvaCrystals: this.physics.add.group({ allowGravity: false }),
      tvaLasers: this.physics.add.staticGroup(),
      tvaSwitches: this.physics.add.staticGroup(),
    };

    this.level = new LevelManager(this, def);
    this.level.build();
    this.levelTotalCoins = this.groups.coins.getLength();

    const respawnPt = def.id === 'level-4' ? gameState.consumeTvaRespawn() : null;
    const spawnTile = respawnPt ? { x: respawnPt.x, y: respawnPt.y } : def.playerStart;
    if (respawnPt) {
      this.tvaRespawnNotice = `Respawned in Zone ${respawnPt.zone} · Crystals & Switches preserved`;
    }
    const spawn = this.level.tileToWorld(spawnTile.x, spawnTile.y);
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();
    this.setupMovementGuide();
    this.setupGalleryLevel();
    this.setupTvaLevel();
    this.setupLevelBotDialogue();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    const tvaInit = this.tvaMission
      ? {
          crystals: this.tvaMission.crystalCount,
          totalCrystals: this.tvaMission.totalCrystals,
          switches: this.tvaMission.switchCount,
          totalSwitches: this.tvaMission.totalSwitches,
          objective: this.tvaMission.objectiveText,
          portalState: this.tvaMission.portalState,
          zone: this.tvaCurrentZone,
          zoneTitle: tvaZoneTitle(this.tvaCurrentZone),
        }
      : undefined;

    this.scene.launch(SCENES.HUD, {
      levelId: def.id,
      showTutorial: Boolean(this.guideState),
      isGallery: Boolean(this.dimensionState),
      isTva: Boolean(this.tvaMission),
      tvaInit,
    });
    this.scene.bringToTop(SCENES.HUD);

    if (this.tvaMission && this.tvaRespawnNotice) {
      const msg = this.tvaRespawnNotice;
      this.time.delayedCall(250, () => bus.emit('toast', { text: msg }));
    }

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();

    const pendingCipher = dialogueManager.consumePendingHudLine();
    if (pendingCipher) {
      this.showNpcCompanionLine(pendingCipher.text, pendingCipher.epoch);
    }

    const offCipher = bus.on('cipher:say', ({ text, epoch, target }) => {
      if (target === 'result') return;
      this.showNpcCompanionLine(text, epoch);
    });

    this.events.on('postupdate', this.onPostUpdate, this);

    this.events.once('shutdown', () => {
      offCipher();
      this.events.off('postupdate', this.onPostUpdate, this);
      this.hitstopRemaining = 0;
      this.guideState = undefined;
      this.tutorialBarrier = undefined;
      this.tutorialBarrierWall = undefined;
      this.tutorialBarrierCollider = undefined;
      this.tutorialEnemyCollider = undefined;
      this.tvaAmbientEmitter?.destroy();
      this.tvaAmbientEmitter = undefined;
      this.tvaZoneBgs = undefined;
      this.tvaZoneWash = undefined;
      this.tvaPortal = undefined;
      this.tvaMission = undefined;
      this.nearTvaSwitch = undefined;
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) {
      this.resumeWorldIfPaused();
      return;
    }

    if (this.hitstopRemaining > 0) {
      this.hitstopRemaining = Math.max(0, this.hitstopRemaining - delta);
      if (this.physics.world && !this.physics.world.isPaused) this.physics.world.pause();
      return;
    }
    this.resumeWorldIfPaused();

    this.player.update(time, delta);
    if (!this.player.isDashing) {
      this.carryRiders();
    }
    this.clampPlayerToLevel();
    this.updateMovementGuide(delta);
    this.updatePortals(time);
    this.updateTva(time, delta);

    if (this.player.y > this.level.heightPx + 120) this.killPlayer('pit');
  }

  private onPostUpdate = (): void => {
    if (!this.level || !this.player || this.finished || this.dying) return;
    this.clampPlayerToLevel();
  };

  private clampPlayerToLevel(): void {
    const margin = 14;
    const zone = this.dimensionState
      ? zoneBoundsFor(this.dimensionState.currentDimension, this.level.tileSize)
      : { minX: 0, width: this.level.widthPx };
    const minX = zone.minX + margin;
    const maxX = zone.minX + zone.width - margin;

    if (this.player.x < minX) {
      this.player.x = minX;
      this.player.body.updateFromGameObject();
      this.player.body.setVelocityX(Math.max(0, this.player.body.velocity.x));
    } else if (this.player.x > maxX) {
      this.player.x = maxX;
      this.player.body.updateFromGameObject();
      this.player.body.setVelocityX(Math.min(0, this.player.body.velocity.x));
    }
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    const slack = this.level.heightPx - GAME.HEIGHT;
    const boundsH = slack > 0 && slack <= 8 ? GAME.HEIGHT : Math.max(this.level.heightPx, GAME.HEIGHT);
    cam.setBounds(0, 0, this.level.widthPx, boundsH);
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.dimensionPlatforms);
    this.physics.add.collider(
      this.player,
      this.groups.corruptedBlocks,
      undefined,
      (_p, object) => this.handleCorruptedBlock(object as CorruptedBlock),
      this,
    );

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.corruptedBlocks);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.canvasPieces, (_p, object) => {
      this.handleCanvasPiece(object as CanvasPiece);
    });

    this.physics.add.overlap(this.player, this.groups.portals, (_p, object) => {
      const portal = object as GalleryPortal;
      if (this.dying || this.finished) return;
      if (this.dimensionState && !this.dimensionState.isEntityActive(portal.dimension)) return;
      portal.markNear(this.time.now);
      this.nearPortal = portal;
    });

    if (this.easel) {
      this.physics.add.overlap(this.player, this.easel, () => {
        this.tryRestoreMasterpiece();
      });
    }

    this.physics.add.overlap(this.player, this.groups.tvaCrystals, (_p, object) => {
      this.handleTimeCrystal(object as TimeCrystal);
    });

    this.physics.add.overlap(this.player, this.groups.tvaLasers, (_p, object) => {
      this.handleLaserHit(object as TemporalLaser);
    });

    this.physics.add.overlap(this.player, this.groups.tvaSwitches, (_p, object) => {
      const sw = object as TvaSwitch;
      if (this.dying || this.finished) return;
      sw.markNear(this.time.now);
      if (!sw.activated) this.nearTvaSwitch = sw;
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      if (this.player.dash.hasIFrames) return;
      this.killPlayer('hazard');
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      if (this.dying || this.finished) return;
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        if (this.dimensionState && !this.dimensionState.masterpieceRestored) {
          if (this.time.now - this.lastGoalLockedToastAt > 1800) {
            this.lastGoalLockedToastAt = this.time.now;
            bus.emit('toast', {
              text: `Restore the Masterpiece first! (${this.dimensionState.pieceCount}/${this.dimensionState.totalPieces} pieces)`,
            });
          }
          return;
        }
        if (this.tvaMission && this.tvaMission.portalState !== 'ACTIVE') {
          if (this.time.now - this.lastGoalLockedToastAt > 1800) {
            this.lastGoalLockedToastAt = this.time.now;
            bus.emit('toast', {
              text: `Timedoor Locked! Crystals ${this.tvaMission.crystalCount}/3 · Switches ${this.tvaMission.switchCount}/2`,
            });
          }
          return;
        }
        if (this.tvaMission) {
          soundSynth.playLevelComplete();
        }
        this.completeLevel();
      });
    }
  }

  /* --------------------------------------------------- living gallery 3 */

  registerDimensionObject(
    dimension: GalleryDimension,
    objects: Phaser.GameObjects.GameObject[],
  ): void {
    const list = this.dimensionObjects.get(dimension) ?? [];
    list.push(...objects);
    this.dimensionObjects.set(dimension, list);
  }

  private createGalleryBackgrounds(): void {
    const makeBg = (key: string, alpha: number) =>
      this.add
        .image(0, 0, key)
        .setOrigin(0)
        .setDisplaySize(GAME.WIDTH, GAME.HEIGHT)
        .setScrollFactor(0)
        .setDepth(DEPTH.background + 1)
        .setAlpha(alpha);

    this.dimensionBgs = {
      MAIN_HALL: makeBg(TEX.bgGalleryHall, 1),
      STARRY_NIGHT: makeBg(TEX.bgStarryNight, 0),
      GOLDEN_AUTUMN: makeBg(TEX.bgGoldenAutumn, 0),
    };

    // Subtle dark scrim so platforms, collectibles, and hero pop crisply over paintings.
    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x070a14, 0.2)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.background + 2);
  }

  private setupGalleryLevel(): void {
    if (!this.dimensionState) return;

    this.curatorNpc = this.groups.npcs
      .getChildren()
      .find((obj) => (obj as Npc).npcRole === 'gallery-curator') as Npc | undefined;

    if (this.level.goal) {
      this.level.goal.setAlpha(0.35).setTint(0x9fb4cc);
    }

    this.applyDimensionState('MAIN_HALL', false);
    this.refreshCuratorDialogue();
  }

  private applyDimensionState(next: GalleryDimension, animate: boolean): void {
    if (!this.dimensionState) return;
    this.dimensionState.setDimension(next);

    // Update active camera horizontal bounds to the current painting / hall zone
    const cam = this.cameras.main;
    const slack = this.level.heightPx - GAME.HEIGHT;
    const boundsH = slack > 0 && slack <= 8 ? GAME.HEIGHT : Math.max(this.level.heightPx, GAME.HEIGHT);
    const zone = zoneBoundsFor(next, this.level.tileSize);
    cam.setBounds(zone.minX, 0, zone.width, boundsH);

    // Toggle physics bodies and alpha across all dimension-tagged entities
    for (const [dim, objs] of this.dimensionObjects.entries()) {
      const active = this.dimensionState.isEntityActive(dim);
      for (const obj of objs) {
        if (!obj.scene) continue;
        const visual = obj as unknown as {
          setVisible?: (v: boolean) => void;
          setAlpha?: (a: number) => void;
          body?: Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody;
        };
        visual.setVisible?.(active);
        visual.setAlpha?.(active ? 1 : 0);
        if (visual.body) {
          visual.body.enable = active;
        }
      }
    }

    // Crossfade background paintings
    if (this.dimensionBgs) {
      (Object.keys(this.dimensionBgs) as GalleryDimension[]).forEach((dim) => {
        const bg = this.dimensionBgs![dim];
        const targetAlpha = dim === next ? 1 : 0;
        if (animate) {
          this.tweens.killTweensOf(bg);
          this.tweens.add({ targets: bg, alpha: targetAlpha, duration: 280, ease: 'Sine.easeInOut' });
        } else {
          bg.setAlpha(targetAlpha);
        }
      });
    }

    bus.emit('dimension:changed', { dimension: next, badge: this.dimensionState.badge });
  }

  private updatePortals(time: number): void {
    for (const child of this.groups.portals.getChildren()) {
      (child as GalleryPortal).refreshPrompt(time);
    }

    const portal = this.nearPortal;
    this.nearPortal = undefined;

    if (!portal || !this.dimensionState || time < this.portalCooldownUntil) return;
    if (input.consumeInteract()) {
      this.warpThroughPortal(portal, time);
    }
  }

  private warpThroughPortal(portal: GalleryPortal, time: number): void {
    this.portalCooldownUntil = time + 420;
    input.clearTransient();

    this.player.body.reset(portal.targetX, portal.targetY);
    this.cameras.main.flash(180, 210, 240, 255);
    this.cameras.main.shake(120, 0.005);
    soundSynth.playPortal();

    this.applyDimensionState(portal.targetDimension, true);
    this.refreshCuratorDialogue();

    if (
      portal.targetDimension === 'MAIN_HALL' &&
      this.dimensionState?.allCollected &&
      !this.dimensionState.masterpieceRestored
    ) {
      this.time.delayedCall(320, () => {
        if (!this.dying && !this.finished) this.tryRestoreMasterpiece();
      });
    }
  }

  private handleCanvasPiece(piece: CanvasPiece): void {
    if (this.dying || this.finished || !this.dimensionState) return;
    if (!this.dimensionState.isEntityActive(piece.dimension)) return;
    if (!piece.collect()) return;

    const result = this.dimensionState.collectPiece(piece.pieceId, piece.dimension);
    if (!result.collectedNow) return;

    gameState.addScore(100);
    soundSynth.playPieceCollect();
    this.burst(piece.x, piece.y, 0xffe57f, 12);
    this.easel?.updateProgress(result.count, result.total);

    bus.emit('canvas:changed', { count: result.count, total: result.total });
    bus.emit('toast', {
      text: result.allCollected
        ? '4/4 Canvas Pieces recovered! Return to the Main Gallery Hall!'
        : `Canvas Piece ${result.count} / ${result.total} recovered!`,
    });
    dialogueManager.onCollectibleMilestone({
      levelId: this.levelDef.id,
      levelName: this.levelDef.name,
      kind: 'canvas',
      count: result.count,
      total: result.total,
    });
    this.refreshCuratorDialogue();
  }

  private tryRestoreMasterpiece(): void {
    if (!this.dimensionState || !this.dimensionState.tryRestoreMasterpiece()) return;

    this.easel?.restore();
    if (this.level.goal) {
      this.level.goal.setAlpha(1).clearTint();
      this.burst(this.level.goal.x, this.level.goal.y - 40, 0x7ef2d0, 14);
    }
    if (this.easel) {
      this.burst(this.easel.x, this.easel.y - 44, 0xffd166, 18);
    }

    soundSynth.playMasterpieceRestore();
    this.cameras.main.flash(220, 255, 245, 200);
    bus.emit('masterpiece:restored', {});
    bus.emit('toast', { text: 'Masterpiece Restored! The Gallery Exit is now open!' });
    this.refreshCuratorDialogue();
  }

  private refreshCuratorDialogue(): void {
    const npc = this.curatorNpc;
    const state = this.dimensionState;
    if (!npc || !state) return;

    const { prompt, fallbackLines } = state.buildCuratorHints();
    npc.setLines(fallbackLines);

    // Only query optional AI enhancement while in MAIN_HALL, once per piece-state
    if (this.aiOffline || state.currentDimension !== 'MAIN_HALL') return;
    const { starry, autumn } = state.remainingByDimension();
    const key = `${starry}:${autumn}:${state.masterpieceRestored}`;
    if (key === this.lastAiHintKey) return;
    this.lastAiHintKey = key;

    // Non-blocking optional AI enhancement (falls back cleanly when offline)
    void askLines(prompt).then((lines) => {
      if (!lines) {
        this.aiOffline = true;
        return;
      }
      if (npc.active) {
        npc.setLines(lines);
      }
    });
  }

  private setupLevelBotDialogue(): void {
    const bots = (this.groups.npcs.getChildren() as Npc[]).filter(
      (npc) => npc.npcRole !== 'gallery-curator',
    );
    if (bots.length === 0) return;

    for (const bot of bots) {
      const cacheKey = `${this.levelDef.id}:${bot.npcName}`;
      const cached = botDialogueCache.get(cacheKey);
      if (cached) {
        bot.setLines(cached);
        continue;
      }
      if (this.aiOffline) continue;

      const persona = BOT_PERSONALITIES[bot.npcName] ?? 'helpful, concise guide bot';
      const fallbackContext = bot.getLines().join(' ');
      const hintContext = this.levelDef.hint ? ` Level hint: ${this.levelDef.hint}` : '';
      const prompt =
        `You are ${bot.npcName}, a ${persona} in the 2D platformer Decodify. ` +
        `The player just entered level "${this.levelDef.name}" (${this.levelDef.id}). ` +
        `Level details: ${fallbackContext}${hintContext} ` +
        'Write 2 short, natural, helpful welcome lines (max 14 words each) explaining the objective, key hazards, or what to do. ' +
        'No quotes, no numbering, no markdown.';

      void askLines(prompt, { temperature: 0.7 }).then((lines) => {
        if (!lines) {
          this.aiOffline = true;
          return;
        }
        const shortLines = lines
          .map((line) => line.replace(/^["'`]+|["'`]+$/g, '').trim())
          .filter(Boolean)
          .slice(0, 2);
        if (shortLines.length === 0) return;

        botDialogueCache.set(cacheKey, shortLines);
        if (bot.active) {
          bot.setLines(shortLines);
        }
      });
    }
  }

  private showNpcCompanionLine(text: string, epoch: number): void {
    if (!text || !this.groups?.npcs) return;
    const npcs = this.groups.npcs.getChildren() as Npc[];
    const bot =
      npcs.find((n) => n.active && n.npcName === 'Cipher') ??
      npcs.find((n) => n.active && n.npcRole !== 'gallery-curator');
    if (!bot) return;

    const screenX = bot.x - this.cameras.main.scrollX;
    if (screenX < -60 || screenX > GAME.WIDTH + 60) return;
    bot.showCompanionBubble(text, epoch);
  }

  /* ---------------------------------------- tva: the temporal facility 4 */

  private createTvaBackground(widthPx: number): void {
    // Parallax Layer 1: Distinct zone rooms & color grading per Zone (Z1..Z4)
    const makeZoneBg = (key: string, alpha: number, tint: number) =>
      this.add
        .image(0, 0, key)
        .setOrigin(0)
        .setDisplaySize(1040, GAME.HEIGHT)
        .setScrollFactor(0)
        .setDepth(DEPTH.background + 1)
        .setTint(tint)
        .setAlpha(alpha);

    this.tvaZoneBgs = {
      reception: makeZoneBg(TEX.tvaBgReception, 1, 0xffdfb8),
      security: makeZoneBg(TEX.tvaBgSecurity, 0, 0xb0bdd4),
      control: makeZoneBg(TEX.tvaBgControl, 0, 0xffe09c),
      escape: makeZoneBg(TEX.tvaBgSecurity, 0, 0xc792ff),
    };

    // Deep atmospheric depth scrim pushes backgrounds back so foreground obstacles pop crisply
    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x0b090e, 0.54)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.background + 2);

    this.tvaZoneWash = this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0xf28c28, 0.08)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.background + 3);

    // Parallax Layer 2: Upper facility gear assemblies scrolling slower than terrain
    const midSpan = widthPx * 0.32 + GAME.WIDTH;
    for (let x = 160; x < midSpan; x += 360) {
      this.add
        .image(x, 108, TEX.tvaGears)
        .setAlpha(0.28)
        .setScrollFactor(0.24)
        .setDepth(DEPTH.hills);
    }

    // Physical World Sector Dividers & Overhead Neon Signs at each Zone entry
    this.createTvaSectorGate(3, 'SECTOR 01 · TVA RECEPTION', '#ffb347', 0xf28c28, '');
    this.createTvaSectorGate(35, 'SECTOR 02 · TEMPORAL SECURITY', '#ff8a8a', 0xff3434, 'CHECKPOINT: ZONE 1');
    this.createTvaSectorGate(74, 'SECTOR 03 · TIME CONTROL ROOM', '#ffe57f', 0xffb347, 'CHECKPOINT: ZONE 2');
    this.createTvaSectorGate(111, 'SECTOR 04 · TEMPORAL ESCAPE', '#e9d5ff', 0xa855f7, 'CHECKPOINT: ZONE 3');

    // Parallax Layer 3: Subtle glowing amber ambient particles across viewport
    this.tvaAmbientEmitter = this.add.particles(GAME.WIDTH / 2, GAME.HEIGHT / 2, TEX.particle, {
      x: { min: -GAME.WIDTH / 2, max: GAME.WIDTH / 2 },
      y: { min: -GAME.HEIGHT / 2 + 64, max: GAME.HEIGHT / 2 - 32 },
      speedY: { min: -16, max: -5 },
      speedX: { min: -6, max: 6 },
      lifespan: 2600,
      frequency: 145,
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.48, end: 0 },
      tint: [TVA_COLORS.primaryOrange, TVA_COLORS.brightAmber],
    });
    this.tvaAmbientEmitter.setScrollFactor(0).setDepth(DEPTH.clouds + 1);
  }

  private createTvaSectorGate(
    col: number,
    label: string,
    textColor: string,
    beamColor: number,
    subLabel: string,
  ): void {
    const x = col * GAME.TILE_SIZE;
    if (col > 10) {
      this.add
        .rectangle(x, 260, 5, 420, beamColor, 0.28)
        .setDepth(DEPTH.tiles - 1);
      this.add
        .rectangle(x, 260, 18, 420, beamColor, 0.07)
        .setDepth(DEPTH.tiles - 2);
    }

    this.add
      .text(x + 12, 136, label, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: textColor,
        backgroundColor: '#0e0c12dd',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0, 0)
      .setDepth(DEPTH.npcs);

    if (subLabel) {
      this.add
        .text(x + 12, 162, subLabel, {
          fontFamily: GAME.MONO,
          fontSize: '10px',
          color: '#cbd5e1',
          backgroundColor: '#0e0c12aa',
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0, 0)
        .setDepth(DEPTH.npcs);
    }
  }

  private updateTvaBackdrop(zone: TvaZoneId, animate: boolean): void {
    if (!this.tvaZoneBgs) return;
    const keys = ['reception', 'security', 'control', 'escape'] as const;
    const targetKey = keys[zone - 1];
    keys.forEach((k) => {
      const bg = this.tvaZoneBgs![k];
      const nextAlpha = k === targetKey ? 1 : 0;
      if (animate) {
        this.tweens.killTweensOf(bg);
        this.tweens.add({ targets: bg, alpha: nextAlpha, duration: 300, ease: 'Sine.easeInOut' });
      } else {
        bg.setAlpha(nextAlpha);
      }
    });

    if (this.tvaZoneWash) {
      const washConfig: Record<TvaZoneId, [number, number]> = {
        1: [0xf28c28, 0.07],
        2: [0xff3434, 0.11],
        3: [0xffb347, 0.08],
        4: [0xa855f7, 0.16],
      };
      const [color, alpha] = washConfig[zone];
      this.tvaZoneWash.setFillStyle(color, alpha);
    }
  }

  private setupTvaLevel(): void {
    if (!this.tvaMission || !this.level.goal) return;
    // Skin Level 4's Goal with our 3-state TVA Timedoor Portal overlay
    this.level.goal.setVisible(false);
    this.tvaPortal = new TemporalPortal(
      this,
      this.level.goal.x,
      this.level.goal.y - GAME.TILE_SIZE / 2,
    );

    // Restore crystals & switches preserved across death checkpoint respawns
    if (gameState.tvaCrystals.length > 0 || gameState.tvaSwitches.length > 0) {
      this.tvaMission.restoreProgress(gameState.tvaCrystals, gameState.tvaSwitches);

      for (const child of [...this.groups.tvaCrystals.getChildren()]) {
        const crystal = child as TimeCrystal;
        if (this.tvaMission.hasCrystal(crystal.crystalId)) {
          crystal.destroy();
        }
      }
      for (const child of this.groups.tvaSwitches.getChildren()) {
        const sw = child as TvaSwitch;
        if (this.tvaMission.hasSwitch(sw.switchId)) {
          sw.activate();
          if (sw.switchId === '1') {
            for (const pChild of this.groups.platforms.getChildren()) {
              const plat = pChild as MovingPlatform;
              if (plat.requiresSwitch === '1') plat.unlockPower();
            }
          }
        }
      }
    }

    this.tvaCurrentZone = tvaZoneForCol(Math.floor(this.player.x / this.level.tileSize));
    this.updateTvaBackdrop(this.tvaCurrentZone, false);
    this.tvaPortal.updateVisuals(this.tvaMission.portalState, 0);
  }

  private updateTva(time: number, delta: number): void {
    const mission = this.tvaMission;
    if (!mission) return;

    this.tvaElapsedMs += delta;

    // 1. Subtle 1 Hz mechanical facility clock tick & gentle Layer 1 horizontal parallax pan
    const tickSec = Math.floor(this.tvaElapsedMs / 1000);
    if (tickSec !== this.tvaLastClockTickSec) {
      this.tvaLastClockTickSec = tickSec;
      soundSynth.playClockTick();
    }
    if (this.tvaZoneBgs) {
      const panX = Math.max(-80, Math.min(0, -this.cameras.main.scrollX * 0.02));
      this.tvaZoneBgs.reception.x = panX;
      this.tvaZoneBgs.security.x = panX;
      this.tvaZoneBgs.control.x = panX;
      this.tvaZoneBgs.escape.x = panX;
    }

    // 2. Sync Temporal Lasers with viewport-proximity audio cues
    const camCenterX = this.cameras.main.scrollX + GAME.WIDTH / 2;
    let warnPlayed = false;
    let firePlayed = false;
    for (const child of this.groups.tvaLasers.getChildren()) {
      const laser = child as TemporalLaser;
      const inEarshot = Math.abs(laser.x - camCenterX) < GAME.WIDTH * 0.72;
      const res = laser.sync(this.tvaElapsedMs, inEarshot);
      if (res.justEnteredWarning && !warnPlayed) {
        warnPlayed = true;
        soundSynth.playLaserWarning();
      }
      if (res.justFired && !firePlayed) {
        firePlayed = true;
        soundSynth.playLaserFire();
      }
    }

    // 4. Refresh switch prompts & handle [E] / W / Up activation
    for (const child of this.groups.tvaSwitches.getChildren()) {
      (child as TvaSwitch).refreshPrompt(time);
    }
    const sw = this.nearTvaSwitch;
    this.nearTvaSwitch = undefined;
    if (sw && !sw.activated && input.consumeInteract()) {
      this.activateTvaSwitch(sw);
    }

    // 5. Zone-entry banners & background crossfade
    const playerCol = Math.floor(this.player.x / this.level.tileSize);
    const zone = tvaZoneForCol(playerCol);
    if (zone !== this.tvaCurrentZone) {
      this.tvaCurrentZone = zone;
      this.updateTvaBackdrop(zone, true);
      bus.emit('tva:zone', { zone, title: tvaZoneTitle(zone) });
    }

    // 6. Advance Temporal Portal activation surge & render
    const { portalJustActivated } = mission.step(delta);
    if (portalJustActivated) {
      this.emitTvaChanged();
      soundSynth.playPortalActivate();
      this.cameras.main.flash(220, 255, 200, 120);
      if (this.tvaPortal) {
        this.burst(this.tvaPortal.x, this.tvaPortal.y - 44, TVA_COLORS.brightAmber, 22);
        this.burst(this.tvaPortal.x, this.tvaPortal.y - 44, TVA_COLORS.temporalPurple, 14);
      }
      bus.emit('toast', { text: 'Temporal Exit Portal ACTIVE! Reach the Timedoor!' });
    }
    this.tvaPortal?.updateVisuals(mission.portalState, this.tvaElapsedMs);
  }

  private emitTvaChanged(): void {
    const m = this.tvaMission;
    if (!m) return;
    bus.emit('tva:changed', {
      crystals: m.crystalCount,
      totalCrystals: m.totalCrystals,
      switches: m.switchCount,
      totalSwitches: m.totalSwitches,
      objective: m.objectiveText,
      portalState: m.portalState,
    });
  }

  private handleTimeCrystal(crystal: TimeCrystal): void {
    if (this.dying || this.finished || !this.tvaMission) return;
    if (!crystal.collect()) return;

    const res = this.tvaMission.collectCrystal(crystal.crystalId);
    if (!res.collectedNow) return;

    gameState.addScore(150);
    soundSynth.playCrystalPickup();
    this.burst(crystal.x, crystal.y, TVA_COLORS.temporalPurple, 14);
    this.emitTvaChanged();
    dialogueManager.onCollectibleMilestone({
      levelId: this.levelDef.id,
      levelName: this.levelDef.name,
      kind: 'crystal',
      count: res.count,
      total: res.total,
    });

    if (this.tvaMission.objectivesComplete) {
      bus.emit('toast', { text: 'All objectives complete! Temporal Portal charging!' });
    } else if (res.allCollected) {
      bus.emit('toast', { text: '3/3 Time Crystals secured! Activate both Control Switches!' });
    } else {
      bus.emit('toast', { text: `Time Crystal ${res.count}/${res.total} collected! (+150)` });
    }
  }

  private activateTvaSwitch(sw: TvaSwitch): void {
    if (!this.tvaMission || !sw.activate()) return;

    const res = this.tvaMission.activateSwitch(sw.switchId);
    if (!res.activatedNow) return;

    gameState.addScore(100);
    soundSynth.playSwitchToggle();
    this.burst(sw.x, sw.y - 24, TVA_COLORS.brightAmber, 14);
    this.cameras.main.shake(80, 0.003);

    if (sw.switchId === '1') {
      for (const child of this.groups.platforms.getChildren()) {
        const plat = child as MovingPlatform;
        if (plat.requiresSwitch === '1' && !plat.isPowered) {
          plat.unlockPower();
          this.burst(plat.x, plat.y, TVA_COLORS.primaryOrange, 10);
        }
      }
      bus.emit('toast', { text: 'Switch 1 Activated! Temporal Platforms Online!' });
    } else {
      bus.emit('toast', { text: 'Switch 2 Activated! Temporal Exit Mechanism Primed!' });
    }

    if (this.tvaMission.objectivesComplete) {
      if (this.tvaPortal) {
        this.burst(this.tvaPortal.x, this.tvaPortal.y - 44, TVA_COLORS.brightAmber, 16);
      }
    }
    this.emitTvaChanged();
  }

  private handleLaserHit(laser: TemporalLaser): void {
    if (this.dying || this.finished) return;
    if (laser.currentPhase !== 'ACTIVE' || this.player.dash.hasIFrames) return;
    this.damagePlayer(laser.x, TVA_COLORS.hazardRed, 'laser');
  }

  private damagePlayer(fromX: number, burstTint = 0xff6b6b, cause: DeathCause = 'enemy'): void {
    if (this.dying || this.finished) return;
    if (!this.player.hurt(fromX, this.time.now)) return;
    this.burst(this.player.x, this.player.y, burstTint, 6);
    this.cameras.main.shake(90, 0.004);
    const alive = gameState.loseLife();
    dialogueManager.onPlayerDeath({
      levelId: this.levelDef.id,
      levelName: this.levelDef.name,
      cause,
      livesRemaining: gameState.lives,
      willRestart: false,
    });
    if (!alive) {
      this.dying = true;
      this.gameOver();
    }
  }

  private setupMovementGuide(): void {
    if (this.levelDef.id !== '1-1' || gameState.tutorialCompleted) return;

    this.guideState = new MovementGuideState(this.player.x);
    this.guideLastSnapshot = '1:prompt:false';

    // Soft translucent gate right past the spawn area (before the first enemy at col 12).
    const barrierX = 9.5 * GAME.TILE_SIZE;
    const barrierH = 160;
    const floorTopY = 15 * GAME.TILE_SIZE;

    const barrier = this.add
      .rectangle(barrierX, floorTopY - barrierH / 2, 16, barrierH, 0x00f5d4, 0.22)
      .setStrokeStyle(2, 0x00f5d4, 0.75)
      .setDepth(DEPTH.effects - 1);

    // Full-height static physics wall (y = 0..floorTopY) blocks both player jumps and enemies.
    const barrierWall = this.add.rectangle(barrierX, floorTopY / 2, 16, floorTopY, 0x000000, 0);
    this.physics.add.existing(barrierWall, true);

    this.tutorialBarrier = barrier;
    this.tutorialBarrierWall = barrierWall;
    this.tutorialBarrierCollider = this.physics.add.collider(this.player, barrierWall);
    this.tutorialEnemyCollider = this.physics.add.collider(this.groups.enemies, barrierWall);

    this.tweens.add({
      targets: barrier,
      alpha: 0.36,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private updateMovementGuide(delta: number): void {
    if (!this.guideState || this.guideState.isDone) return;

    const res = this.guideState.update({
      x: this.player.x,
      vy: this.player.body.velocity.y,
      onGround: this.player.body.blocked.down,
      leftHeld: input.left,
      rightHeld: input.right,
      jumpHeld: input.jumpHeld,
      deltaMs: delta,
    });

    if (res.stepCompleted) {
      soundSynth.playStepChime(res.stepCompleted);
    }

    if (res.justFinished) {
      gameState.tutorialCompleted = true;
      soundSynth.playTutorialComplete();
      bus.emit('tutorial:complete', {});
      this.openTutorialBarrier();
      return;
    }

    if (this.guideState.phase !== 'done') {
      const snapshot = `${this.guideState.step}:${this.guideState.phase}:${res.keyActive}`;
      if (snapshot !== this.guideLastSnapshot) {
        this.guideLastSnapshot = snapshot;
        bus.emit('tutorial:step', {
          step: this.guideState.step,
          phase: this.guideState.phase,
          keyActive: res.keyActive,
        });
      }
    }
  }

  private openTutorialBarrier(): void {
    this.tutorialBarrierCollider?.destroy();
    this.tutorialBarrierCollider = undefined;
    this.tutorialEnemyCollider?.destroy();
    this.tutorialEnemyCollider = undefined;

    const wall = this.tutorialBarrierWall;
    this.tutorialBarrierWall = undefined;
    if (wall) {
      const body = wall.body as Phaser.Physics.Arcade.StaticBody | undefined;
      if (body) body.enable = false;
      wall.destroy();
    }

    const barrier = this.tutorialBarrier;
    this.tutorialBarrier = undefined;
    if (!barrier) return;

    this.burst(barrier.x, barrier.y + 32, 0x00f5d4, 12);
    this.tweens.killTweensOf(barrier);
    this.tweens.add({
      targets: barrier,
      alpha: 0,
      scaleX: 0.1,
      duration: 240,
      ease: 'Quad.easeOut',
      onComplete: () => barrier.destroy(),
    });
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished && !this.dying) {
        if (this.levelDef.id === 'level-4') gameState.clearTvaProgress();
        dialogueManager.clearPendingHud();
        this.scene.restart({ levelId: this.levelDef.id });
      }
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (this.dying || this.finished) return;
    if (!coin.collect()) return;
    gameState.addCoin();
    this.burst(coin.x, coin.y, 0xffd166, 6);
    dialogueManager.onCollectibleMilestone({
      levelId: this.levelDef.id,
      levelName: this.levelDef.name,
      kind: 'coins',
      count: gameState.levelCoins,
      total: this.levelTotalCoins,
    });
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive || this.dying || this.finished) return;

    const player = this.player;
    const stomping = player.body.velocity.y >= 0 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      gameState.addScore(enemy.points);
      this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
      this.cameras.main.shake(70, 0.0035);
      return;
    }

    this.damagePlayer(enemy.x, 0xff6b6b, 'enemy');
  }

  private handleCorruptedBlock(block: CorruptedBlock): boolean {
    if (this.dying || this.finished) return !block.shattered;
    const { shatteredNow, blockPlayer } = resolveCorruptedBlockHit(block, this.player.isDashing);
    if (!shatteredNow) return blockPlayer;

    this.player.shatterBounce();
    soundSynth.playShatter();
    this.burst(block.x, block.y, 0x00f5d4, 10);
    this.burst(block.x, block.y, 0xff2a85, 8);
    this.cameras.main.shake(90, 0.0045);
    this.hitstopRemaining = 40;
    return false;
  }

  private handleSpring(spring: Spring): void {
    if (this.dying || this.finished) return;
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  private resumeWorldIfPaused(): void {
    this.hitstopRemaining = 0;
    if (this.physics?.world?.isPaused) {
      this.physics.world.resume();
    }
  }

  private killPlayer(cause: DeathCause = 'hazard'): void {
    if (this.dying || this.finished) return;
    this.dying = true;
    this.resumeWorldIfPaused();

    this.player.kill();
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);
    dialogueManager.onPlayerDeath({
      levelId: this.levelDef.id,
      levelName: this.levelDef.name,
      cause,
      livesRemaining: gameState.lives,
      willRestart: alive,
    });

    if (this.tvaMission) {
      if (alive) {
        const deathZone = tvaZoneForCol(Math.floor(this.player.x / this.level.tileSize));
        const respawnPt = tvaRespawnPointForDeathZone(deathZone);
        gameState.saveTvaCheckpoint(
          this.tvaMission.crystalIds,
          this.tvaMission.switchIds,
          respawnPt,
        );
      } else {
        gameState.clearTvaProgress();
      }
    }

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished || this.gameOverScheduled) return;
    this.gameOverScheduled = true;
    gameState.clearTvaProgress();
    this.resumeWorldIfPaused();
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;
    gameState.clearTvaProgress();
    this.resumeWorldIfPaused();

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });
    dialogueManager.onLevelComplete({
      levelId: this.levelDef.id,
      levelName: this.levelDef.name,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (!this.canPause) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
