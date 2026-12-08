import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { GameScene } from '@/scenes/GameScene';

export interface DecorationOptions {
  texture: string;
  flipX?: boolean;
  alpha?: number;
}

/**
 * Purely visual background prop (signpost, shrub, wildflowers).
 *
 * Anchored at the bottom of its tile so placing it on the row above the floor
 * seats it flush on the ground with zero collision impact.
 */
export class Decoration extends Phaser.GameObjects.Image {
  constructor(scene: GameScene, x: number, y: number, options: DecorationOptions) {
    super(scene, x, y + GAME.TILE_SIZE / 2, options.texture);
    this.setOrigin(0.5, 1);
    this.setDepth(DEPTH.oneway + 1);
    if (options.flipX) this.setFlipX(true);
    if (options.alpha !== undefined) this.setAlpha(options.alpha);
    scene.add.existing(this);
  }
}
