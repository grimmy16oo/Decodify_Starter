import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { bus } from '@/core/EventBus';
import { DashState } from '@/systems/DashState';
import { input } from '@/systems/InputManager';
import { soundSynth } from '@/systems/SoundSynth';
import { approach } from '@/utils/math';
import type { PlayerSpec } from '@/content/player';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
} as const;

/**
 * The reference character controller.
 *
 * The feel comes from four things working together:
 *   1. acceleration toward a target speed (not instant velocity)
 *   2. a variable-height jump (release early to cut the jump)
 *   3. coyote time (jump shortly after leaving a ledge)
 *   4. a jump buffer (press slightly before landing)
 *
 * All numbers live in src/config/physics.ts and are live-editable with `~`.
 *
 * Want your own hero? Subclass this in src/content/player.ts and override
 * `update()` — see docs/EXTENDING.md.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  readonly dash = new DashState();
  dead = false;

  private coyote = 0;
  private buffer = 0;
  private jumpCutDone = true;
  private invulnUntil = 0;
  private facing = 1;
  private afterimageTimer = 0;
  private afterimageIndex = 0;
  private shatteredDuringDash = false;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec.texture, spec.anims.idle[0] ?? 0);
    this.spec = spec;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    this.body.setCollideWorldBounds(false);
    this.play(PLAYER_ANIM.idle);
  }

  /** Facing direction: 1 = right, -1 = left. */
  get direction(): number {
    return this.facing;
  }

  get isDashing(): boolean {
    return this.dash.isDashing;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil || this.dash.hasIFrames;
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down;

    // Terminal velocity is enforced here so the tuning panel can change it.
    this.body.setMaxVelocity(
      Math.max(TUNING.maxRun * 2.2, TUNING.dashSpeed * 1.25),
      TUNING.maxFall,
    );

    // --- dash state & trigger ------------------------------------------
    const { dashJustEnded, cooldownJustFinished } = this.dash.tick(delta, onGround);
    if (cooldownJustFinished) {
      bus.emit('dash:ready', {});
    }
    if (dashJustEnded) {
      this.shatteredDuringDash = false;
      this.body.setAllowGravity(true);
      this.clearTint();
      this.body.setVelocityX(
        this.facing * Math.min(Math.abs(this.body.velocity.x), TUNING.maxRun),
      );
    }

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (!this.dash.isDashing && dir !== 0) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    if (input.consumeDash() && this.dash.tryStart(onGround)) {
      this.shatteredDuringDash = false;
      this.body.setAllowGravity(false);
      this.body.setVelocity(this.facing * TUNING.dashSpeed, 0);
      this.jumpCutDone = true;
      this.afterimageTimer = 0;
      this.afterimageIndex = 0;
      this.spawnAfterimage();
      this.setTint(0x00f5d4);
      soundSynth.playDash();
      bus.emit('dash:started', { cooldownMs: TUNING.dashCooldownMs });
    }

    if (this.dash.isDashing) {
      if (!this.shatteredDuringDash) {
        this.body.setAllowGravity(false);
        this.body.setVelocity(this.facing * TUNING.dashSpeed, 0);
      } else {
        this.body.setVelocityX(this.facing * TUNING.dashSpeed);
      }
      this.afterimageTimer += delta;
      if (this.afterimageTimer >= 38 && this.afterimageIndex < 4) {
        this.afterimageTimer = 0;
        this.spawnAfterimage();
      }
      this.play(PLAYER_ANIM.jump, true);
      this.setAlpha(1);
      return;
    }

    // --- coyote time + jump buffer -------------------------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // --- horizontal movement -------------------------------------------
    const target = dir * TUNING.maxRun;
    const accel = onGround ? (dir !== 0 ? TUNING.runAccel : TUNING.runDecel) : TUNING.airAccel;
    this.body.setVelocityX(approach(this.body.velocity.x, target, accel * dt));

    // --- jump ------------------------------------------------------------
    // A grounded jump wins. If there is no coyote time left, the subclass gets
    // a chance to spend the press on an air jump instead.
    if (this.buffer > 0) {
      if (this.coyote > 0) {
        this.body.setVelocityY(-TUNING.jumpVelocity);
        this.buffer = 0;
        this.coyote = 0;
        this.jumpCutDone = false;
      } else if (this.tryAirJump()) {
        this.buffer = 0;
        this.jumpCutDone = false;
      }
    }

    // Release early => shorter hop. Only cut once per jump.
    if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0) {
      this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // --- animation -------------------------------------------------------
    const vx = Math.abs(this.body.velocity.x);
    if (!onGround) {
      this.play(this.body.velocity.y < 0 ? PLAYER_ANIM.jump : PLAYER_ANIM.fall, true);
    } else if (vx > 18) {
      this.play(PLAYER_ANIM.run, true);
    } else {
      this.play(PLAYER_ANIM.idle, true);
    }

    // --- invulnerability blink (hurt only; dash stays crisp) -------------
    this.setAlpha(time < this.invulnUntil ? 0.45 + 0.25 * Math.sin(time / 55) : 1);
  }

  /** Restore air-dash charge and cooldown (e.g. after shattering a Corrupted Block). */
  refreshAirDash(): void {
    this.dash.refreshAirDash();
    bus.emit('dash:ready', {});
  }

  /**
   * Momentum continuation + subtle upward pop when shattering a Corrupted Block.
   * Keeps `isDashing` active for the remainder of the burst so multi-tile
   * corrupted barriers shatter cleanly without stopping the player on the second tile.
   */
  shatterBounce(): void {
    this.refreshAirDash();

    if (this.shatteredDuringDash) return;
    this.shatteredDuringDash = true;
    this.body.setAllowGravity(true);
    this.body.setVelocity(
      this.facing * TUNING.dashSpeed,
      -TUNING.dashShatterBounce,
    );
    this.jumpCutDone = true;
  }

  private spawnAfterimage(): void {
    if (!this.scene) return;
    const tint = this.afterimageIndex % 2 === 0 ? 0x00f5d4 : 0xff2a85;
    this.afterimageIndex += 1;

    const ghost = this.scene.add
      .sprite(this.x, this.y, this.texture.key, this.frame?.name ?? 0)
      .setFlipX(this.flipX)
      .setDepth(DEPTH.player - 1)
      .setTint(tint)
      .setAlpha(0.72);

    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scaleX: 0.92,
      scaleY: 0.92,
      duration: 180,
      onComplete: () => ghost.destroy(),
    });
  }

  /** A stomp bounce. Refills the jump so chaining feels good. */
  bounce(strength = TUNING.stompBounce): void {
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
  }

  /**
   * Extension hook for extra air jumps.
   *
   * The default does nothing. Override it in a `Player` subclass, apply your
   * own upward velocity, and return `true` when you have handled the press.
   * See docs/CHALLENGES.md, challenge 8.
   */
  protected tryAirJump(): boolean {
    return false;
  }

  springBounce(): void {
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = false;
  }

  /**
   * Take a hit. Returns false when still invulnerable (nothing happened).
   */
  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    this.invulnUntil = time + TUNING.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.play(PLAYER_ANIM.hurt, true);

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(150, () => this.clearTint());
    return true;
  }

  /** Death animation. The scene decides when to restart. */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.shatteredDuringDash = false;
    this.dash.reset();
    this.clearTint();
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -260);
    this.body.setAllowGravity(true);
    this.play(PLAYER_ANIM.hurt, true);
    this.setTint(0xff6b6b);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 48,
      duration: 550,
      delay: 120,
    });
  }
}
