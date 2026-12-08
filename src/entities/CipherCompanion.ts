import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';

const FOLLOW_OFFSET_X = 36;
const FOLLOW_OFFSET_Y = 44;
const LERP_60FPS = 0.12;
const BOB_AMPLITUDE_PX = 3;
const BOB_SPEED_RAD_PER_SEC = 3.2;

const INITIAL_SPEAK_DELAY_MS = 600;
const LINE_INTERVAL_MS = 6_000;
const BUBBLE_DURATION_MS = 3_600;
const BUBBLE_FADE_MS = 200;

/**
 * Floating non-physical Cipher companion sprite that trails behind and above
 * the player, owning a camera-clamped speech bubble for level & adaptive lines.
 */
export class CipherCompanion extends Phaser.GameObjects.Sprite {
  private readonly player: Player;
  private readonly ownerNpc: Npc;

  private lines: string[];
  private nextLineIndex = 0;
  private speakCooldownMs = INITIAL_SPEAK_DELAY_MS;
  private bobPhase = 0;
  private speakingStopped = false;
  private queuedAdaptive: { text: string; epoch: number } | null = null;

  private bubbleContainer?: Phaser.GameObjects.Container;
  private bubbleBg?: Phaser.GameObjects.Graphics;
  private bubbleText?: Phaser.GameObjects.Text;
  private bubbleTimer?: Phaser.Time.TimerEvent;
  private bubbleEpoch = -1;

  constructor(scene: Phaser.Scene, player: Player, ownerNpc: Npc) {
    const startX = player.x - player.direction * FOLLOW_OFFSET_X;
    const startY = player.y - FOLLOW_OFFSET_Y;
    super(scene, startX, startY, TEX.cipher);

    this.player = player;
    this.ownerNpc = ownerNpc;
    this.lines = [...ownerNpc.getLines()];

    scene.add.existing(this);
    this.setDepth(DEPTH.effects);
    this.setFlipX(player.direction < 0);

    this.ownerNpc.onLinesUpdated = (updated) => this.syncLines(updated);
    this.once('destroy', () => {
      if (this.ownerNpc.onLinesUpdated) {
        this.ownerNpc.onLinesUpdated = undefined;
      }
      this.destroyBubble();
    });
  }

  get isBubbleVisible(): boolean {
    return Boolean(this.bubbleContainer?.scene && this.bubbleContainer.visible);
  }

  syncLines(lines: readonly string[]): void {
    if (lines.length === 0) return;
    this.lines = [...lines];
    this.nextLineIndex = 0;
  }

  showAdaptiveLine(text: string, epoch: number): void {
    if (!text || this.speakingStopped || !this.scene) return;

    // In-place update for the same active adaptive epoch (e.g. fallback -> AI reply)
    if (epoch >= 0 && this.bubbleEpoch === epoch && this.isBubbleVisible) {
      this.showBubble(text, epoch);
      return;
    }

    if (this.isBubbleVisible) {
      this.queuedAdaptive = { text, epoch };
      return;
    }

    this.speakCooldownMs = LINE_INTERVAL_MS;
    this.showBubble(text, epoch);
  }

  stopSpeaking(): void {
    this.speakingStopped = true;
    this.queuedAdaptive = null;
    this.bubbleTimer?.remove(false);
    this.bubbleTimer = undefined;
  }

  override update(_time: number, delta: number): void {
    if (!this.scene || !this.player.active) return;

    const dtSec = Math.min(delta, 40) / 1000;
    this.bobPhase += dtSec * BOB_SPEED_RAD_PER_SEC;

    const targetX = this.player.x - this.player.direction * FOLLOW_OFFSET_X;
    const targetY = this.player.y - FOLLOW_OFFSET_Y + Math.sin(this.bobPhase) * BOB_AMPLITUDE_PX;
    const alpha = 1 - Math.pow(1 - LERP_60FPS, Math.min(delta, 40) / (1000 / 60));

    this.x = Phaser.Math.Linear(this.x, targetX, alpha);
    this.y = Phaser.Math.Linear(this.y, targetY, alpha);
    this.setFlipX(this.player.direction < 0);

    if (this.bubbleContainer?.scene) {
      this.positionBubble();
    }

    if (this.speakingStopped || this.isBubbleVisible) return;

    if (this.queuedAdaptive) {
      const next = this.queuedAdaptive;
      this.queuedAdaptive = null;
      this.speakCooldownMs = LINE_INTERVAL_MS;
      this.showBubble(next.text, next.epoch);
      return;
    }

    if (this.nextLineIndex >= this.lines.length) return;

    this.speakCooldownMs -= Math.max(0, delta);
    if (this.speakCooldownMs <= 0) {
      const line = this.lines[this.nextLineIndex];
      this.nextLineIndex += 1;
      this.speakCooldownMs = LINE_INTERVAL_MS;
      this.showBubble(line, -1);
    }
  }

  private showBubble(line: string, epoch: number): void {
    if (!this.scene || this.speakingStopped) return;

    if (
      epoch >= 0 &&
      this.bubbleEpoch === epoch &&
      this.bubbleContainer?.scene &&
      this.bubbleText?.scene
    ) {
      this.bubbleText.setText(line);
      this.positionBubble();
      this.scheduleBubbleFade(this.bubbleContainer);
      return;
    }

    this.destroyBubble();
    this.bubbleEpoch = epoch;

    const bg = this.scene.add.graphics();
    const text = this.scene.add
      .text(0, 0, line, {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        color: '#eaf3ff',
        align: 'center',
        wordWrap: { width: 220 },
      })
      .setOrigin(0.5);

    const container = this.scene.add
      .container(0, 0, [bg, text])
      .setScrollFactor(0)
      .setDepth(DEPTH.effects + 1)
      .setAlpha(0)
      .setScale(0.94);

    this.bubbleContainer = container;
    this.bubbleBg = bg;
    this.bubbleText = text;
    this.positionBubble();

    this.scene.tweens.add({
      targets: container,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: 140,
      ease: 'Back.easeOut',
    });

    this.scheduleBubbleFade(container);
  }

  private scheduleBubbleFade(container: Phaser.GameObjects.Container): void {
    this.bubbleTimer?.remove(false);
    this.bubbleTimer = this.scene.time.delayedCall(BUBBLE_DURATION_MS, () => {
      if (this.bubbleContainer !== container || !container.scene) return;
      this.scene.tweens.add({
        targets: container,
        alpha: 0,
        duration: BUBBLE_FADE_MS,
        onComplete: () => {
          if (this.bubbleContainer === container) {
            this.bubbleContainer = undefined;
            this.bubbleBg = undefined;
            this.bubbleText = undefined;
            this.bubbleEpoch = -1;
          }
          if (container.scene) container.destroy();
        },
      });
    });
  }

  private positionBubble(): void {
    if (!this.bubbleContainer || !this.bubbleBg || !this.bubbleText || !this.scene) return;

    const cam = this.scene.cameras.main;
    const compScreenX = this.x - cam.scrollX;
    const compScreenY = this.y - cam.scrollY;
    const playerScreenX = this.player.x - cam.scrollX;
    const playerScreenY = this.player.y - cam.scrollY;

    const boxW = Math.max(64, Math.ceil(this.bubbleText.width) + 20);
    const boxH = Math.max(28, Math.ceil(this.bubbleText.height) + 14);

    const screenX = Math.max(130, Math.min(GAME.WIDTH - 130, compScreenX));
    const aboveBottomY = compScreenY - 24;
    const aboveTopY = aboveBottomY - boxH;
    const placeBelow = aboveTopY < 70 || compScreenY < 100;

    let boxTopY: number;
    if (placeBelow) {
      const overlapsHeroX = Math.abs(screenX - playerScreenX) < boxW / 2 + 16;
      const minTopBelow = overlapsHeroX
        ? Math.max(compScreenY + 26, playerScreenY + 24)
        : compScreenY + 26;
      boxTopY = Math.min(GAME.HEIGHT - boxH - 14, Math.max(70, minTopBelow));
    } else {
      boxTopY = Math.max(70, aboveTopY);
    }

    this.bubbleContainer.setPosition(Math.round(screenX), Math.round(boxTopY));

    const pointerOffsetX = Math.max(
      -boxW / 2 + 12,
      Math.min(boxW / 2 - 12, compScreenX - screenX),
    );
    this.drawBubbleShape(this.bubbleBg, boxW, boxH, pointerOffsetX, placeBelow);
    this.bubbleText.setPosition(0, boxH / 2);
  }

  private drawBubbleShape(
    g: Phaser.GameObjects.Graphics,
    w: number,
    h: number,
    pointerX: number,
    pointUp: boolean,
  ): void {
    g.clear();
    g.fillStyle(0x0b1220, 0.92);
    g.lineStyle(1.5, 0x7aa2d4, 0.95);
    g.fillRoundedRect(-w / 2, 0, w, h, 8);
    g.strokeRoundedRect(-w / 2, 0, w, h, 8);

    const pointerHalfW = 6;
    const pointerH = 8;
    if (pointUp) {
      g.fillTriangle(pointerX - pointerHalfW, 1, pointerX + pointerHalfW, 1, pointerX, -pointerH);
      g.beginPath();
      g.moveTo(pointerX - pointerHalfW, 0);
      g.lineTo(pointerX, -pointerH);
      g.lineTo(pointerX + pointerHalfW, 0);
      g.strokePath();
    } else {
      g.fillTriangle(
        pointerX - pointerHalfW,
        h - 1,
        pointerX + pointerHalfW,
        h - 1,
        pointerX,
        h + pointerH,
      );
      g.beginPath();
      g.moveTo(pointerX - pointerHalfW, h);
      g.lineTo(pointerX, h + pointerH);
      g.lineTo(pointerX + pointerHalfW, h);
      g.strokePath();
    }
  }

  private destroyBubble(): void {
    this.bubbleTimer?.remove(false);
    this.bubbleTimer = undefined;
    if (this.bubbleContainer?.scene) {
      this.scene.tweens.killTweensOf(this.bubbleContainer);
      this.bubbleContainer.destroy();
    }
    this.bubbleContainer = undefined;
    this.bubbleBg = undefined;
    this.bubbleText = undefined;
    this.bubbleEpoch = -1;
  }
}
