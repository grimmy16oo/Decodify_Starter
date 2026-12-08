import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import {
  evaluateLaserState,
  type LaserConfig,
  type LaserPhase,
} from '@/systems/TvaSystems';
import type { GameScene } from '@/scenes/GameScene';

export interface TemporalLaserOptions extends LaserConfig {
  orientation?: 'H' | 'V';
  lengthTiles?: number;
}

/**
 * Timed TVA security laser cycling cleanly through INACTIVE -> WARNING -> ACTIVE,
 * skinned with horizontal/vertical emitter states sliced from tva_enemies_sheet.png.
 */
export class TemporalLaser extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private readonly orientation: 'H' | 'V';
  private readonly config: LaserConfig;
  private readonly beamSprite: Phaser.GameObjects.TileSprite;
  private readonly warningLine: Phaser.GameObjects.Line;
  private readonly emitterA: Phaser.GameObjects.Image;
  private readonly emitterB: Phaser.GameObjects.Image;
  private phase: LaserPhase = 'INACTIVE';

  constructor(
    scene: GameScene,
    tileX: number,
    tileY: number,
    options: TemporalLaserOptions = {},
  ) {
    const orientation = options.orientation === 'V' ? 'V' : 'H';
    const tileSize = scene.level?.tileSize ?? GAME.TILE_SIZE;
    const lengthTiles = Math.max(1, options.lengthTiles ?? 4);
    const lengthPx = lengthTiles * tileSize;

    const centerX = orientation === 'H' ? tileX + ((lengthTiles - 1) * tileSize) / 2 : tileX;
    const centerY = orientation === 'V' ? tileY + ((lengthTiles - 1) * tileSize) / 2 : tileY;
    const hitW = orientation === 'H' ? lengthPx - 10 : 10;
    const hitH = orientation === 'H' ? 10 : lengthPx - 10;

    super(scene, centerX, centerY, hitW, hitH, 0x000000, 0);
    this.orientation = orientation;
    this.config = {
      inactiveMs: options.inactiveMs,
      warningMs: options.warningMs,
      activeMs: options.activeMs,
      offsetMs: options.offsetMs,
    };

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.tvaLasers.add(this);
    this.body.enable = false;

    const capOffset = lengthPx / 2 - 4;
    const capAx = orientation === 'H' ? centerX - capOffset : centerX;
    const capAy = orientation === 'H' ? centerY : centerY - capOffset;
    const capBx = orientation === 'H' ? centerX + capOffset : centerX;
    const capBy = orientation === 'H' ? centerY : centerY + capOffset;

    this.warningLine = scene.add
      .line(0, 0, capAx, capAy, capBx, capBy, 0xffb347, 0.7)
      .setOrigin(0)
      .setLineWidth(2)
      .setDepth(DEPTH.hazards)
      .setVisible(false);

    this.beamSprite = scene.add
      .tileSprite(centerX, centerY, lengthPx - 10, 14, TEX.tvaLaserBeam)
      .setDepth(DEPTH.hazards + 1)
      .setVisible(false);

    if (orientation === 'V') {
      this.beamSprite.setAngle(90);
    }

    const offTex = orientation === 'H' ? TEX.tvaLaserHOff : TEX.tvaLaserVOff;
    this.emitterA = scene.add.image(capAx, capAy, offTex).setDepth(DEPTH.hazards + 2);
    this.emitterB = scene.add.image(capBx, capBy, offTex).setDepth(DEPTH.hazards + 2);
    if (orientation === 'H') {
      this.emitterB.setFlipX(true);
    } else {
      this.emitterB.setFlipY(true);
    }

    this.sync(0, false);

    this.once('destroy', () => {
      this.warningLine.destroy();
      this.beamSprite.destroy();
      this.emitterA.destroy();
      this.emitterB.destroy();
    });
  }

  get currentPhase(): LaserPhase {
    return this.phase;
  }

  sync(
    elapsedMs: number,
    allowAudio = true,
  ): { justEnteredWarning: boolean; justFired: boolean } {
    const evalRes = evaluateLaserState(elapsedMs, this.phase, this.config);
    const changed = evalRes.state !== this.phase;
    this.phase = evalRes.state;

    if (changed) {
      const texKey =
        this.orientation === 'H'
          ? this.phase === 'INACTIVE'
            ? TEX.tvaLaserHOff
            : this.phase === 'WARNING'
              ? TEX.tvaLaserHWarn
              : TEX.tvaLaserHOn
          : this.phase === 'INACTIVE'
            ? TEX.tvaLaserVOff
            : this.phase === 'WARNING'
              ? TEX.tvaLaserVWarn
              : TEX.tvaLaserVOn;
      this.emitterA.setTexture(texKey);
      this.emitterB.setTexture(texKey);
    }

    if (this.phase === 'INACTIVE') {
      this.body.enable = false;
      this.beamSprite.setVisible(false);
      this.warningLine.setVisible(false);
      this.emitterA.clearTint();
      this.emitterB.clearTint();
    } else if (this.phase === 'WARNING') {
      this.body.enable = false;
      this.beamSprite.setVisible(false);
      const pulse = Math.floor(elapsedMs / 90) % 2 === 0;
      this.warningLine
        .setVisible(true)
        .setStrokeStyle(pulse ? 3 : 1.5, pulse ? 0xffb347 : 0xff3434, pulse ? 0.9 : 0.45);
      this.emitterA.setTint(pulse ? 0xffffff : 0xffb347);
      this.emitterB.setTint(pulse ? 0xffffff : 0xffb347);
    } else {
      this.body.enable = true;
      this.warningLine.setVisible(false);
      this.beamSprite.setVisible(true);
      this.beamSprite.tilePositionX += 2.4;
      this.beamSprite.setAlpha(0.88 + 0.12 * Math.sin(elapsedMs / 45));
      this.emitterA.clearTint();
      this.emitterB.clearTint();
    }

    return {
      justEnteredWarning: allowAudio && evalRes.justEnteredWarning,
      justFired: allowAudio && evalRes.justFired,
    };
  }
}
