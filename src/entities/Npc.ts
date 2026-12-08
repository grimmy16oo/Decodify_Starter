import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface NpcOptions {
  name: string;
  lines: string[];
  role?: string;
  /** Optional texture key. Defaults to the built-in robot. */
  texture?: string;
  /** Show the first line immediately when the level loads, without repeating it. */
  announceOnSpawn?: boolean;
}

/**
 * A friendly NPC with a speech bubble.
 *
 * This is the smallest possible "my own content" example: give it a name and
 * some lines in level JSON and it is alive. See docs/CHALLENGES.md.
 */
export class Npc extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly npcName: string;
  readonly npcRole: string;
  onLinesUpdated?: (lines: readonly string[]) => void;
  private lines: string[];
  private lineIndex = 0;
  private nextTalkAt = 0;
  private readonly announceOnSpawn: boolean;
  private companionControlled = false;
  private bubbleContainer?: Phaser.GameObjects.Container;
  private bubbleBg?: Phaser.GameObjects.Graphics;
  private bubbleText?: Phaser.GameObjects.Text;
  private bubbleTimer?: Phaser.Time.TimerEvent;
  private bubbleEpoch = -1;
  private label: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number, options: NpcOptions) {
    super(scene, x, y, options.texture ?? TEX.npc);
    this.npcName = options.name;
    this.npcRole = options.role ?? '';
    this.lines = options.lines.length > 0 ? options.lines : ['...'];
    this.announceOnSpawn = options.announceOnSpawn ?? false;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.npcs);
    this.body.setSize(26, 28);
    this.body.setOffset(3, 4);
    scene.groups.npcs.add(this);

    this.label = scene.add
      .text(x, y + 19, this.npcName, {
        fontFamily: GAME.FONT,
        fontSize: '11px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5, 0)
      .setStroke('#0d1117', 3)
      .setDepth(DEPTH.npcs);

    this.once('destroy', () => {
      this.label.destroy();
      this.destroyBubble();
    });

    if (this.announceOnSpawn) this.talk(scene.time.now);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.bubbleContainer?.scene) {
      this.positionBubble();
    }
  }

  getLines(): readonly string[] {
    return this.lines;
  }

  /**
   * Hide the static NPC visuals & overlap body when a floating companion owns
   * display, while keeping this NPC as the data/line owner.
   */
  hideForCompanion(): void {
    this.companionControlled = true;
    this.setVisible(false);
    this.label.setVisible(false);
    if (this.body) this.body.enable = false;
    this.destroyBubble();
  }

  /**
   * Replace the dialogue and restart at the first line.
   *
   * Use this for dynamic dialogue: give the NPC fallback lines in level JSON,
   * then swap in generated lines when (and if) they arrive. See docs/AI.md.
   */
  setLines(lines: string[]): void {
    if (lines.length === 0) return;
    this.lines = lines;
    this.onLinesUpdated?.(this.lines);
    if (this.companionControlled) {
      this.lineIndex = 0;
      return;
    }
    if (this.bubbleText?.scene && this.bubbleEpoch < 0) {
      this.bubbleText.setText(lines[0]);
      this.positionBubble();
      this.lineIndex = 1;
    } else {
      this.lineIndex = 0;
    }
  }

  /** Display a companion/status line in this NPC's bubble without advancing `lines`. */
  showCompanionBubble(line: string, epoch: number): void {
    if (this.companionControlled) return;
    this.showBubble(line, epoch);
  }

  /** Show the next line. Ignored if the player is still reading. */
  talk(time: number): void {
    if (this.companionControlled) return;
    if (this.announceOnSpawn && this.lineIndex > 0) return;
    if (time < this.nextTalkAt) return;
    this.nextTalkAt = time + 1200;

    const line = this.lines[this.lineIndex % this.lines.length];
    this.lineIndex += 1;
    this.showBubble(line, -1);
  }

  private showBubble(line: string, epoch: number): void {
    if (!this.scene) return;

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
    this.bubbleTimer = this.scene.time.delayedCall(3600, () => {
      if (this.bubbleContainer !== container || !container.scene) return;
      this.scene.tweens.add({
        targets: container,
        alpha: 0,
        duration: 200,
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
    const npcScreenX = this.x - cam.scrollX;
    const npcScreenY = this.y - cam.scrollY;

    const boxW = Math.max(64, Math.ceil(this.bubbleText.width) + 20);
    const boxH = Math.max(28, Math.ceil(this.bubbleText.height) + 14);

    const screenX = Math.max(130, Math.min(GAME.WIDTH - 130, npcScreenX));
    const aboveBottomY = npcScreenY - 24;
    const aboveTopY = aboveBottomY - boxH;
    const placeBelow = aboveTopY < 70 || npcScreenY < 100;

    const boxTopY = placeBelow
      ? Math.min(GAME.HEIGHT - boxH - 14, Math.max(70, npcScreenY + 34))
      : Math.max(70, aboveTopY);

    this.bubbleContainer.setPosition(Math.round(screenX), Math.round(boxTopY));

    const pointerOffsetX = Math.max(
      -boxW / 2 + 12,
      Math.min(boxW / 2 - 12, npcScreenX - screenX),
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
      g.fillTriangle(
        pointerX - pointerHalfW,
        1,
        pointerX + pointerHalfW,
        1,
        pointerX,
        -pointerH,
      );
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
