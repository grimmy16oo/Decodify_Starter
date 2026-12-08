import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GalleryDimension } from '@/systems/DimensionState';
import type { GameScene } from '@/scenes/GameScene';

export interface DimensionHazardOptions {
  dimension: GalleryDimension;
  kind: 'ink_puddle' | 'palette_knife';
}

/**
 * Dimension-specific painting hazard (`ink_puddle` in Starry Night,
 * `palette_knife` in Golden Autumn).
 */
export class DimensionHazard extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly dimension: GalleryDimension;

  constructor(scene: GameScene, x: number, y: number, options: DimensionHazardOptions) {
    const tex =
      options.kind === 'ink_puddle' ? TEX.galleryInkPuddle : TEX.galleryPaletteKnife;
    super(scene, x, y + GAME.TILE_SIZE / 2, tex);

    this.dimension = options.dimension;
    this.setOrigin(0.5, 1);
    this.setDepth(DEPTH.hazards);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    if (options.kind === 'ink_puddle') {
      this.body.setSize(24, 9);
      this.body.setOffset(4, 7);
    } else {
      this.body.setSize(14, 20);
      this.body.setOffset(9, 6);
    }

    scene.groups.hazards.add(this);
    scene.registerDimensionObject(this.dimension, [this]);
  }
}
