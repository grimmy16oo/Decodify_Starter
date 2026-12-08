import type { TvaPortalState, TvaZoneId } from '@/types';

export type LaserPhase = 'INACTIVE' | 'WARNING' | 'ACTIVE';

export interface LaserConfig {
  inactiveMs?: number;
  warningMs?: number;
  activeMs?: number;
  offsetMs?: number;
}

export interface LaserEvaluation {
  state: LaserPhase;
  justEnteredWarning: boolean;
  justFired: boolean;
  cycleMs: number;
  phaseMs: number;
}

/**
 * Evaluate a Temporal Laser Scanner's deterministic INACTIVE -> WARNING -> ACTIVE cycle.
 */
export function evaluateLaserState(
  elapsedMs: number,
  prevState?: LaserPhase,
  config: LaserConfig = {},
): LaserEvaluation {
  const inactiveMs = Math.max(100, config.inactiveMs ?? 1500);
  const warningMs = Math.max(100, config.warningMs ?? 850);
  const activeMs = Math.max(100, config.activeMs ?? 1300);
  const offsetMs = config.offsetMs ?? 0;

  const cycleMs = inactiveMs + warningMs + activeMs;
  const phaseMs = (((elapsedMs + offsetMs) % cycleMs) + cycleMs) % cycleMs;

  let state: LaserPhase;
  if (phaseMs < inactiveMs) {
    state = 'INACTIVE';
  } else if (phaseMs < inactiveMs + warningMs) {
    state = 'WARNING';
  } else {
    state = 'ACTIVE';
  }

  return {
    state,
    justEnteredWarning: prevState !== undefined && prevState !== 'WARNING' && state === 'WARNING',
    justFired: prevState !== undefined && prevState !== 'ACTIVE' && state === 'ACTIVE',
    cycleMs,
    phaseMs,
  };
}

export interface CrystalCollectResult {
  collectedNow: boolean;
  count: number;
  total: number;
  allCollected: boolean;
}

export interface SwitchActivateResult {
  activatedNow: boolean;
  count: number;
  total: number;
  allActivated: boolean;
  platformUnlocked: boolean;
  portalSwitchActive: boolean;
}

const TVA_ZONE_TITLES: Record<TvaZoneId, string> = {
  1: 'ZONE 1 · TVA RECEPTION',
  2: 'ZONE 2 · TEMPORAL SECURITY',
  3: 'ZONE 3 · TIME CONTROL ROOM',
  4: 'ZONE 4 · TEMPORAL ESCAPE',
};

/**
 * Pure framework-free mission tracker for Level 4 ("TVA: The Temporal Facility"):
 * - Tracks 3 unique Time Crystals (duplicate-safe)
 * - Tracks 2 single-use Control Switches ('1' unlocks moving platforms, '2' unlocks exit mechanism)
 * - Transitions Temporal Exit Portal cleanly: LOCKED -> ACTIVATING -> ACTIVE
 */
export class TvaMissionState {
  readonly totalCrystals: number;
  readonly totalSwitches: number;
  readonly activatingDurationMs: number;

  private readonly crystals = new Set<string>();
  private readonly switches = new Set<string>();
  private state: TvaPortalState = 'LOCKED';
  private activatingElapsedMs = 0;

  constructor(
    totalCrystals = 3,
    totalSwitches = 2,
    activatingDurationMs = 850,
  ) {
    this.totalCrystals = totalCrystals;
    this.totalSwitches = totalSwitches;
    this.activatingDurationMs = activatingDurationMs;
  }

  get crystalCount(): number {
    return this.crystals.size;
  }

  get switchCount(): number {
    return this.switches.size;
  }

  get crystalIds(): string[] {
    return [...this.crystals];
  }

  get switchIds(): string[] {
    return [...this.switches];
  }

  get allCrystalsCollected(): boolean {
    return this.crystals.size >= this.totalCrystals;
  }

  get allSwitchesActivated(): boolean {
    return this.switches.size >= this.totalSwitches;
  }

  get platformUnlocked(): boolean {
    return this.switches.has('1');
  }

  get portalSwitchActive(): boolean {
    return this.switches.has('2');
  }

  get objectivesComplete(): boolean {
    return this.allCrystalsCollected && this.allSwitchesActivated;
  }

  get portalState(): TvaPortalState {
    return this.state;
  }

  get objectiveText(): string {
    if (!this.allCrystalsCollected) {
      return 'COLLECT 3 TIME CRYSTALS';
    }
    if (!this.allSwitchesActivated) {
      return 'ACTIVATE BOTH CONTROL SWITCHES';
    }
    return 'REACH THE TEMPORAL EXIT';
  }

  hasCrystal(id: string): boolean {
    return this.crystals.has(id);
  }

  hasSwitch(id: string): boolean {
    return this.switches.has(id);
  }

  collectCrystal(crystalId: string): CrystalCollectResult {
    const collectedNow = !this.crystals.has(crystalId);
    if (collectedNow) {
      this.crystals.add(crystalId);
      this.checkUnlockTransition();
    }

    return {
      collectedNow,
      count: this.crystals.size,
      total: this.totalCrystals,
      allCollected: this.allCrystalsCollected,
    };
  }

  activateSwitch(switchId: string): SwitchActivateResult {
    const activatedNow = !this.switches.has(switchId);
    if (activatedNow) {
      this.switches.add(switchId);
      this.checkUnlockTransition();
    }

    return {
      activatedNow,
      count: this.switches.size,
      total: this.totalSwitches,
      allActivated: this.allSwitchesActivated,
      platformUnlocked: this.platformUnlocked,
      portalSwitchActive: this.portalSwitchActive,
    };
  }

  /** Advance portal activation surge (`ACTIVATING` -> `ACTIVE`). */
  step(deltaMs: number): { portalJustActivated: boolean } {
    if (this.state !== 'ACTIVATING') {
      return { portalJustActivated: false };
    }

    this.activatingElapsedMs += Math.max(0, deltaMs);
    if (this.activatingElapsedMs >= this.activatingDurationMs) {
      this.state = 'ACTIVE';
      return { portalJustActivated: true };
    }
    return { portalJustActivated: false };
  }

  /** Restore crystals & switches kept across death checkpoints without resetting objectives. */
  restoreProgress(crystalIds: readonly string[], switchIds: readonly string[]): void {
    crystalIds.forEach((id) => this.crystals.add(id));
    switchIds.forEach((id) => this.switches.add(id));
    if (this.objectivesComplete) {
      this.state = 'ACTIVE';
      this.activatingElapsedMs = this.activatingDurationMs;
    }
  }

  private checkUnlockTransition(): void {
    if (this.objectivesComplete && this.state === 'LOCKED') {
      this.state = 'ACTIVATING';
      this.activatingElapsedMs = 0;
    }
  }
}

export function tvaZoneForCol(col: number): TvaZoneId {
  if (col < 35) return 1;
  if (col < 74) return 2;
  if (col < 111) return 3;
  return 4;
}

export function tvaZoneTitle(zone: TvaZoneId): string {
  return TVA_ZONE_TITLES[zone];
}

export interface TvaRespawnPoint {
  zone: TvaZoneId;
  x: number;
  y: number;
}

/**
 * Zone fallback respawn rules when dying with lives remaining in Level 4:
 * - Die in Zone 1 -> start of Zone 1 (3, 13)
 * - Die in Zone 2 -> safe ledge in Zone 1 (25, 13)
 * - Die in Zone 3 -> safe platform in Zone 2 (47, 13)
 * - Die in Zone 4 -> safe entry of Zone 3 (75, 13)
 */
export function tvaRespawnPointForDeathZone(deathZone: TvaZoneId): TvaRespawnPoint {
  if (deathZone === 2) return { zone: 1, x: 25, y: 13 };
  if (deathZone === 3) return { zone: 2, x: 47, y: 13 };
  if (deathZone === 4) return { zone: 3, x: 75, y: 13 };
  return { zone: 1, x: 3, y: 13 };
}
