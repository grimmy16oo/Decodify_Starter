import { describe, expect, it } from 'vitest';
import { gameState } from '@/systems/GameState';

describe('GameState restart rollback', () => {
  it('rolls back current-level coins and score on manual restart without wiping earlier levels', () => {
    gameState.startRun('1-1');
    gameState.addCoin();
    gameState.addCoin();
    gameState.addScore(100);
    expect(gameState.coins).toBe(2);
    expect(gameState.score).toBe(120);

    // Advance into 1-2 (levelEntryCoins = 2, levelEntryScore = 120)
    gameState.startLevel('1-2');
    gameState.addCoin();
    gameState.addScore(50);
    expect(gameState.coins).toBe(3);
    expect(gameState.score).toBe(180);

    // Manual restart resets only 1-2 pickups, keeping 1-1's totals intact
    gameState.restartCurrentLevel();
    expect(gameState.coins).toBe(2);
    expect(gameState.score).toBe(120);
    expect(gameState.levelCoins).toBe(0);

    gameState.reset();
  });

  it('clears Chrono Vault checkpoint progress on manual level-4 restart', () => {
    gameState.startRun('level-4');
    gameState.saveTvaCheckpoint(['crystal-1'], ['1'], { zone: 2, x: 47, y: 13 });
    gameState.addScore(250);

    gameState.restartCurrentLevel();
    expect(gameState.score).toBe(0);
    expect(gameState.tvaCrystals).toEqual([]);
    expect(gameState.tvaSwitches).toEqual([]);
    expect(gameState.tvaRespawnPoint).toBeNull();

    gameState.reset();
  });
});
