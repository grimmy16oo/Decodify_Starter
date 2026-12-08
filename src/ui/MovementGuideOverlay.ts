import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { GuideStep } from '@/systems/MovementGuideState';

interface KeycapVisual {
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  baseY: number;
}

const STEP_COPY: Record<GuideStep, { text: string; keys: string[] }> = {
  1: { text: 'Press A to move left', keys: ['A', '←'] },
  2: { text: 'Press D to move right', keys: ['D', '→'] },
  3: { text: 'Press Space to jump', keys: ['SPACE'] },
};

/**
 * Top-center interactive 3-step movement guide overlay in HudScene.
 *
 * Sits cleanly below the top HUD bar (y = 66..118) so it never covers terrain,
 * coins, NPCs, or hazards.
 */
export class MovementGuideOverlay {
  private container: Phaser.GameObjects.Container;
  private cardBg: Phaser.GameObjects.Rectangle;
  private stepCounter: Phaser.GameObjects.Text;
  private dots: Phaser.GameObjects.Arc[] = [];
  private keycapGroup: Phaser.GameObjects.Container;
  private keycaps: KeycapVisual[] = [];
  private promptText: Phaser.GameObjects.Text;
  private checkText: Phaser.GameObjects.Text;
  private readyText: Phaser.GameObjects.Text;

  private currentStep: GuideStep = 1;
  private currentPhase: 'prompt' | 'checkmark' | 'done' = 'prompt';
  private lastKeyActive = false;

  constructor(private scene: Phaser.Scene) {
    const width = 432;
    const height = 52;
    const centerX = GAME.WIDTH / 2;
    const topY = 66;

    this.container = scene.add
      .container(centerX, topY + height / 2)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.cardBg = scene.add
      .rectangle(0, 0, width, height, 0x0b1220, 0.88)
      .setStrokeStyle(2, 0x385888, 1);

    // Left: 1/3 progress label + 3 indicator dots
    this.stepCounter = scene.add
      .text(-width / 2 + 26, -6, '1/3', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#7ef2d0',
      })
      .setOrigin(0.5);

    for (let i = 0; i < 3; i++) {
      const dot = scene.add.circle(-width / 2 + 16 + i * 10, 10, 3, 0x2d4263, 1);
      this.dots.push(dot);
    }

    const divider = scene.add.rectangle(-width / 2 + 54, 0, 1, 30, 0x2d4263, 0.9);

    this.keycapGroup = scene.add.container(-width / 2 + 72, 0);

    this.promptText = scene.add
      .text(-width / 2 + 184, 0, '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#f4f8ff',
      })
      .setOrigin(0, 0.5);

    this.checkText = scene.add
      .text(width / 2 - 22, 0, '✓', {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#5ef29c',
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.readyText = scene.add
      .text(0, 0, '✓  Ready! Head right →', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#b7f0c8',
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.container.add([
      this.cardBg,
      this.stepCounter,
      ...this.dots,
      divider,
      this.keycapGroup,
      this.promptText,
      this.checkText,
      this.readyText,
    ]);

    this.renderStep(1, 'prompt', false);

    scene.tweens.add({
      targets: this.container,
      alpha: 1,
      duration: 200,
      ease: 'Quad.easeOut',
    });
  }

  updateStep(step: GuideStep, phase: 'prompt' | 'checkmark', keyActive: boolean): void {
    if (this.currentPhase === 'done' || !this.container.scene) return;

    const stepChanged = step !== this.currentStep;
    const phaseChanged = phase !== this.currentPhase;
    const keyChanged = keyActive !== this.lastKeyActive;

    if (!stepChanged && !phaseChanged && !keyChanged) return;
    this.renderStep(step, phase, keyActive, stepChanged, phaseChanged);
  }

  showComplete(): void {
    if (this.currentPhase === 'done' || !this.container.scene) return;
    this.currentPhase = 'done';

    this.stepCounter.setVisible(false);
    this.dots.forEach((d) => d.setVisible(false));
    this.keycapGroup.setVisible(false);
    this.promptText.setVisible(false);
    this.checkText.setVisible(false);

    this.cardBg.setStrokeStyle(2, 0x5ef29c, 1);
    this.cardBg.setFillStyle(0x10251c, 0.92);
    this.readyText.setAlpha(1);

    this.scene.tweens.killTweensOf(this.container);
    this.container.setScale(1.04);
    this.scene.tweens.add({
      targets: this.container,
      scaleX: 1,
      scaleY: 1,
      duration: 160,
      ease: 'Back.easeOut',
    });

    this.scene.time.delayedCall(1250, () => {
      if (!this.container.scene) return;
      this.scene.tweens.add({
        targets: this.container,
        alpha: 0,
        y: this.container.y - 8,
        duration: 350,
        ease: 'Quad.easeIn',
        onComplete: () => this.destroy(),
      });
    });
  }

  private renderStep(
    step: GuideStep,
    phase: 'prompt' | 'checkmark',
    keyActive: boolean,
    stepChanged = true,
    phaseChanged = true,
  ): void {
    this.currentStep = step;
    this.currentPhase = phase;
    this.lastKeyActive = keyActive;

    const spec = STEP_COPY[step];
    this.stepCounter.setText(`${step}/3`);
    this.dots.forEach((dot, idx) => {
      if (idx + 1 < step || (idx + 1 === step && phase === 'checkmark')) {
        dot.setFillStyle(0x5ef29c, 1);
      } else if (idx + 1 === step) {
        dot.setFillStyle(0x00f5d4, 1);
      } else {
        dot.setFillStyle(0x2d4263, 1);
      }
    });

    if (stepChanged) {
      this.rebuildKeycaps(spec.keys);
      this.promptText.setText(spec.text);
      this.promptText.x = step === 3 ? -66 : -54;

      this.scene.tweens.killTweensOf(this.container);
      this.container.setScale(1.03);
      this.scene.tweens.add({
        targets: this.container,
        scaleX: 1,
        scaleY: 1,
        duration: 140,
        ease: 'Quad.easeOut',
      });
    }

    const highlight = keyActive || phase === 'checkmark';
    this.keycaps.forEach((cap) => {
      cap.bg.setFillStyle(highlight ? 0x134e5e : 0x1b2840, 1);
      cap.bg.setStrokeStyle(
        2,
        phase === 'checkmark' ? 0x5ef29c : keyActive ? 0x00f5d4 : 0x5c7aa8,
        1,
      );
      cap.label.setColor(phase === 'checkmark' ? '#b7f0c8' : keyActive ? '#b8fff3' : '#ffffff');
      cap.container.y = cap.baseY + (keyActive ? 1.5 : 0);
    });

    if (phase === 'checkmark') {
      this.cardBg.setStrokeStyle(2, 0x5ef29c, 1);
      if (phaseChanged) {
        this.checkText.setAlpha(1).setScale(1.35);
        this.scene.tweens.add({
          targets: this.checkText,
          scaleX: 1,
          scaleY: 1,
          duration: 160,
          ease: 'Back.easeOut',
        });
      }
    } else {
      this.cardBg.setStrokeStyle(2, keyActive ? 0x00f5d4 : 0x385888, 1);
      this.checkText.setAlpha(0);
    }
  }

  private rebuildKeycaps(keys: string[]): void {
    this.keycapGroup.removeAll(true);
    this.keycaps = [];

    let cursorX = 0;
    keys.forEach((keyLabel, index) => {
      if (index > 0) {
        const slash = this.scene.add
          .text(cursorX + 4, 0, '/', {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            color: '#8aa4c8',
          })
          .setOrigin(0.5);
        this.keycapGroup.add(slash);
        cursorX += 14;
      }

      const capW = keyLabel.length > 1 ? 66 : 28;
      const capH = 26;
      const centerX = cursorX + capW / 2;

      const shadow = this.scene.add.rectangle(centerX, 3, capW, capH, 0x090f1d, 1);
      const capContainer = this.scene.add.container(centerX, 0);
      const bg = this.scene.add
        .rectangle(0, 0, capW, capH, 0x1b2840, 1)
        .setStrokeStyle(2, 0x5c7aa8, 1);
      const label = this.scene.add
        .text(0, 0, keyLabel, {
          fontFamily: GAME.MONO,
          fontSize: keyLabel.length > 1 ? '12px' : '13px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);

      capContainer.add([bg, label]);
      this.keycapGroup.add([shadow, capContainer]);
      this.keycaps.push({ container: capContainer, bg, label, baseY: 0 });

      cursorX += capW + 6;
    });
  }

  destroy(): void {
    if (this.container.scene) {
      this.scene.tweens.killTweensOf(this.container);
      this.container.destroy();
    }
  }
}
