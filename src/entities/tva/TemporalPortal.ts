import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';
import type { TvaPortalState } from '@/types';

/**
 * 3-state Temporal Exit Portal skinned with Locked / Swirling Active Timedoor
 * artwork sliced from tva_props_sheet.png:
 * - LOCKED: unpowered Timedoor ring
 * - ACTIVATING: surging purple-amber glow flare
 * - ACTIVE: bright swirling orange temporal portal ready for escape
 */
export class TemporalPortal extends Phaser.GameObjects.Container {
  private readonly portalImage: Phaser.GameObjects.Image;
  private readonly glowHalo: Phaser.GameObjects.Arc;
  private readonly badge: Phaser.GameObjects.Text;
  private portalState: TvaPortalState = 'LOCKED';

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y + GAME.TILE_SIZE / 2);

    this.glowHalo = scene.add
      .circle(0, -48, 52, 0xf28c28, 0.1)
      .setStrokeStyle(2, 0xf28c28, 0.3);

    this.portalImage = scene.add
      .image(0, 0, TEX.tvaPortalLocked)
      .setOrigin(0.5, 1);

    this.badge = scene.add
      .text(0, -108, 'TIMEDOOR: LOCKED', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffb347',
        backgroundColor: '#171719dd',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5, 1);

    this.add([this.glowHalo, this.portalImage, this.badge]);
    this.setDepth(DEPTH.items);
    scene.add.existing(this);

    this.applyState('LOCKED');
  }

  updateVisuals(state: TvaPortalState, elapsedMs: number): void {
    if (state !== this.portalState) {
      this.applyState(state);
    }

    if (state === 'ACTIVATING') {
      const surge = 1 + 0.35 * Math.abs(Math.sin(elapsedMs / 55));
      this.glowHalo.setScale(surge);
      this.portalImage.setAlpha(0.7 + 0.3 * Math.sin(elapsedMs / 45));
    } else if (state === 'ACTIVE') {
      this.glowHalo.setScale(1 + 0.1 * Math.sin(elapsedMs / 150));
      this.portalImage.setAlpha(0.95 + 0.05 * Math.sin(elapsedMs / 120));
    }
  }

  private applyState(state: TvaPortalState): void {
    this.portalState = state;

    if (state === 'LOCKED') {
      this.portalImage.setTexture(TEX.tvaPortalLocked).setAlpha(0.92);
      this.glowHalo.setFillStyle(0xf28c28, 0.08).setStrokeStyle(1.5, 0xf28c28, 0.25);
      this.badge.setText('TIMEDOOR: LOCKED').setColor('#ffb347');
    } else if (state === 'ACTIVATING') {
      this.portalImage.setTexture(TEX.tvaPortalActive);
      this.glowHalo.setFillStyle(0xa855f7, 0.35).setStrokeStyle(3, 0xffb347, 0.9);
      this.badge.setText('TIMEDOOR: SURGING...').setColor('#e9d5ff');
    } else {
      this.portalImage.setTexture(TEX.tvaPortalActive).setAlpha(1);
      this.glowHalo.setFillStyle(0xffb347, 0.28).setStrokeStyle(2.5, 0xfff3d6, 0.85);
      this.badge.setText('TIMEDOOR: ACTIVE').setColor('#b7f0c8');
    }
  }
}
