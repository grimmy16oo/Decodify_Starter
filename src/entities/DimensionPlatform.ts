import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GalleryDimension } from '@/systems/DimensionState';
import type { GameScene } from '@/scenes/GameScene';

export interface DimensionPlatformOptions {
  dimension: GalleryDimension;
  texture?: string;
}

/**
 * Dimension-locked painting platform (Starry Night brushstroke or Golden Autumn leaf).
 *
 * Behaves as a solid top ledge (one-way from below) and automatically toggles
 * physics and visibility when switching dimensions.
 */
export class DimensionPlatform extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  readonly dimension: GalleryDimension;

  constructor(scene: GameScene, x: number, y: number, options: DimensionPlatformOptions) {
    const tex =
      options.texture ??
      (options.dimension === 'STARRY_NIGHT' ? TEX.galleryBrushPlatform : TEX.galleryLeafPlatform);
    super(scene, x, y, tex);

    this.dimension = options.dimension;
    this.setDepth(DEPTH.platforms);

    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.dimensionPlatforms.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);

    if (options.dimension === 'STARRY_NIGHT') {
      this.body.setSize(86, 16);
      this.body.setOffset(5, 10);
    } else {
      this.body.setSize(88, 14);
      this.body.setOffset(4, 7);
    }

    // One-way collision so vertical climbing inside painting zones feels fluid.
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;

    scene.registerDimensionObject(this.dimension, [this]);
  }
}
