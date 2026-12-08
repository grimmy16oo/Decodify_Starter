import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A dash-breakable corrupted barrier.
 *
 * Acts as a solid wall when walked or jumped into normally, and shatters
 * when struck while the player is actively Glitch Dashing.
 */
export class CorruptedBlock extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  shattered = false;

  private readonly baseX: number;
  private readonly border: Phaser.GameObjects.Rectangle;
  private readonly scanline: Phaser.GameObjects.Rectangle;
  private glitchPhase = Math.random() * 1000;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.corruptedBlock);
    this.baseX = x;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.setDepth(DEPTH.tiles + 2);
    this.body.setSize(32, 32);
    scene.groups.corruptedBlocks.add(this);

    // Pulsing outer border + flickering scanline so players recognize it as dash-breakable.
    this.border = scene.add
      .rectangle(x, y, 32, 32, 0x000000, 0)
      .setStrokeStyle(2, 0x00f5d4, 0.85)
      .setDepth(DEPTH.tiles + 3);

    this.scanline = scene.add
      .rectangle(x, y - 6, 28, 3, 0xff2a85, 0.75)
      .setDepth(DEPTH.tiles + 3);

    this.once('destroy', () => {
      if (this.border?.scene) this.border.destroy();
      if (this.scanline?.scene) this.scanline.destroy();
    });
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.shattered || !this.border?.scene || !this.scanline?.scene) return;

    this.glitchPhase += delta;

    // Subtle scanline sweep + occasional 1-2px horizontal glitch jitter
    const sweep = ((time * 0.04 + this.glitchPhase * 0.02) % 24) - 12;
    this.scanline.y = this.y + sweep;

    const pulse = 0.55 + 0.4 * Math.sin(time * 0.009 + this.glitchPhase * 0.01);
    const useMagenta = Math.floor((time + this.glitchPhase) / 140) % 5 === 0;
    this.border.setStrokeStyle(2, useMagenta ? 0xff2a85 : 0x00f5d4, pulse);

    const jitter = Math.floor((time + this.glitchPhase) / 90) % 11 === 0 ? (useMagenta ? -1.5 : 1.5) : 0;
    this.x = this.baseX + jitter;
    this.scanline.x = this.baseX - jitter;
  }

  /** Shatter this block if not already shattered. Returns true on first shatter. */
  shatter(): boolean {
    if (this.shattered) return false;
    this.shattered = true;
    this.body.enable = false;
    this.destroy();
    return true;
  }
}
