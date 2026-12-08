import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The Unfinished Masterpiece Easel in Level 3's Main Gallery Hall.
 *
 * Transforms into the Completed Masterpiece once all 4/4 missing canvas
 * pieces have been recovered.
 */
export class MasterpieceEasel extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  restored = false;
  private readonly label: Phaser.GameObjects.Text;
  private readonly aura: Phaser.GameObjects.Rectangle;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y + GAME.TILE_SIZE / 2, TEX.galleryEaselUnfinished);
    this.setOrigin(0.5, 1);
    this.setDepth(DEPTH.items);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.body.setSize(52, 80);
    this.body.setOffset(6, 16);

    this.aura = scene.add
      .rectangle(this.x, this.y - 48, 68, 92, 0xffd166, 0.08)
      .setStrokeStyle(2, 0x9fb4cc, 0.4)
      .setDepth(DEPTH.items - 1);

    this.label = scene.add
      .text(this.x, this.y - 104, 'Unfinished Masterpiece (0/4)', {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        color: '#ffe9a8',
      })
      .setOrigin(0.5, 1)
      .setStroke('#0d1117', 3)
      .setDepth(DEPTH.npcs);

    scene.easel = this;
    scene.registerDimensionObject('MAIN_HALL', [this, this.aura, this.label]);

    this.once('destroy', () => {
      this.aura.destroy();
      this.label.destroy();
    });
  }

  updateProgress(count: number, total: number): void {
    if (this.restored || !this.label.scene) return;
    this.label.setText(`Unfinished Masterpiece (${count}/${total})`);
  }

  restore(): void {
    if (this.restored) return;
    this.restored = true;
    this.setTexture(TEX.galleryEaselComplete);
    this.aura.setFillStyle(0xffd166, 0.25);
    this.aura.setStrokeStyle(2, 0x5ef29c, 0.9);
    this.label.setText('Masterpiece Restored!').setColor('#b7f0c8');

    this.scene.tweens.add({
      targets: this,
      scaleX: 1.15,
      scaleY: 1.15,
      duration: 220,
      yoyo: true,
      ease: 'Back.easeOut',
    });
  }
}
