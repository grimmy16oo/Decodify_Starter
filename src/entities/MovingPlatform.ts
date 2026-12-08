import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface MovingPlatformOptions {
  /** Horizontal travel in tiles. */
  dx?: number;
  /** Vertical travel in tiles. */
  dy?: number;
  /** Average travel speed, px/s. */
  speed?: number;
  /** Optional custom texture key (e.g. Chrono Vault hover plate). */
  texture?: string;
  /** Optional switch ID required to power this platform. */
  requiresSwitch?: string;
}

/**
 * A platform that glides back and forth with a tween.
 *
 * The body is kinematic: gravity off, immovable on. `GameScene.carryRiders()`
 * moves the player by the platform's per-frame motion while they stand on it —
 * that is the whole trick, and it is the one thing to test if you change this
 * class.
 */
export class MovingPlatform extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  private moveTween?: Phaser.Tweens.Tween;
  readonly requiresSwitch?: string;
  private powerBadge?: Phaser.GameObjects.Text;
  private powered = true;

  constructor(scene: GameScene, x: number, y: number, options: MovingPlatformOptions = {}) {
    const tex =
      options.texture ?? (scene.levelDef?.id === 'level-4' ? TEX.tvaPlatform : TEX.platform);
    super(scene, x, y, tex);
    this.requiresSwitch = options.requiresSwitch;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.platforms);

    // Join the physics group *before* configuring the body. A Physics Group
    // applies its own defaults (immovable: false) when a body is added, so
    // configuring first would silently undo setImmovable and make the platform
    // pass-through.
    scene.groups.platforms.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(96, 18);
    this.body.setOffset(0, tex === TEX.tvaPlatform ? 2 : 3);

    const dx = (options.dx ?? 0) * GAME.TILE_SIZE;
    const dy = (options.dy ?? 0) * GAME.TILE_SIZE;
    const distance = Math.hypot(dx, dy);
    if (distance < 1) return;

    const speed = Math.max(10, options.speed ?? 80);
    const duration = (distance / speed) * 1000;

    this.moveTween = scene.tweens.add({
      targets: this,
      x: x + dx,
      y: y + dy,
      duration,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    if (this.requiresSwitch) {
      this.powered = false;
      this.moveTween.pause();
      this.setAlpha(0.5);
      this.setTint(0x7c5a44);
      this.powerBadge = scene.add
        .text(this.x, this.y - 18, `LOCKED [SW ${this.requiresSwitch}]`, {
          fontFamily: GAME.MONO,
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#ffb347',
          backgroundColor: '#171719cc',
          padding: { x: 4, y: 2 },
        })
        .setOrigin(0.5, 1)
        .setDepth(DEPTH.npcs);

      this.once('destroy', () => {
        this.powerBadge?.destroy();
        this.powerBadge = undefined;
      });
    }
  }

  get isPowered(): boolean {
    return this.powered;
  }

  unlockPower(): void {
    if (this.powered) return;
    this.powered = true;
    this.clearTint();
    this.setAlpha(1);
    this.moveTween?.resume();
    this.powerBadge?.destroy();
    this.powerBadge = undefined;
  }

  setTimeScale(scale: number): void {
    if (this.moveTween) {
      this.moveTween.timeScale = scale;
    }
  }
}
