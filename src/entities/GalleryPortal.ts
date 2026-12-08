import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GalleryDimension } from '@/systems/DimensionState';
import type { GameScene } from '@/scenes/GameScene';

export interface GalleryPortalOptions {
  dimension: GalleryDimension;
  targetDimension: GalleryDimension;
  targetX: number;
  targetY: number;
  label: string;
  texture?: string;
}

/**
 * Interactive framed painting portal in Level 3.
 *
 * Shows a floating prompt when the player is near and warps them into the
 * target dimension when E, W, or Up is pressed.
 */
export class GalleryPortal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly dimension: GalleryDimension;
  readonly targetDimension: GalleryDimension;
  readonly targetX: number;
  readonly targetY: number;

  private readonly titleText: Phaser.GameObjects.Text;
  private readonly promptText: Phaser.GameObjects.Text;
  private readonly glow: Phaser.GameObjects.Rectangle;
  private lastTouchedAt = -1;

  constructor(scene: GameScene, x: number, y: number, options: GalleryPortalOptions) {
    const tex =
      options.texture ??
      (options.targetDimension === 'STARRY_NIGHT'
        ? TEX.galleryPortalStarry
        : options.targetDimension === 'GOLDEN_AUTUMN'
          ? TEX.galleryPortalAutumn
          : TEX.galleryPortalReturn);

    super(scene, x, y + GAME.TILE_SIZE / 2, tex);
    this.dimension = options.dimension;
    this.targetDimension = options.targetDimension;
    this.targetX = options.targetX;
    this.targetY = options.targetY;

    this.setOrigin(0.5, 1);
    this.setDepth(DEPTH.items - 1);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.body.setSize(48, 70);
    this.body.setOffset(8, 10);

    const glowColor =
      options.targetDimension === 'STARRY_NIGHT'
        ? 0x38bdf8
        : options.targetDimension === 'GOLDEN_AUTUMN'
          ? 0xf59e0b
          : 0x7ef2d0;

    this.glow = scene.add
      .rectangle(this.x, this.y - 40, 68, 84, glowColor, 0.14)
      .setStrokeStyle(2, glowColor, 0.55)
      .setDepth(DEPTH.items - 2);

    this.titleText = scene.add
      .text(this.x, this.y - 92, options.label, {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffe9a8',
      })
      .setOrigin(0.5, 1)
      .setStroke('#0d1117', 3)
      .setDepth(DEPTH.npcs);

    const promptCopy =
      options.targetDimension === 'MAIN_HALL'
        ? 'Press E / Up to Return to Hall'
        : 'Press E / Up to Enter Painting';

    this.promptText = scene.add
      .text(this.x, this.y - 110, promptCopy, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#ffffff',
        backgroundColor: '#0b1220dd',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.npcs + 2)
      .setVisible(false);

    scene.tweens.add({
      targets: this.glow,
      alpha: 0.28,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    scene.groups.portals.add(this);
    scene.registerDimensionObject(this.dimension, [this, this.glow, this.titleText]);

    this.once('destroy', () => {
      this.glow.destroy();
      this.titleText.destroy();
      this.promptText.destroy();
    });
  }

  markNear(now: number): void {
    this.lastTouchedAt = now;
    if (!this.promptText.visible) {
      this.promptText.setVisible(true);
    }
  }

  refreshPrompt(now: number): void {
    if (this.promptText.visible && now - this.lastTouchedAt > 120) {
      this.promptText.setVisible(false);
    }
  }
}

/** Purely decorative glowing gallery portal frame placed at Level 2's exit. */
export class GalleryPortalFrame extends Phaser.GameObjects.Image {
  private readonly glow: Phaser.GameObjects.Rectangle;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y + GAME.TILE_SIZE / 2, TEX.galleryPortalStarry);
    this.setOrigin(0.5, 1);
    this.setDepth(DEPTH.items - 2);
    this.setScale(1.15);
    scene.add.existing(this);

    this.glow = scene.add
      .rectangle(this.x, this.y - 46, 76, 94, 0x38bdf8, 0.18)
      .setStrokeStyle(2, 0xffd166, 0.75)
      .setDepth(DEPTH.items - 3);

    scene.tweens.add({
      targets: this.glow,
      alpha: 0.34,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.once('destroy', () => {
      if (this.glow?.scene) this.glow.destroy();
    });
  }
}
