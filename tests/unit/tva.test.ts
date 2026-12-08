import { describe, expect, it } from 'vitest';
import { gameState } from '@/systems/GameState';
import {
  TvaMissionState,
  evaluateLaserState,
  tvaRespawnPointForDeathZone,
  tvaZoneForCol,
  tvaZoneTitle,
} from '@/systems/TvaSystems';

describe('TvaMissionState', () => {
  it('tracks unique Time Crystals up to 3/3 and updates dynamic HUD objectives', () => {
    const mission = new TvaMissionState(3, 2, 850);

    expect(mission.crystalCount).toBe(0);
    expect(mission.switchCount).toBe(0);
    expect(mission.portalState).toBe('LOCKED');
    expect(mission.objectiveText).toBe('COLLECT 3 TIME CRYSTALS');

    expect(mission.collectCrystal('crystal-1')).toEqual({
      collectedNow: true,
      count: 1,
      total: 3,
      allCollected: false,
    });
    // Duplicate pickup prevention
    expect(mission.collectCrystal('crystal-1')).toEqual({
      collectedNow: false,
      count: 1,
      total: 3,
      allCollected: false,
    });

    mission.collectCrystal('crystal-2');
    const third = mission.collectCrystal('crystal-3');
    expect(third.allCollected).toBe(true);
    expect(mission.objectiveText).toBe('ACTIVATE BOTH CONTROL SWITCHES');
    expect(mission.portalState).toBe('LOCKED');
  });

  it('activates single-use switches and unlocks Moving Platforms (1) + Exit Portal (2)', () => {
    const mission = new TvaMissionState(3, 2, 850);
    mission.collectCrystal('c1');
    mission.collectCrystal('c2');
    mission.collectCrystal('c3');

    const sw1 = mission.activateSwitch('1');
    expect(sw1).toEqual({
      activatedNow: true,
      count: 1,
      total: 2,
      allActivated: false,
      platformUnlocked: true,
      portalSwitchActive: false,
    });
    // Single-use activation guard
    expect(mission.activateSwitch('1').activatedNow).toBe(false);
    expect(mission.portalState).toBe('LOCKED');

    const sw2 = mission.activateSwitch('2');
    expect(sw2.allActivated).toBe(true);
    expect(sw2.portalSwitchActive).toBe(true);
    expect(mission.objectiveText).toBe('REACH THE TEMPORAL EXIT');
    expect(mission.portalState).toBe('ACTIVATING');

    // Portal stays ACTIVATING until the surge completes, then becomes ACTIVE
    expect(mission.step(400).portalJustActivated).toBe(false);
    expect(mission.portalState).toBe('ACTIVATING');

    expect(mission.step(500).portalJustActivated).toBe(true);
    expect(mission.portalState).toBe('ACTIVE');
  });

  it('requires BOTH 3/3 crystals and 2/2 switches before opening exit regardless of order', () => {
    const mission = new TvaMissionState(3, 2, 850);
    mission.activateSwitch('1');
    mission.activateSwitch('2');
    expect(mission.portalState).toBe('LOCKED');
    expect(mission.objectiveText).toBe('COLLECT 3 TIME CRYSTALS');

    mission.collectCrystal('c1');
    mission.collectCrystal('c2');
    expect(mission.portalState).toBe('LOCKED');

    mission.collectCrystal('c3');
    expect(mission.portalState).toBe('ACTIVATING');
  });

  it('maps facility columns to the 4 Chrono Vault zone titles cleanly', () => {
    expect(tvaZoneTitle(tvaZoneForCol(5))).toContain('RECEPTION');
    expect(tvaZoneTitle(tvaZoneForCol(45))).toContain('SECURITY');
    expect(tvaZoneTitle(tvaZoneForCol(85))).toContain('CONTROL ROOM');
    expect(tvaZoneTitle(tvaZoneForCol(130))).toContain('ESCAPE');
  });

  it('routes death checkpoints to the previous zone while preserving crystal/switch progress', () => {
    expect(tvaRespawnPointForDeathZone(1).zone).toBe(1);
    expect(tvaRespawnPointForDeathZone(2).zone).toBe(1);
    expect(tvaRespawnPointForDeathZone(3).zone).toBe(2);
    expect(tvaRespawnPointForDeathZone(4).zone).toBe(3);

    const mission = new TvaMissionState(3, 2, 850);
    mission.restoreProgress(['crystal-1', 'crystal-2'], ['1']);
    expect(mission.crystalCount).toBe(2);
    expect(mission.switchCount).toBe(1);
    expect(mission.platformUnlocked).toBe(true);
    expect(mission.portalState).toBe('LOCKED');

    gameState.startRun('level-4');
    gameState.saveTvaCheckpoint(mission.crystalIds, mission.switchIds, tvaRespawnPointForDeathZone(3));
    const respawn = gameState.consumeTvaRespawn();
    expect(respawn?.zone).toBe(2);
    expect(gameState.tvaCrystals).toEqual(['crystal-1', 'crystal-2']);
    expect(gameState.tvaSwitches).toEqual(['1']);
    gameState.clearTvaProgress();
    expect(gameState.tvaCrystals).toEqual([]);
  });
});

describe('evaluateLaserState', () => {
  it('cycles cleanly INACTIVE -> WARNING -> ACTIVE with phase transition flags', () => {
    const cfg = { inactiveMs: 1500, warningMs: 850, activeMs: 1200, offsetMs: 0 };

    const s0 = evaluateLaserState(200, 'INACTIVE', cfg);
    expect(s0.state).toBe('INACTIVE');
    expect(s0.justEnteredWarning).toBe(false);

    const sWarn = evaluateLaserState(1600, s0.state, cfg);
    expect(sWarn.state).toBe('WARNING');
    expect(sWarn.justEnteredWarning).toBe(true);
    expect(sWarn.justFired).toBe(false);

    const sFire = evaluateLaserState(2500, sWarn.state, cfg);
    expect(sFire.state).toBe('ACTIVE');
    expect(sFire.justFired).toBe(true);

    // Wraps cleanly back to INACTIVE on the next cycle
    const sNext = evaluateLaserState(3600, sFire.state, cfg);
    expect(sNext.state).toBe('INACTIVE');
  });

  it('respects configurable stagger offsetMs', () => {
    const cfg = { inactiveMs: 1000, warningMs: 500, activeMs: 1000, offsetMs: 1600 };
    expect(evaluateLaserState(0, undefined, cfg).state).toBe('ACTIVE');
  });
});
