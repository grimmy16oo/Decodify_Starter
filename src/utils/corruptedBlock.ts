export interface CorruptedBlockTarget {
  shattered: boolean;
  shatter(): boolean;
}

export interface CorruptedBlockHitResult {
  shatteredNow: boolean;
  blockPlayer: boolean;
}

/**
 * Resolve a player collision with a CorruptedBlock.
 *
 * Returns `blockPlayer: true` when the player is not dashing (solid barrier),
 * or shatters the block and returns `blockPlayer: false` when Glitch Dashing.
 */
export function resolveCorruptedBlockHit(
  block: CorruptedBlockTarget,
  isPlayerDashing: boolean,
): CorruptedBlockHitResult {
  if (block.shattered) {
    return { shatteredNow: false, blockPlayer: false };
  }
  if (!isPlayerDashing) {
    return { shatteredNow: false, blockPlayer: true };
  }

  const shatteredNow = block.shatter();
  return { shatteredNow, blockPlayer: false };
}
