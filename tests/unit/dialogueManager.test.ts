import { describe, expect, it, vi } from 'vitest';
import { DialogueManager, type CipherLine, type DeathCause } from '@/systems/DialogueManager';

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('DialogueManager', () => {
  it('selects cause-specific fallback dialogue for enemy, hazard, pit, and laser deaths', () => {
    let time = 10_000;
    const emitted: CipherLine[] = [];
    const manager = new DialogueManager({
      askFn: vi.fn().mockResolvedValue(null),
      emitFn: (line) => emitted.push(line),
      now: () => time,
    });

    const causes: Array<{ cause: DeathCause; keyword: RegExp }> = [
      { cause: 'enemy', keyword: /stomp|head|jump/i },
      { cause: 'hazard', keyword: /sharp|hazard/i },
      { cause: 'pit', keyword: /void|gap|jump/i },
      { cause: 'laser', keyword: /laser|beam|red/i },
    ];

    for (const { cause, keyword } of causes) {
      time += 20_000;
      manager.resetLevelStruggle();
      const line = manager.onPlayerDeath({
        levelId: '1-2',
        levelName: 'The Toolkit',
        cause,
        livesRemaining: 2,
        willRestart: false,
      });
      expect(line).not.toBeNull();
      expect(line!.text).toMatch(keyword);
    }

    expect(emitted).toHaveLength(4);
  });

  it('keeps fallback dialogue immediately when Gemini returns null, rejects, or times out', async () => {
    const emitted: CipherLine[] = [];
    let rejectFn!: (err: Error) => void;
    const askFn = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockImplementationOnce(
        () =>
          new Promise<string | null>((_resolve, reject) => {
            rejectFn = reject;
          }),
      );

    let time = 0;
    const manager = new DialogueManager({
      askFn,
      emitFn: (line) => emitted.push(line),
      now: () => time,
    });

    const first = manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'enemy',
      livesRemaining: 2,
      willRestart: false,
    });
    expect(first).not.toBeNull();
    expect(emitted).toHaveLength(1);
    await flushPromises();
    expect(emitted).toHaveLength(1);

    time += 15_000;
    const second = manager.onPlayerDeath({
      levelId: '1-2',
      levelName: 'The Toolkit',
      cause: 'hazard',
      livesRemaining: 0,
      willRestart: false,
    });
    expect(second).not.toBeNull();
    const fallbackResult = manager.getResultLine();
    expect(fallbackResult?.text).toBe(second?.text);

    rejectFn(new Error('timeout'));
    await flushPromises();
    expect(manager.getResultLine()?.text).toBe(fallbackResult?.text);
  });

  it('enforces the 12-second cooldown between Gemini requests while still giving fallbacks', async () => {
    let time = 1000;
    const askFn = vi.fn().mockResolvedValue('Try jumping before the spikes next time.');
    const emitted: CipherLine[] = [];
    const manager = new DialogueManager({
      askFn,
      emitFn: (line) => emitted.push(line),
      cooldownMs: 12_000,
      now: () => time,
    });

    manager.onPlayerDeath({
      levelId: '1-2',
      levelName: 'The Toolkit',
      cause: 'enemy',
      livesRemaining: 2,
      willRestart: false,
    });
    expect(askFn).toHaveBeenCalledTimes(1);
    await flushPromises();

    // 5s later (inside 12s cooldown): fallback emits, no new API call
    time += 5_000;
    const duringCooldown = manager.onPlayerDeath({
      levelId: '1-2',
      levelName: 'The Toolkit',
      cause: 'hazard',
      livesRemaining: 1,
      willRestart: true,
    });
    expect(duringCooldown).not.toBeNull();
    expect(askFn).toHaveBeenCalledTimes(1);

    // 12s after first call: next API call is allowed
    time += 7_000;
    manager.onPlayerDeath({
      levelId: '1-2',
      levelName: 'The Toolkit',
      cause: 'pit',
      livesRemaining: 0,
      willRestart: false,
    });
    expect(askFn).toHaveBeenCalledTimes(2);
  });

  it('prevents duplicate triggers for the same death event', () => {
    let time = 5000;
    const askFn = vi.fn().mockResolvedValue('Watch your step.');
    const emitted: CipherLine[] = [];
    const manager = new DialogueManager({
      askFn,
      emitFn: (line) => emitted.push(line),
      now: () => time,
    });

    const first = manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'pit',
      livesRemaining: 2,
      willRestart: true,
    });
    time += 200;
    const duplicate = manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'pit',
      livesRemaining: 2,
      willRestart: true,
    });

    expect(first).not.toBeNull();
    expect(duplicate).toBeNull();
    expect(askFn).toHaveBeenCalledTimes(1);
  });

  it('preserves pending respawn dialogue across GameScene restart and prevents duplicate display', async () => {
    let resolveAi!: (val: string | null) => void;
    const askFn = vi.fn().mockImplementation(
      () =>
        new Promise<string | null>((resolve) => {
          resolveAi = resolve;
        }),
    );
    const emitted: CipherLine[] = [];
    const manager = new DialogueManager({
      askFn,
      emitFn: (line) => emitted.push(line),
      now: () => 50_000,
    });

    // Death triggers restart -> stored in pendingHudLine, not emitted yet
    const entry = manager.onPlayerDeath({
      levelId: '1-2',
      levelName: 'The Toolkit',
      cause: 'hazard',
      livesRemaining: 2,
      willRestart: true,
    });
    expect(entry).not.toBeNull();
    expect(emitted).toHaveLength(0);

    // Case 1: HudScene boots after restart and consumes pending fallback once
    const consumed = manager.consumePendingHudLine();
    expect(consumed).toEqual(entry);
    expect(manager.consumePendingHudLine()).toBeNull();

    // Case 2: Gemini finishes after HudScene already consumed pending -> emits in-place update for same epoch
    resolveAi('"Try holding Space longer over those spikes—you almost had it!"');
    await flushPromises();
    expect(emitted).toEqual([
      {
        text: 'Try holding Space longer over those spikes—you almost had it!',
        epoch: entry!.epoch,
        target: 'hud',
      },
    ]);
  });

  it('updates pending respawn line before restart if Gemini resolves quickly, and ignores stale replies after reset', async () => {
    let resolveFirst!: (val: string | null) => void;
    let resolveSecond!: (val: string | null) => void;
    const askFn = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<string | null>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<string | null>((resolve) => {
            resolveSecond = resolve;
          }),
      );

    let time = 10_000;
    const emitted: CipherLine[] = [];
    const manager = new DialogueManager({
      askFn,
      emitFn: (line) => emitted.push(line),
      now: () => time,
    });

    // Quick resolution before HudScene consumes pending
    manager.onPlayerDeath({
      levelId: '1-2',
      levelName: 'The Toolkit',
      cause: 'pit',
      livesRemaining: 2,
      willRestart: true,
    });
    resolveFirst('Watch the edge next time—the gap is not going anywhere.');
    await flushPromises();
    expect(manager.consumePendingHudLine()?.text).toBe(
      'Watch the edge next time—the gap is not going anywhere.',
    );

    // Late response after reset() must be ignored
    time += 20_000;
    manager.onPlayerDeath({
      levelId: 'level-4',
      levelName: 'The Chrono Vault',
      cause: 'laser',
      livesRemaining: 0,
      willRestart: false,
    });
    manager.reset();
    resolveSecond('Stale reply from previous run');
    await flushPromises();
    expect(manager.getResultLine()).toBeNull();
    expect(emitted).toHaveLength(0);
  });

  it('sanitizes and caps Gemini output to at most 14 words', async () => {
    const askFn = vi
      .fn()
      .mockResolvedValue(
        '- "One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen"',
      );
    const emitted: CipherLine[] = [];
    const manager = new DialogueManager({
      askFn,
      emitFn: (line) => emitted.push(line),
      now: () => 20_000,
    });

    manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'enemy',
      livesRemaining: 2,
      willRestart: false,
    });
    await flushPromises();

    expect(emitted).toHaveLength(2);
    expect(emitted[1].text.split(' ')).toHaveLength(14);
    expect(emitted[1].text).toBe(
      'One two three four five six seven eight nine ten eleven twelve thirteen fourteen',
    );
  });

  it('triggers Cipher reactions only at first, 50%, and 100% collectible milestones', async () => {
    let time = 10_000;
    const askFn = vi.fn().mockResolvedValue('Halfway already? You might actually survive this.');
    const emitted: CipherLine[] = [];
    const manager = new DialogueManager({
      askFn,
      emitFn: (line) => emitted.push(line),
      cooldownMs: 12_000,
      now: () => time,
    });

    // 6-coin level: milestones at 1 (first), 3 (half), 6 (all)
    expect(
      manager.onCollectibleMilestone({
        levelId: '1-1',
        levelName: 'First Steps',
        kind: 'coins',
        count: 1,
        total: 6,
      })?.text,
    ).toMatch(/shiny/i);
    await flushPromises();
    expect(askFn).toHaveBeenCalledTimes(1);

    // Pickup #2 is NOT a milestone -> null, no emit, no API call
    time += 2_000;
    expect(
      manager.onCollectibleMilestone({
        levelId: '1-1',
        levelName: 'First Steps',
        kind: 'coins',
        count: 2,
        total: 6,
      }),
    ).toBeNull();
    expect(askFn).toHaveBeenCalledTimes(1);

    // Pickup #3 (50%) inside 12s cooldown -> fallback emitted, no extra API call
    time += 2_000;
    const half = manager.onCollectibleMilestone({
      levelId: '1-1',
      levelName: 'First Steps',
      kind: 'coins',
      count: 3,
      total: 6,
    });
    expect(half?.text).toMatch(/halfway/i);
    expect(askFn).toHaveBeenCalledTimes(1);

    // Pickups #4 and #5 are ignored
    expect(
      manager.onCollectibleMilestone({
        levelId: '1-1',
        levelName: 'First Steps',
        kind: 'coins',
        count: 4,
        total: 6,
      }),
    ).toBeNull();
    expect(
      manager.onCollectibleMilestone({
        levelId: '1-1',
        levelName: 'First Steps',
        kind: 'coins',
        count: 5,
        total: 6,
      }),
    ).toBeNull();

    // Pickup #6 (100%) after cooldown -> emits fallback and updates via Gemini with same epoch
    time += 15_000;
    const all = manager.onCollectibleMilestone({
      levelId: '1-1',
      levelName: 'First Steps',
      kind: 'coins',
      count: 6,
      total: 6,
    });
    expect(all?.text).toMatch(/every last coin/i);
    await flushPromises();
    expect(askFn).toHaveBeenCalledTimes(2);
    expect(emitted[emitted.length - 1]).toEqual({
      text: 'Halfway already? You might actually survive this.',
      epoch: all!.epoch,
      target: 'hud',
    });
  });

  it('prevents duplicate collectible milestone reactions and handles canvas/crystal fallbacks on failure', async () => {
    let time = 10_000;
    const askFn = vi.fn().mockResolvedValue(null);
    const emitted: CipherLine[] = [];
    const manager = new DialogueManager({
      askFn,
      emitFn: (line) => emitted.push(line),
      cooldownMs: 12_000,
      now: () => time,
    });

    const c1 = manager.onCollectibleMilestone({
      levelId: 'level-3',
      levelName: 'The Living Gallery',
      kind: 'canvas',
      count: 1,
      total: 4,
    });
    expect(c1?.text).toMatch(/canvas fragment/i);
    await flushPromises();

    // Re-collecting count=1 in same level (e.g. after respawn) does not re-trigger
    time += 20_000;
    expect(
      manager.onCollectibleMilestone({
        levelId: 'level-3',
        levelName: 'The Living Gallery',
        kind: 'canvas',
        count: 1,
        total: 4,
      }),
    ).toBeNull();
    expect(askFn).toHaveBeenCalledTimes(1);

    // Crystal milestones (1/3, 2/3, 3/3)
    const cr1 = manager.onCollectibleMilestone({
      levelId: 'level-4',
      levelName: 'The Chrono Vault',
      kind: 'crystal',
      count: 1,
      total: 3,
    });
    expect(cr1?.text).toMatch(/time crystal/i);
    time += 15_000;
    const cr2 = manager.onCollectibleMilestone({
      levelId: 'level-4',
      levelName: 'The Chrono Vault',
      kind: 'crystal',
      count: 2,
      total: 3,
    });
    expect(cr2?.text).toMatch(/two crystals/i);
    const cr3 = manager.onCollectibleMilestone({
      levelId: 'level-4',
      levelName: 'The Chrono Vault',
      kind: 'crystal',
      count: 3,
      total: 3,
    });
    expect(cr3?.text).toMatch(/all three crystals/i);
  });

  it('triggers subtle hint on 2nd consecutive death, direct hint on 3rd, and resets on completion/reset', async () => {
    let time = 10_000;
    const askFn = vi
      .fn()
      .mockResolvedValue(null)
      .mockResolvedValueOnce('First death quip.')
      .mockResolvedValueOnce('Subtle AI hint for second death.')
      .mockResolvedValueOnce(null); // 3rd death tests fallback when Gemini fails
    const emitted: CipherLine[] = [];
    const manager = new DialogueManager({
      askFn,
      emitFn: (line) => emitted.push(line),
      cooldownMs: 12_000,
      now: () => time,
    });

    // 1st death -> normal reaction, NOT a struggle hint
    const d1 = manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'enemy',
      livesRemaining: 3,
      willRestart: false,
    });
    expect(d1?.text).toMatch(/stomp|head|jump/i);
    expect(askFn.mock.calls[0][0]).not.toMatch(/consecutive times/i);
    await flushPromises();

    // 2nd consecutive death -> subtle hint (context includes levelId and death count 2)
    time += 15_000;
    const d2 = manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'pit',
      livesRemaining: 2,
      willRestart: true,
    });
    expect(d2?.text).toMatch(/slow down near ledges/i);
    expect(askFn.mock.calls[1][0]).toMatch(/2 consecutive times.*1-1/i);
    expect(askFn.mock.calls[1][0]).toMatch(/subtle/i);
    await flushPromises();
    expect(manager.consumePendingHudLine()?.text).toBe('Subtle AI hint for second death.');

    // 3rd consecutive death -> direct hint fallback when Gemini returns null
    time += 15_000;
    const d3 = manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'hazard',
      livesRemaining: 1,
      willRestart: true,
    });
    expect(d3?.text).toMatch(/stomp walkers from above/i);
    expect(askFn.mock.calls[2][0]).toMatch(/3 consecutive times.*1-1/i);
    expect(askFn.mock.calls[2][0]).toMatch(/direct/i);
    await flushPromises();
    expect(manager.consumePendingHudLine()?.text).toBe(d3!.text);

    // 4th death does not repeat milestone hint
    time += 15_000;
    const d4 = manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'enemy',
      livesRemaining: 0,
      willRestart: false,
    });
    expect(d4?.text).toMatch(/gravity|stomp|distance/i);

    // Completing level resets consecutive death counter so next death starts at #1 again
    manager.resetLevelStruggle();
    time += 15_000;
    const afterComplete = manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'pit',
      livesRemaining: 2,
      willRestart: true,
    });
    expect(afterComplete?.text).toMatch(/void|gap|jump/i);

    // reset() also resets consecutive death counter
    manager.reset();
    time += 15_000;
    const afterReset = manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'hazard',
      livesRemaining: 2,
      willRestart: true,
    });
    expect(afterReset?.text).toMatch(/sharp|hazard|bite/i);
  });

  it('generates level completion reactions with fallback, duplicate protection, struggle reset, and ResultScene targeting', async () => {
    let time = 30_000;
    const askFn = vi.fn().mockResolvedValue(null);
    const emitted: CipherLine[] = [];
    const manager = new DialogueManager({
      askFn,
      emitFn: (line) => emitted.push(line),
      cooldownMs: 12_000,
      now: () => time,
    });

    // Two deaths in 1-1 before completing it
    manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'enemy',
      livesRemaining: 2,
      willRestart: false,
    });
    await flushPromises();
    time += 15_000;
    manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'pit',
      livesRemaining: 1,
      willRestart: true,
    });
    await flushPromises();

    // Complete 1-1: resets struggle counter & prepares completion reaction
    time += 15_000;
    const entry = manager.onLevelComplete({
      levelId: '1-1',
      levelName: 'First Steps',
      coins: 12,
      score: 420,
      lives: 1,
    });
    await flushPromises();
    expect(entry).not.toBeNull();
    expect(manager.getResultLine()?.text).toBe(entry!.text);

    // Duplicate call for same completion is ignored
    time += 200;
    expect(
      manager.onLevelComplete({
        levelId: '1-1',
        levelName: 'First Steps',
        coins: 12,
        score: 420,
        lives: 1,
      }),
    ).toBeNull();

    // First death in 1-1 after completion starts back at death #1 (no struggle hint)
    time += 15_000;
    const nextRunDeath = manager.onPlayerDeath({
      levelId: '1-1',
      levelName: 'First Steps',
      cause: 'hazard',
      livesRemaining: 2,
      willRestart: true,
    });
    await flushPromises();
    expect(nextRunDeath?.text).toMatch(/sharp|hazard|bite/i);

    // Fresh completion reaction resolves via Gemini targeting 'result'
    manager.reset();
    time += 15_000;
    let resolveFresh!: (val: string | null) => void;
    askFn.mockImplementationOnce(
      () =>
        new Promise<string | null>((resolve) => {
          resolveFresh = resolve;
        }),
    );
    const fresh = manager.onLevelComplete({
      levelId: '1-2',
      levelName: 'The Toolkit',
      coins: 5,
      score: 150,
      lives: 3,
    });
    resolveFresh('Surprisingly graceful. Ready for the next sector?');
    await flushPromises();
    expect(manager.getResultLine()?.text).toBe('Surprisingly graceful. Ready for the next sector?');
    expect(emitted[emitted.length - 1]).toEqual({
      text: 'Surprisingly graceful. Ready for the next sector?',
      epoch: fresh!.epoch,
      target: 'result',
    });
  });
});
