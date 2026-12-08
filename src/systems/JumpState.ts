export type JumpAction = 'ground' | 'double' | 'blocked' | null;

/** Tracks coyote time, jump buffering, and the two jumps available per landing. */
export class JumpState {
  jumpsCount = 0;

  private coyoteRemainingMs = 0;
  private bufferedJumpMs = 0;

  clearBuffer(): void {
    this.bufferedJumpMs = 0;
  }

  step(
    deltaMs: number,
    onGround: boolean,
    jumpPressed: boolean,
    coyoteDurationMs: number,
    bufferDurationMs: number,
  ): JumpAction {
    const elapsed = Math.max(0, deltaMs);

    if (onGround) {
      this.jumpsCount = 0;
      this.coyoteRemainingMs = Math.max(0, coyoteDurationMs);
    } else {
      this.coyoteRemainingMs = Math.max(0, this.coyoteRemainingMs - elapsed);
      // Falling off a ledge without jumping spends the first jump slot.
      if (this.coyoteRemainingMs === 0 && this.jumpsCount === 0) {
        this.jumpsCount = 1;
      }
    }

    if (jumpPressed) {
      // Keep a press actionable even when the tuning panel sets buffer time to 0.
      this.bufferedJumpMs = Math.max(1, bufferDurationMs);
    } else {
      this.bufferedJumpMs = Math.max(0, this.bufferedJumpMs - elapsed);
    }

    if (this.bufferedJumpMs === 0) return null;

    if (onGround || this.coyoteRemainingMs > 0) {
      this.jumpsCount = 1;
      this.coyoteRemainingMs = 0;
      this.bufferedJumpMs = 0;
      return 'ground';
    }

    if (this.jumpsCount === 1) {
      this.jumpsCount = 2;
      this.bufferedJumpMs = 0;
      return 'double';
    }

    if (jumpPressed && this.jumpsCount >= 2) {
      // Block a third air jump; preserve only the existing landing buffer.
      return 'blocked';
    }

    return null;
  }
}
