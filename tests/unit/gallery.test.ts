import { describe, expect, it } from 'vitest';
import { DimensionState, zoneBoundsFor } from '@/systems/DimensionState';

describe('DimensionState', () => {
  it('toggles dimensions, badges, and entity active state', () => {
    const state = new DimensionState(4);
    expect(state.currentDimension).toBe('MAIN_HALL');
    expect(state.badge).toBe('[GALLERY HALL]');

    expect(state.isEntityActive('MAIN_HALL')).toBe(true);
    expect(state.isEntityActive('STARRY_NIGHT')).toBe(false);
    expect(state.isEntityActive('GOLDEN_AUTUMN')).toBe(false);

    expect(state.setDimension('STARRY_NIGHT')).toBe(true);
    expect(state.setDimension('STARRY_NIGHT')).toBe(false);
    expect(state.badge).toBe('[STARLIT CANVAS]');
    expect(state.isEntityActive('STARRY_NIGHT')).toBe(true);
    expect(state.isEntityActive('MAIN_HALL')).toBe(false);

    expect(state.setDimension('GOLDEN_AUTUMN')).toBe(true);
    expect(state.badge).toBe('[GOLDEN AUTUMN]');
    expect(state.isEntityActive('GOLDEN_AUTUMN')).toBe(true);
  });

  it('counts canvas pieces uniquely up to 4/4 and restores masterpiece only in MAIN_HALL', () => {
    const state = new DimensionState(4);

    state.setDimension('STARRY_NIGHT');
    expect(state.collectPiece('starry-1', 'STARRY_NIGHT')).toEqual({
      collectedNow: true,
      count: 1,
      total: 4,
      allCollected: false,
    });
    // Duplicate collection is ignored
    expect(state.collectPiece('starry-1', 'STARRY_NIGHT')).toEqual({
      collectedNow: false,
      count: 1,
      total: 4,
      allCollected: false,
    });
    state.collectPiece('starry-2', 'STARRY_NIGHT');

    state.setDimension('GOLDEN_AUTUMN');
    state.collectPiece('autumn-1', 'GOLDEN_AUTUMN');
    const finalPiece = state.collectPiece('autumn-2', 'GOLDEN_AUTUMN');
    expect(finalPiece).toEqual({
      collectedNow: true,
      count: 4,
      total: 4,
      allCollected: true,
    });

    // Cannot restore while still inside a painting
    expect(state.tryRestoreMasterpiece()).toBe(false);

    // Returning to Main Hall restores the masterpiece once
    state.setDimension('MAIN_HALL');
    expect(state.tryRestoreMasterpiece()).toBe(true);
    expect(state.masterpieceRestored).toBe(true);
    expect(state.tryRestoreMasterpiece()).toBe(false);
  });

  it('generates Ghost Curator offline fallback hints reflecting remaining paintings', () => {
    const state = new DimensionState(4);
    expect(state.remainingByDimension()).toEqual({ starry: 2, autumn: 2 });

    const initialHints = state.buildCuratorHints();
    expect(initialHints.fallbackLines.join(' ')).toContain('Starlit Canvas');
    expect(initialHints.fallbackLines.join(' ')).toContain('Golden Autumn');

    state.collectPiece('starry-1', 'STARRY_NIGHT');
    state.collectPiece('starry-2', 'STARRY_NIGHT');
    expect(state.remainingByDimension()).toEqual({ starry: 0, autumn: 2 });
    const autumnOnly = state.buildCuratorHints();
    expect(autumnOnly.fallbackLines.join(' ')).not.toContain('Starlit Canvas');
    expect(autumnOnly.fallbackLines.join(' ')).toContain('Golden Autumn');

    state.collectPiece('autumn-1', 'GOLDEN_AUTUMN');
    state.collectPiece('autumn-2', 'GOLDEN_AUTUMN');
    const restoredHint = state.buildCuratorHints();
    expect(restoredHint.fallbackLines.join(' ')).toContain('Easel');
  });

  it('computes non-overlapping spatial zone bounds for all 3 zones', () => {
    const hall = zoneBoundsFor('MAIN_HALL');
    const starry = zoneBoundsFor('STARRY_NIGHT');
    const autumn = zoneBoundsFor('GOLDEN_AUTUMN');

    expect(hall.minX).toBe(0);
    expect(hall.minX + hall.width).toBeLessThan(starry.minX);
    expect(starry.minX + starry.width).toBeLessThan(autumn.minX);
  });
});
