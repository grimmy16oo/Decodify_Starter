export type GalleryDimension = 'MAIN_HALL' | 'STARRY_NIGHT' | 'GOLDEN_AUTUMN';

export interface ZoneBounds {
  minX: number;
  width: number;
}

export const DIMENSION_BADGES: Record<GalleryDimension, string> = {
  MAIN_HALL: '[GALLERY HALL]',
  STARRY_NIGHT: '[STARLIT CANVAS]',
  GOLDEN_AUTUMN: '[GOLDEN AUTUMN]',
};

/**
 * Spatial bounds for each of the 3 zones inside level3.json (tileSize = 32):
 *  - MAIN_HALL:     cols 0..37   (wall at 38..39)
 *  - STARRY_NIGHT:  cols 40..77  (wall at 78..79)
 *  - GOLDEN_AUTUMN: cols 80..119
 */
export function zoneBoundsFor(dimension: GalleryDimension, tileSize = 32): ZoneBounds {
  switch (dimension) {
    case 'MAIN_HALL':
      return { minX: 0, width: 38 * tileSize };
    case 'STARRY_NIGHT':
      return { minX: 40 * tileSize, width: 38 * tileSize };
    case 'GOLDEN_AUTUMN':
      return { minX: 80 * tileSize, width: 40 * tileSize };
  }
}

export interface PieceCollectResult {
  collectedNow: boolean;
  count: number;
  total: number;
  allCollected: boolean;
}

/**
 * Pure, framework-free state machine for Level 3 ("The Living Gallery").
 *
 * Tracks the active painting dimension, collected canvas pieces (0..4),
 * masterpiece restoration state, and dynamic Ghost Curator hints.
 */
export class DimensionState {
  currentDimension: GalleryDimension = 'MAIN_HALL';
  readonly totalPieces: number;
  readonly collectedIds = new Set<string>();
  readonly collectedDimensions = new Map<string, GalleryDimension>();
  masterpieceRestored = false;

  constructor(totalPieces = 4) {
    this.totalPieces = totalPieces;
  }

  get pieceCount(): number {
    return this.collectedIds.size;
  }

  get allCollected(): boolean {
    return this.collectedIds.size >= this.totalPieces;
  }

  get badge(): string {
    return DIMENSION_BADGES[this.currentDimension];
  }

  setDimension(next: GalleryDimension): boolean {
    if (this.currentDimension === next) return false;
    this.currentDimension = next;
    return true;
  }

  isEntityActive(entityDimension?: GalleryDimension): boolean {
    if (!entityDimension) return true;
    return entityDimension === this.currentDimension;
  }

  collectPiece(id: string, dimension: GalleryDimension = this.currentDimension): PieceCollectResult {
    if (this.collectedIds.has(id)) {
      return {
        collectedNow: false,
        count: this.pieceCount,
        total: this.totalPieces,
        allCollected: this.allCollected,
      };
    }

    this.collectedIds.add(id);
    this.collectedDimensions.set(id, dimension);
    return {
      collectedNow: true,
      count: this.pieceCount,
      total: this.totalPieces,
      allCollected: this.allCollected,
    };
  }

  tryRestoreMasterpiece(): boolean {
    if (this.masterpieceRestored) return false;
    if (!this.allCollected || this.currentDimension !== 'MAIN_HALL') return false;
    this.masterpieceRestored = true;
    return true;
  }

  remainingByDimension(): { starry: number; autumn: number } {
    let starryFound = 0;
    let autumnFound = 0;
    for (const dim of this.collectedDimensions.values()) {
      if (dim === 'STARRY_NIGHT') starryFound += 1;
      if (dim === 'GOLDEN_AUTUMN') autumnFound += 1;
    }
    return {
      starry: Math.max(0, 2 - starryFound),
      autumn: Math.max(0, 2 - autumnFound),
    };
  }

  buildCuratorHints(): { prompt: string; fallbackLines: string[] } {
    const { starry, autumn } = this.remainingByDimension();

    if (this.allCollected) {
      return {
        prompt:
          'You are Ghost Curator in Decodify. The player collected all 4/4 missing canvas pieces. Write 3 short poetic lines (max 12 words each) telling them the Unfinished Masterpiece Easel is ready to restore and unlock the gallery exit. No numbering or quotes.',
        fallbackLines: [
          'All four missing canvas fragments shine in your hands!',
          'Approach the Easel on the right to restore the Masterpiece.',
          'Once restored, step through the unlocked gallery exit.',
        ],
      };
    }

    const missingParts: string[] = [];
    if (starry > 0) missingParts.push(`${starry} piece(s) in Starry Night (left portal)`);
    if (autumn > 0) missingParts.push(`${autumn} piece(s) in Golden Autumn (right portal)`);
    const summary = missingParts.join(' and ');

    const fallbackLines: string[] = [
      `Greetings, restorer! ${this.pieceCount} of ${this.totalPieces} canvas pieces recovered.`,
    ];
    if (starry > 0) {
      fallbackLines.push(`Enter Portal 1 on the left for ${starry} Starlit Canvas fragment(s).`);
    }
    if (autumn > 0) {
      fallbackLines.push(`Enter Portal 2 on the right for ${autumn} Golden Autumn fragment(s).`);
    }

    return {
      prompt: `You are Ghost Curator in Decodify, a 2D platformer set in a living art gallery. Currently the player still needs ${summary}. Write 3 short mysterious helpful lines (max 12 words each) guiding them toward the remaining painting portal(s). No numbering or quotes.`,
      fallbackLines,
    };
  }
}
