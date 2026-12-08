import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface TvaSwitchOptions {
  switchId: string;
  promptAction?: string;
}

/**
 * Interactive single-use TVA control switch pedestal. Shows an on-screen [E]
 * prompt when the player overlaps it and activates on E / W / Up.
 */
export class TvaSwitch extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly switchId: string;
  activated = false;
  private nearUntil = -1;
  private readonly label: Phaser.GameObjects.Text;
  private readonly promptText: Phaser.GameObjects.Text;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    options: TvaSwitchOptions,
  ) {
    super(scene, x, y + GAME.TILE_SIZE / 2, TEX.tvaSwitchOff);
    this.switchId = options.switchId;

    this.setOrigin(0.5, 1);
    this.setDepth(DEPTH.items);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.body.setSize(38, 42, false);
    this.body.setOffset(-3, -2);
    scene.groups.tvaSwitches.add(this);

    this.label = scene.add
      .text(this.x, this.y - 44, `SW ${this.switchId}`, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffb347',
      })
      .setOrigin(0.5, 1)
      .setStroke('#171719', 3)
      .setDepth(DEPTH.npcs);

    const action = options.promptAction ?? 'Activate Switch';
    this.promptText = scene.add
      .text(this.x, this.y - 62, `[E] ${action}`, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffe9a8',
        backgroundColor: '#171719e0',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.npcs + 2)
      .setVisible(false);

    this.once('destroy', () => {
      this.label.destroy();
      this.promptText.destroy();
    });
  }

  markNear(now: number): void {
    if (!this.activated) {
      this.nearUntil = now + 120;
    }
  }

  refreshPrompt(now: number): void {
    this.promptText.setVisible(!this.activated && now <= this.nearUntil);
  }

  activate(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setTexture(TEX.tvaSwitchOn);
    this.promptText.setVisible(false);
    this.label.setText(`SW ${this.switchId} ON`).setColor('#b7f0c8');
    return true;
  }
}
