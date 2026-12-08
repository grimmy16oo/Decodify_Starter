import { describe, expect, it } from 'vitest';
import { DashState } from '@/systems/DashState';
import { resolveCorruptedBlockHit, type CorruptedBlockTarget } from '@/utils/corruptedBlock';
import { validateLevel } from '@/utils/validateLevel';

function makeBlock(): CorruptedBlockTarget {
  return {
    shattered: false,
    shatter() {
      if (this.shattered) return false;
      this.shattered = true;
      return true;
    },
  };
}

describe('DashState', () => {
  const cfg = { durationMs: 150, cooldownMs: 850, iFrameMs: 150 };

  it('transitions through active dash, i-frames, and cooldown timing', () => {
    const dash = new DashState();
    expect(dash.isReady).toBe(true);
    expect(dash.canDash(true)).toBe(true);

    expect(dash.tryStart(true, cfg)).toBe(true);
    expect(dash.isDashing).toBe(true);
    expect(dash.hasIFrames).toBe(true);
    expect(dash.isReady).toBe(false);

    // Mid-dash
    const mid = dash.tick(100, true);
    expect(mid.dashJustEnded).toBe(false);
    expect(mid.cooldownJustFinished).toBe(false);
    expect(dash.isDashing).toBe(true);
    expect(dash.hasIFrames).toBe(true);

    // Dash ends at 150ms, cooldown still has 700ms remaining
    const end = dash.tick(50, true);
    expect(end.dashJustEnded).toBe(true);
    expect(end.cooldownJustFinished).toBe(false);
    expect(dash.isDashing).toBe(false);
    expect(dash.hasIFrames).toBe(false);
    expect(dash.canDash(true)).toBe(false);

    // Finish cooldown
    const ready = dash.tick(700, true);
    expect(ready.cooldownJustFinished).toBe(true);
    expect(dash.isReady).toBe(true);
    expect(dash.canDash(true)).toBe(true);
  });

  it('enforces 1 air-dash limit and resets when touching ground', () => {
    const dash = new DashState();

    // Start 1st air dash
    expect(dash.tryStart(false, cfg)).toBe(true);
    expect(dash.airDashUsed).toBe(true);

    // Finish both dash and cooldown while still airborne
    dash.tick(150, false);
    dash.tick(850, false);

    // Cooldown is 0, but still airborne -> cannot dash again
    expect(dash.cooldownRemainingMs).toBe(0);
    expect(dash.canDash(false)).toBe(false);
    expect(dash.tryStart(false, cfg)).toBe(false);

    // Touching ground restores air-dash charge
    dash.tick(16, true);
    expect(dash.airDashUsed).toBe(false);
    expect(dash.canDash(false)).toBe(true);
  });

  it('refreshes air-dash and cooldown immediately on refreshAirDash()', () => {
    const dash = new DashState();
    expect(dash.tryStart(false, cfg)).toBe(true);
    dash.tick(150, false);
    expect(dash.canDash(false)).toBe(false);

    dash.refreshAirDash();
    expect(dash.airDashUsed).toBe(false);
    expect(dash.cooldownRemainingMs).toBe(0);
    expect(dash.canDash(false)).toBe(true);
  });
});

describe('CorruptedBlock shatter logic', () => {
  it('acts as a solid barrier when the player is not dashing', () => {
    const block = makeBlock();
    const res = resolveCorruptedBlockHit(block, false);

    expect(res).toEqual({ shatteredNow: false, blockPlayer: true });
    expect(block.shattered).toBe(false);
  });

  it('shatters and lets the player pass through when Glitch Dashing', () => {
    const block = makeBlock();
    const res = resolveCorruptedBlockHit(block, true);

    expect(res).toEqual({ shatteredNow: true, blockPlayer: false });
    expect(block.shattered).toBe(true);

    // Subsequent hits on an already shattered block do not re-trigger or block
    expect(resolveCorruptedBlockHit(block, false)).toEqual({
      shatteredNow: false,
      blockPlayer: false,
    });
  });

  it('shatters multiple blocks in sequence while dash remains active', () => {
    const dash = new DashState();
    expect(dash.tryStart(false, { durationMs: 150, cooldownMs: 850, iFrameMs: 150 })).toBe(true);

    const topBlock = makeBlock();
    const bottomBlock = makeBlock();

    const hitTop = resolveCorruptedBlockHit(topBlock, dash.isDashing);
    expect(hitTop).toEqual({ shatteredNow: true, blockPlayer: false });
    dash.refreshAirDash();

    // Dash stays active for the burst window so the second block of a 2-tile wall also shatters
    expect(dash.isDashing).toBe(true);
    const hitBottom = resolveCorruptedBlockHit(bottomBlock, dash.isDashing);
    expect(hitBottom).toEqual({ shatteredNow: true, blockPlayer: false });
  });

  it('accepts corrupted tile kind and corrupted.block object in level schema', () => {
    const { errors } = validateLevel({
      id: '1-test',
      world: 1,
      name: 'Corrupted Test',
      playerStart: { x: 1, y: 1 },
      legend: { '#': 'solid', C: 'corrupted' },
      map: ['#####', '#.C.#', '#####'],
      objects: [
        { type: 'corrupted.block', x: 2, y: 1 },
        { type: 'goal', x: 3, y: 1 },
      ],
    });
    expect(errors).toEqual([]);
  });
});
