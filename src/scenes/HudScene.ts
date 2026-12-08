import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { MovementGuideOverlay } from '@/ui/MovementGuideOverlay';
import { TouchControls } from '@/ui/TouchControls';
import type { GameScene } from '@/scenes/GameScene';
import type { TvaPortalState, TvaZoneId } from '@/types';

interface TvaHudInit {
  crystals: number;
  totalCrystals: number;
  switches: number;
  totalSwitches: number;
  objective: string;
  portalState: TvaPortalState;
  zone: TvaZoneId;
  zoneTitle: string;
}

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private toastTimer?: Phaser.Time.TimerEvent;
  private guide?: MovementGuideOverlay;
  private dimensionText?: Phaser.GameObjects.Text;
  private canvasText?: Phaser.GameObjects.Text;
  private tvaCrystalsText?: Phaser.GameObjects.Text;
  private tvaSwitchesText?: Phaser.GameObjects.Text;
  private tvaZoneText?: Phaser.GameObjects.Text;
  private tvaObjectiveText?: Phaser.GameObjects.Text;
  private dashFill!: Phaser.GameObjects.Rectangle;
  private dashLabel!: Phaser.GameObjects.Text;
  private dashCooldownRemaining = 0;
  private dashCooldownTotal = 1;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: {
    levelId?: string;
    showTutorial?: boolean;
    isGallery?: boolean;
    isTva?: boolean;
    tvaInit?: TvaHudInit;
  }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    this.dashCooldownRemaining = 0;
    this.dashCooldownTotal = 1;
    const level = getLevel(this.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x0b1220, 0.5)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(30, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(48, 27, '', { fontFamily: GAME.FONT, fontSize: '18px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(136, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.dashLabel = this.add
      .text(248, 27, 'DASH', { fontFamily: GAME.MONO, fontSize: '11px', color: '#7ef2d0' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .rectangle(284, 27, 76, 10, 0x0b1220, 0.85)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, 0x2d3f66, 1)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.dashFill = this.add
      .rectangle(286, 27, 72, 6, 0x00f5d4, 1)
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2, 16, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.livesText = this.add
      .text(GAME.WIDTH - 62, 27, '', { fontFamily: GAME.FONT, fontSize: '20px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 24, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.toast = this.add
      .text(GAME.WIDTH / 2, data.isTva ? 96 : 60, '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#ffffff',
        backgroundColor: '#0b1220cc',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: data.isGallery || data.isTva ? 540 : 620 },
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud + 2)
      .setAlpha(0);

    this.refreshStats();

    if (data.showTutorial) {
      this.guide = new MovementGuideOverlay(this);
    }

    if (data.isGallery) {
      this.dimensionText = this.add
        .text(16, 62, '[GALLERY HALL]', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffe9a8',
          backgroundColor: '#2a0d16dd',
          padding: { x: 8, y: 4 },
        })
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(DEPTH.hud);

      this.canvasText = this.add
        .text(GAME.WIDTH - 16, 62, 'Canvas Pieces: 0 / 4', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#dbe7ff',
          backgroundColor: '#0b1220dd',
          padding: { x: 8, y: 4 },
        })
        .setOrigin(1, 0)
        .setScrollFactor(0)
        .setDepth(DEPTH.hud);
    }

    if (data.isTva) {
      this.add
        .image(24, 73, TEX.tvaCrystal)
        .setScale(0.68)
        .setScrollFactor(0)
        .setDepth(DEPTH.hud);

      this.tvaCrystalsText = this.add
        .text(38, 62, 'TIME CRYSTALS: 0/3', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#e9d5ff',
          backgroundColor: '#171719dd',
          padding: { x: 7, y: 4 },
        })
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(DEPTH.hud);

      this.tvaSwitchesText = this.add
        .text(204, 62, 'SWITCHES: 0/2', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffb347',
          backgroundColor: '#171719dd',
          padding: { x: 7, y: 4 },
        })
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(DEPTH.hud);

      this.tvaZoneText = this.add
        .text(520, 62, 'ZONE 1 · TVA RECEPTION', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffb347',
          backgroundColor: '#2a1d14ee',
          padding: { x: 9, y: 4 },
        })
        .setOrigin(0.5, 0)
        .setScrollFactor(0)
        .setDepth(DEPTH.hud);

      this.tvaObjectiveText = this.add
        .text(GAME.WIDTH - 16, 62, 'COLLECT 3 TIME CRYSTALS', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#f28c28',
          backgroundColor: '#171719dd',
          padding: { x: 9, y: 4 },
        })
        .setOrigin(1, 0)
        .setScrollFactor(0)
        .setDepth(DEPTH.hud);

      if (data.tvaInit) {
        this.applyTvaStatus(data.tvaInit);
        this.applyTvaZone(data.tvaInit.zone, data.tvaInit.zoneTitle);
      }
    }

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('toast', ({ text }) => this.showToast(text)),
      bus.on('dimension:changed', ({ dimension, badge }) => {
        if (!this.dimensionText) return;
        this.dimensionText.setText(badge);
        if (dimension === 'STARRY_NIGHT') {
          this.dimensionText.setColor('#a5f3fc').setBackgroundColor('#0f1f4bdd');
        } else if (dimension === 'GOLDEN_AUTUMN') {
          this.dimensionText.setColor('#fde68a').setBackgroundColor('#5c240ddd');
        } else {
          this.dimensionText.setColor('#ffe9a8').setBackgroundColor('#2a0d16dd');
        }
      }),
      bus.on('canvas:changed', ({ count, total }) => {
        if (!this.canvasText) return;
        this.canvasText.setText(`Canvas Pieces: ${count} / ${total}`);
        if (count >= total) {
          this.canvasText.setColor('#b7f0c8').setBackgroundColor('#10251cdd');
        }
      }),
      bus.on('tva:changed', (payload) => this.applyTvaStatus(payload)),
      bus.on('tva:zone', ({ zone, title }) => {
        this.applyTvaZone(zone, title);
        this.showToast(title);
      }),
      bus.on('tutorial:step', ({ step, phase, keyActive }) => {
        this.guide?.updateStep(step, phase, keyActive);
      }),
      bus.on('tutorial:complete', () => {
        this.guide?.showComplete();
      }),
      bus.on('dash:started', ({ cooldownMs }) => {
        this.tweens.killTweensOf(this.dashFill);
        this.dashFill.setScale(1, 1);
        this.dashCooldownTotal = Math.max(1, cooldownMs);
        this.dashCooldownRemaining = this.dashCooldownTotal;
        this.dashFill.setFillStyle(0x4ea8de, 0.85);
        this.dashFill.displayWidth = 0;
        this.dashLabel.setColor('#8aa4c8');
      }),
      bus.on('dash:ready', () => {
        if (this.dashCooldownRemaining > 0 || this.dashFill.displayWidth < 72) {
          this.dashCooldownRemaining = 0;
          this.setDashReadyVisual(true);
        }
      }),
      bus.on('level:started', () => {
        this.dashCooldownRemaining = 0;
        this.setDashReadyVisual(false);
      }),
    );

    if (level?.hint && !data.showTutorial) {
      this.time.delayedCall(400, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.guide?.destroy();
      this.guide = undefined;
      this.dimensionText = undefined;
      this.canvasText = undefined;
      this.tvaCrystalsText = undefined;
      this.tvaSwitchesText = undefined;
      this.tvaZoneText = undefined;
      this.tvaObjectiveText = undefined;
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  override update(_time: number, delta: number): void {
    if (this.dashCooldownRemaining <= 0) return;

    this.dashCooldownRemaining = Math.max(0, this.dashCooldownRemaining - delta);
    const progress = 1 - this.dashCooldownRemaining / this.dashCooldownTotal;
    this.dashFill.displayWidth = Math.max(0, Math.min(72, 72 * progress));

    if (this.dashCooldownRemaining <= 0) {
      this.setDashReadyVisual(true);
    }
  }

  private setDashReadyVisual(flash: boolean): void {
    this.dashFill.displayWidth = 72;
    this.dashFill.setFillStyle(0x00f5d4, 1);
    this.dashLabel.setColor('#7ef2d0');

    if (!flash) return;
    this.tweens.killTweensOf(this.dashFill);
    this.dashFill.setFillStyle(0xffffff, 1);
    this.dashFill.setScale(1, 1.4);
    this.tweens.add({
      targets: this.dashFill,
      scaleY: 1,
      duration: 180,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (this.dashFill?.scene) {
          this.dashFill.setFillStyle(0x00f5d4, 1);
        }
      },
    });
  }

  private applyTvaStatus(payload: {
    crystals: number;
    totalCrystals: number;
    switches: number;
    totalSwitches: number;
    objective: string;
    portalState: TvaPortalState;
  }): void {
    const { crystals, totalCrystals, switches, totalSwitches, objective, portalState } = payload;
    if (this.tvaCrystalsText) {
      this.tvaCrystalsText.setText(`TIME CRYSTALS: ${crystals}/${totalCrystals}`);
      this.tvaCrystalsText.setColor(crystals >= totalCrystals ? '#b7f0c8' : '#e9d5ff');
    }
    if (this.tvaSwitchesText) {
      this.tvaSwitchesText.setText(`SWITCHES: ${switches}/${totalSwitches}`);
      this.tvaSwitchesText.setColor(switches >= totalSwitches ? '#b7f0c8' : '#ffb347');
    }
    if (this.tvaObjectiveText) {
      this.tvaObjectiveText.setText(objective);
      this.tvaObjectiveText.setColor(
        portalState === 'ACTIVE'
          ? '#b7f0c8'
          : portalState === 'ACTIVATING'
            ? '#e9d5ff'
            : crystals >= totalCrystals
              ? '#ffb347'
              : '#f28c28',
      );
    }
  }

  private applyTvaZone(zone: TvaZoneId, title: string): void {
    if (!this.tvaZoneText) return;
    this.tvaZoneText.setText(title);
    if (zone === 1) {
      this.tvaZoneText.setColor('#ffb347').setBackgroundColor('#2a1d14ee');
    } else if (zone === 2) {
      this.tvaZoneText.setColor('#ff8a8a').setBackgroundColor('#2e1116ee');
    } else if (zone === 3) {
      this.tvaZoneText.setColor('#ffe57f').setBackgroundColor('#2b210eee');
    } else {
      this.tvaZoneText.setColor('#e9d5ff').setBackgroundColor('#25133bee');
    }
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toastTimer?.remove(false);
    this.toastTimer = undefined;

    if (!text) {
      this.toast.setText('').setAlpha(0);
      return;
    }

    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.toastTimer = this.time.delayedCall(4200, () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME) || !this.scene.isActive(SCENES.GAME)) return;
    const game = this.scene.get(SCENES.GAME) as GameScene | undefined;
    if (!game?.canPause) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
