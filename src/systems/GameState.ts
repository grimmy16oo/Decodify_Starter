import { bus } from '@/core/EventBus';
import { dialogueManager } from '@/systems/DialogueManager';
import type { TilePoint, TvaZoneId } from '@/types';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  currentLevelId = '';
  private levelEntryCoins = 0;
  private levelEntryScore = 0;
  tutorialCompleted = false;
  tvaCrystals: string[] = [];
  tvaSwitches: string[] = [];
  tvaRespawnPoint: (TilePoint & { zone: TvaZoneId }) | null = null;

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelEntryCoins = 0;
    this.levelEntryScore = 0;
    this.currentLevelId = '';
    this.tutorialCompleted = false;
    this.clearTvaProgress();
    dialogueManager.reset();
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string): void {
    if (this.currentLevelId !== levelId) {
      this.clearTvaProgress();
      this.levelEntryCoins = this.coins;
      this.levelEntryScore = this.score;
    }
    this.currentLevelId = levelId;
    this.levelCoins = 0;
  }

  /** Manual level restart (`R` / Pause -> Restart): roll back this level's score & coins. */
  restartCurrentLevel(): void {
    this.coins = this.levelEntryCoins;
    this.score = this.levelEntryScore;
    this.levelCoins = 0;
    this.clearTvaProgress();
  }

  saveTvaCheckpoint(
    crystals: readonly string[],
    switches: readonly string[],
    respawn: TilePoint & { zone: TvaZoneId },
  ): void {
    this.tvaCrystals = [...crystals];
    this.tvaSwitches = [...switches];
    this.tvaRespawnPoint = { ...respawn };
  }

  consumeTvaRespawn(): (TilePoint & { zone: TvaZoneId }) | null {
    const pt = this.tvaRespawnPoint;
    this.tvaRespawnPoint = null;
    return pt;
  }

  clearTvaProgress(): void {
    this.tvaCrystals = [];
    this.tvaSwitches = [];
    this.tvaRespawnPoint = null;
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.levelEntryCoins = 0;
    this.levelEntryScore = 0;
    this.currentLevelId = '';
    this.tutorialCompleted = false;
    this.clearTvaProgress();
    dialogueManager.reset();
  }
}

export const gameState = new GameState();
