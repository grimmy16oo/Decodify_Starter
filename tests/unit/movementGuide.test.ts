import { describe, expect, it } from 'vitest';
import { MovementGuideState } from '@/systems/MovementGuideState';

describe('MovementGuideState', () => {
  it('progresses sequentially through Left -> Right -> Jump -> Done', () => {
    const guide = new MovementGuideState(80, { moveThresholdPx: 18, checkmarkDurationMs: 240 });
    expect(guide.step).toBe(1);
    expect(guide.phase).toBe('prompt');

    // Moving right during step 1 does not complete step 1
    let res = guide.update({
      x: 110,
      vy: 0,
      onGround: true,
      leftHeld: false,
      rightHeld: true,
      jumpHeld: false,
      deltaMs: 16,
    });
    expect(res.stepCompleted).toBeNull();
    expect(guide.step).toBe(1);

    // Holding left and moving 10px highlights key but stays in step 1
    res = guide.update({
      x: 100,
      vy: 0,
      onGround: true,
      leftHeld: true,
      rightHeld: false,
      jumpHeld: false,
      deltaMs: 16,
    });
    expect(res.keyActive).toBe(true);
    expect(res.stepCompleted).toBeNull();

    // Moving another 10px left (20px total >= 18px) completes step 1
    res = guide.update({
      x: 90,
      vy: 0,
      onGround: true,
      leftHeld: true,
      rightHeld: false,
      jumpHeld: false,
      deltaMs: 16,
    });
    expect(res.stepCompleted).toBe(1);
    expect(guide.phase).toBe('checkmark');

    // After checkmark window, advances to step 2
    res = guide.update({
      x: 90,
      vy: 0,
      onGround: true,
      leftHeld: false,
      rightHeld: false,
      jumpHeld: false,
      deltaMs: 240,
    });
    expect(res.advancedTo).toBe(2);
    expect(guide.step).toBe(2);
    expect(guide.phase).toBe('prompt');

    // Holding right and moving >= 18px completes step 2
    res = guide.update({
      x: 110,
      vy: 0,
      onGround: true,
      leftHeld: false,
      rightHeld: true,
      jumpHeld: false,
      deltaMs: 16,
    });
    expect(res.stepCompleted).toBe(2);
    expect(guide.phase).toBe('checkmark');

    // Advances to step 3
    res = guide.update({
      x: 110,
      vy: 0,
      onGround: true,
      leftHeld: false,
      rightHeld: false,
      jumpHeld: false,
      deltaMs: 240,
    });
    expect(res.advancedTo).toBe(3);
    expect(guide.step).toBe(3);

    // Executing a jump completes step 3
    res = guide.update({
      x: 112,
      vy: -650,
      onGround: false,
      leftHeld: false,
      rightHeld: false,
      jumpHeld: true,
      deltaMs: 16,
    });
    expect(res.stepCompleted).toBe(3);
    expect(guide.phase).toBe('checkmark');

    // Finishes tutorial after checkmark beat
    res = guide.update({
      x: 112,
      vy: -400,
      onGround: false,
      leftHeld: false,
      rightHeld: false,
      jumpHeld: false,
      deltaMs: 240,
    });
    expect(res.justFinished).toBe(true);
    expect(guide.isDone).toBe(true);
  });
});
