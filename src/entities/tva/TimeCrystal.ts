import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface TimeCrystalOptions {
  crystalId?: string;
}

/**
 * Collectible Temporal Purple crystal in Level 4 rendered from the uploaded
 * animated sparkle spritesheet, with glow aura and single-pickup guard.
 */
export class TimeCrystal extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly crystalId: string;
  collected = false;
  private readonly glow: Phaser.GameObjects.Arc;
  private readonly floatTween: Phaser.Tweens.Tween;

  constructor(scene: GameScene, x: number, y: number, options: TimeCrystalOptions = {}) {
    super(scene, x, y, TEX.tvaCrystalSheet, 0);
    this.crystalId = options.crystalId ?? `${Math.round(x)},${Math.round(y)}`;

    this.glow = scene.add
      .circle(x, y, 22, 0xa855f7, 0.22)
      .setStrokeStyle(1.5, 0xe9d5ff, 0.45)
      .setDepth(DEPTH.items - 1);

    this.setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.tvaCrystals.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.moves = false;
    this.body.setSize(26, 32);
    this.body.setOffset(5, 4);
    this.play('tva-crystal-spin');

    this.floatTween = scene.tweens.add({
      targets: [this, this.glow],
      y: y - 5,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.once('destroy', () => {
      this.floatTween.stop();
      this.glow.destroy();
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    this.floatTween.stop();
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.killTweensOf(this.glow);

    this.scene.tweens.add({
      targets: [this, this.glow],
      y: this.y - 22,
      scale: 1.7,
      alpha: 0,
      duration: 240,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
