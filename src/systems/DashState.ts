import { TUNING } from '@/config/physics';

export interface DashConfig {
  durationMs?: number;
  cooldownMs?: number;
  iFrameMs?: number;
}

export interface DashTickResult {
  dashJustEnded: boolean;
  cooldownJustFinished: boolean;
}

/**
 * Pure, framework-free state machine for Glitch Dash.
 *
 * Tracks active dash duration, cooldown, hazard i-frames, and the
 * 1-air-dash limit (reset on landing or shattering a CorruptedBlock).
 */
export class DashState {
  dashRemainingMs = 0;
  cooldownRemainingMs = 0;
  iFramesRemainingMs = 0;
  airDashUsed = false;

  get isDashing(): boolean {
    return this.dashRemainingMs > 0;
  }

  get hasIFrames(): boolean {
    return this.iFramesRemainingMs > 0;
  }

  get isReady(): boolean {
    return !this.isDashing && this.cooldownRemainingMs <= 0;
  }

  canDash(onGround: boolean): boolean {
    if (this.isDashing || this.cooldownRemainingMs > 0) return false;
    return onGround || !this.airDashUsed;
  }

  tryStart(onGround: boolean, config: DashConfig = {}): boolean {
    if (!this.canDash(onGround)) return false;

    const durationMs = config.durationMs ?? TUNING.dashDurationMs;
    const cooldownMs = config.cooldownMs ?? TUNING.dashCooldownMs;
    const iFrameMs = config.iFrameMs ?? TUNING.dashIFrameMs;

    this.dashRemainingMs = Math.max(0, durationMs);
    this.cooldownRemainingMs = Math.max(0, cooldownMs);
    this.iFramesRemainingMs = Math.max(0, iFrameMs);

    if (!onGround) {
      this.airDashUsed = true;
    }
    return true;
  }

  tick(deltaMs: number, onGround: boolean): DashTickResult {
    const dt = Math.max(0, deltaMs);

    const wasDashing = this.dashRemainingMs > 0;
    const wasOnCooldown = this.cooldownRemainingMs > 0;

    if (this.dashRemainingMs > 0) {
      this.dashRemainingMs = Math.max(0, this.dashRemainingMs - dt);
    }
    if (this.cooldownRemainingMs > 0) {
      this.cooldownRemainingMs = Math.max(0, this.cooldownRemainingMs - dt);
    }
    if (this.iFramesRemainingMs > 0) {
      this.iFramesRemainingMs = Math.max(0, this.iFramesRemainingMs - dt);
    }

    // Touching the ground restores the air-dash charge once any active burst ends.
    if (onGround && !this.isDashing) {
      this.airDashUsed = false;
    }

    return {
      dashJustEnded: wasDashing && this.dashRemainingMs <= 0,
      cooldownJustFinished: wasOnCooldown && this.cooldownRemainingMs <= 0,
    };
  }

  /** Called when shattering a Corrupted Block to allow immediate follow-up dashes. */
  refreshAirDash(): void {
    this.airDashUsed = false;
    this.cooldownRemainingMs = 0;
  }

  reset(): void {
    this.dashRemainingMs = 0;
    this.cooldownRemainingMs = 0;
    this.iFramesRemainingMs = 0;
    this.airDashUsed = false;
  }
}
