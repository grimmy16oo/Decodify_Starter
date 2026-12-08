export type GuideStep = 1 | 2 | 3;
export type GuidePhase = 'prompt' | 'checkmark' | 'done';

export interface GuideSample {
  x: number;
  vy: number;
  onGround: boolean;
  leftHeld: boolean;
  rightHeld: boolean;
  jumpHeld: boolean;
  deltaMs: number;
}

export interface GuideUpdate {
  stepCompleted: GuideStep | null;
  advancedTo: GuideStep | null;
  justFinished: boolean;
  keyActive: boolean;
}

/**
 * Pure state machine for the 3-step spawn movement practice guide.
 *
 * Step 1: hold Left (A / ArrowLeft) and move >= 18px left
 * Step 2: hold Right (D / ArrowRight) and move >= 18px right
 * Step 3: execute a jump
 */
export class MovementGuideState {
  step: GuideStep = 1;
  phase: GuidePhase = 'prompt';
  progressPx = 0;

  private prevX: number;
  private checkmarkRemainingMs = 0;
  private readonly moveThresholdPx: number;
  private readonly checkmarkDurationMs: number;

  constructor(
    initialX: number,
    options: { moveThresholdPx?: number; checkmarkDurationMs?: number } = {},
  ) {
    this.prevX = initialX;
    this.moveThresholdPx = options.moveThresholdPx ?? 18;
    this.checkmarkDurationMs = options.checkmarkDurationMs ?? 240;
  }

  get isDone(): boolean {
    return this.phase === 'done';
  }

  update(sample: GuideSample): GuideUpdate {
    const out: GuideUpdate = {
      stepCompleted: null,
      advancedTo: null,
      justFinished: false,
      keyActive: false,
    };

    const dx = sample.x - this.prevX;
    this.prevX = sample.x;

    if (this.phase === 'done') {
      return out;
    }

    if (this.phase === 'checkmark') {
      this.checkmarkRemainingMs = Math.max(0, this.checkmarkRemainingMs - Math.max(0, sample.deltaMs));
      if (this.checkmarkRemainingMs <= 0) {
        if (this.step === 1) {
          this.step = 2;
          this.phase = 'prompt';
          this.progressPx = 0;
          out.advancedTo = 2;
        } else if (this.step === 2) {
          this.step = 3;
          this.phase = 'prompt';
          this.progressPx = 0;
          out.advancedTo = 3;
        } else {
          this.phase = 'done';
          out.justFinished = true;
        }
      }
      return out;
    }

    // Active prompt phase
    if (this.step === 1) {
      out.keyActive = sample.leftHeld;
      if (sample.leftHeld && dx < 0) {
        this.progressPx += -dx;
      }
      if (this.progressPx >= this.moveThresholdPx) {
        this.enterCheckmark();
        out.stepCompleted = 1;
      }
    } else if (this.step === 2) {
      out.keyActive = sample.rightHeld;
      if (sample.rightHeld && dx > 0) {
        this.progressPx += dx;
      }
      if (this.progressPx >= this.moveThresholdPx) {
        this.enterCheckmark();
        out.stepCompleted = 2;
      }
    } else if (this.step === 3) {
      out.keyActive = sample.jumpHeld;
      if (!sample.onGround && sample.vy < -120) {
        this.enterCheckmark();
        out.stepCompleted = 3;
      }
    }

    return out;
  }

  private enterCheckmark(): void {
    this.phase = 'checkmark';
    this.checkmarkRemainingMs = this.checkmarkDurationMs;
  }
}
