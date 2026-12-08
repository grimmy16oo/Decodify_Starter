import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';
import type { TvaPortalState } from '@/types';

/**
 * 3-state Temporal Exit Portal visual overlaid seamlessly on Level 4's Goal:
 * - LOCKED: dim orange timedoor archway
 * - ACTIVATING: surging energy rings + rising glow
 * - ACTIVE: bright pulsing orange-amber timedoor ready for escape
 */
export class TemporalPortal extends Phaser.GameObjects.Container {
  private readonly frame: Phaser.GameObjects.Image;
  private readonly coreRect: Phaser.GameObjects.Rectangle;
  private readonly vortexOuter: Phaser.GameObjects.Arc;
  private readonly vortexInner: Phaser.GameObjects.Arc;
  private readonly badge: Phaser.GameObjects.Text;
  private portalState: TvaPortalState = 'LOCKED';

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y + GAME.TILE_SIZE / 2);

    this.frame = scene.add.image(0, 0, TEX.tvaPortal).setOrigin(0.5, 1);
    this.coreRect = scene.add
      .rectangle(0, -37, 26, 70, 0xf28c28, 0.14)
      .setOrigin(0.5);

    this.vortexOuter = scene.add
      .circle(0, -40, 14, 0xffb347, 0.1)
      .setStrokeStyle(2, 0xf28c28, 0.35);

    this.vortexInner = scene.add
      .circle(0, -40, 7, 0xfff3d6, 0.08);

    this.badge = scene.add
      .text(0, -104, 'TIMEDOOR: LOCKED', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffb347',
        backgroundColor: '#171719dd',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5, 1);

    this.add([this.coreRect, this.frame, this.vortexOuter, this.vortexInner, this.badge]);
    this.setDepth(DEPTH.items);
    scene.add.existing(this);

    this.applyState('LOCKED', 0);
  }

  updateVisuals(state: TvaPortalState, elapsedMs: number): void {
    if (state !== this.portalState) {
      this.applyState(state, elapsedMs);
    }

    if (state === 'ACTIVATING') {
      const surge = 1 + 0.4 * Math.abs(Math.sin(elapsedMs / 55));
      this.vortexOuter.setScale(surge);
      this.vortexInner.setScale(surge * 1.15);
      this.coreRect.setFillStyle(0xffb347, 0.55 + 0.3 * Math.sin(elapsedMs / 40));
    } else if (state === 'ACTIVE') {
      const pulse = 1 + 0.12 * Math.sin(elapsedMs / 140);
      this.vortexOuter.setScale(pulse);
      this.vortexInner.setScale(1 + 0.18 * Math.cos(elapsedMs / 110));
      this.coreRect.setFillStyle(0xffb347, 0.72 + 0.16 * Math.sin(elapsedMs / 120));
    }
  }

  private applyState(state: TvaPortalState, _elapsedMs: number): void {
    this.portalState = state;

    if (state === 'LOCKED') {
      this.frame.setTint(0x9b6642);
      this.coreRect.setFillStyle(0xf28c28, 0.14);
      this.vortexOuter.setFillStyle(0xf28c28, 0.08).setStrokeStyle(2, 0xf28c28, 0.35);
      this.vortexInner.setFillStyle(0xffe0a8, 0.06);
      this.badge.setText('TIMEDOOR: LOCKED').setColor('#ffb347');
    } else if (state === 'ACTIVATING') {
      this.frame.clearTint();
      this.vortexOuter.setFillStyle(0xffb347, 0.45).setStrokeStyle(3, 0xa855f7, 0.9);
      this.vortexInner.setFillStyle(0xffffff, 0.75);
      this.badge.setText('TIMEDOOR: SURGING...').setColor('#e9d5ff');
    } else {
      this.frame.clearTint();
      this.coreRect.setFillStyle(0xffb347, 0.78);
      this.vortexOuter.setFillStyle(0xffb347, 0.5).setStrokeStyle(2.5, 0xfff3d6, 0.95);
      this.vortexInner.setFillStyle(0xffffff, 0.92);
      this.badge.setText('TIMEDOOR: ACTIVE').setColor('#b7f0c8');
    }
  }
}
