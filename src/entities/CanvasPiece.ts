import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GalleryDimension } from '@/systems/DimensionState';
import type { GameScene } from '@/scenes/GameScene';

export interface CanvasPieceOptions {
  pieceId: string;
  dimension: GalleryDimension;
}

/**
 * Missing Canvas Piece collectible inside Level 3's painting dimensions.
 */
export class CanvasPiece extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  readonly pieceId: string;
  readonly dimension: GalleryDimension;
  collected = false;

  constructor(scene: GameScene, x: number, y: number, options: CanvasPieceOptions) {
    super(scene, x, y, TEX.galleryCanvasPiece);
    this.pieceId = options.pieceId;
    this.dimension = options.dimension;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.items);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(22, 22);
    this.body.setOffset(4, 4);

    scene.groups.canvasPieces.add(this);
    scene.registerDimensionObject(this.dimension, [this]);

    scene.tweens.add({
      targets: this,
      y: y - 5,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 22,
      alpha: 0,
      scale: 1.8,
      duration: 260,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
