import { ask, type AskOptions } from '@/ai/client';
import { bus } from '@/core/EventBus';

export type DeathCause = 'enemy' | 'hazard' | 'pit' | 'laser';
export type StruggleTier = 'subtle' | 'direct';
export type CollectibleKind = 'coins' | 'canvas' | 'crystal';
export type CollectibleMilestone = 'first' | 'half' | 'all';

export interface DeathContext {
  levelId: string;
  levelName: string;
  cause: DeathCause;
  livesRemaining: number;
  willRestart: boolean;
}

export interface CollectibleContext {
  levelId: string;
  levelName: string;
  kind: CollectibleKind;
  count: number;
  total: number;
}

export interface LevelCompleteContext {
  levelId: string;
  levelName: string;
  coins: number;
  score: number;
  lives: number;
}

export interface CipherLine {
  text: string;
  epoch: number;
  target?: 'hud' | 'result';
}

export interface DialogueManagerOptions {
  askFn?: (prompt: string, options?: AskOptions) => Promise<string | null>;
  emitFn?: (payload: CipherLine) => void;
  cooldownMs?: number;
  dedupMs?: number;
  now?: () => number;
}

const DEFAULT_COOLDOWN_MS = 12_000;
const DEFAULT_DEDUP_MS = 1_000;
const MAX_WORDS = 14;

const CIPHER_SYSTEM_PROMPT =
  'You are Cipher, an AI companion in the 2D platformer Decodify. ' +
  'Personality: mysterious, intelligent, slightly sarcastic, occasionally humorous, and encouraging. ' +
  'Reply with exactly one short plain-text line of at most 14 words. ' +
  'No quotes, no markdown, no bullet points, no character label.';

const DEATH_FALLBACKS: Record<DeathCause, readonly string[]> = {
  enemy: [
    'Bold strategy walking into that. Try landing on its head next time.',
    'Gravity works in your favor if you stomp from above, just saying.',
    'Ouch. Keep your distance or jump over them—you have got this.',
  ],
  hazard: [
    'Sharp objects are warning signs, not landing pads. Aim a little higher.',
    'So close to clearing that hazard. Hold jump a beat longer next run.',
    'Note to self: hazards bite back. Stay sharp and try again.',
  ],
  pit: [
    'The void sends its regards. Aim for the solid ground next time.',
    'Short jump? Happens to everyone. Hold Space a touch longer.',
    'That gap looked smaller from up here. Dust off and leap again.',
  ],
  laser: [
    'Red means wait, not sprint. Watch the laser cycle before dashing through.',
    'Hotter than it looked, right? Time your move after the beam fades.',
    'Timing beats speed around temporal beams—take a breath and go again.',
  ],
};

const LEVEL_HINT_CONTEXT: Record<string, string> = {
  '1-1': 'meadow intro level with coins, pits, spikes, and walking enemies',
  '1-2': 'moving platforms, spring bounce pads, spikes, and patrolling walkers',
  'level-3': 'gallery hub with Starry Night and Golden Autumn portals, ink/knife hazards, and 4 canvas pieces',
  'level-4': 'Chrono Vault facility with timed red security lasers, hovering drones, switches, and time crystals',
};

const SUBTLE_HINTS: Record<string, string> = {
  '1-1': 'Slow down near ledges and enemies—hold Space longer for higher jumps.',
  '1-2': 'Watch the moving platform rhythm before leaping, and time springs cleanly.',
  'level-3': 'Take your time inside the paintings—dash past hazards and land safely.',
  'level-4': 'Pause before laser gates and watch their rhythm before moving through.',
};

const DIRECT_HINTS: Record<string, string> = {
  '1-1': 'Stomp walkers from above, hold Space for full jumps, or press Shift to dash.',
  '1-2': 'Wait on moving planks before jumping, and press Shift to dash across wide gaps.',
  'level-3': 'Hold Space for full height and press Shift to dash safely past gallery hazards.',
  'level-4': 'Wait until red lasers turn off, stomp drones from above, and dash gaps.',
};

const GENERIC_STRUGGLE_HINTS: Record<StruggleTier, string> = {
  subtle: 'Take a breath and watch the pattern ahead before your next jump.',
  direct: 'Hold Space for taller jumps, stomp enemies from above, and dash with Shift.',
};

const COLLECTIBLE_FALLBACKS: Record<CollectibleKind, Record<CollectibleMilestone, string>> = {
  coins: {
    first: 'Ooh, shiny. Do not spend it all in one dimension.',
    half: 'Halfway through the coin stash. Greed looks surprisingly good on you.',
    all: 'Every last coin collected. Completionist energy—I respect the hustle.',
  },
  canvas: {
    first: 'One canvas fragment secured. Three more before the gallery forgets itself.',
    half: 'Half the masterpiece recovered. Even Orion is starting to look hopeful.',
    all: 'All four fragments recovered. Go show that easel what you found.',
  },
  crystal: {
    first: 'One time crystal down. Try not to fracture the timeline carrying it.',
    half: 'Two crystals secured. One left before the facility gets nervous.',
    all: 'All three crystals yours. Now flip those switches and make your exit.',
  },
};

const COMPLETION_FALLBACKS: readonly string[] = [
  'Not bad. You survived that sector without breaking the timeline—mostly.',
  'Exit reached, dignity intact. Ready to see what awaits in the next sector?',
  'Well played. Even I am mildly impressed—do not let it go to your head.',
];

function sanitizeLine(raw: string | null): string | null {
  if (!raw) return null;
  const firstLine = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\d.\s]+/, '').trim())
    .find(Boolean);
  if (!firstLine) return null;

  const stripped = firstLine
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return null;

  const words = stripped.split(' ');
  return words.length > MAX_WORDS ? words.slice(0, MAX_WORDS).join(' ') : stripped;
}

function buildDeathPrompt(ctx: DeathContext): string {
  const outcome = ctx.livesRemaining <= 0 ? 'game over (final life lost)' : `${ctx.livesRemaining} life/lives left`;
  const causeText: Record<DeathCause, string> = {
    enemy: 'collided with an enemy',
    hazard: 'hit a spike or surface hazard',
    pit: 'fell into a bottomless pit',
    laser: 'got hit by an active security laser',
  };
  return (
    `The player just ${causeText[ctx.cause]} in level "${ctx.levelName}" (${ctx.levelId}) with ${outcome}. ` +
    'Give one witty reaction or quick tip (max 14 words).'
  );
}

function buildStrugglePrompt(
  ctx: DeathContext,
  consecutiveDeaths: number,
  tier: StruggleTier,
): string {
  const levelInfo = LEVEL_HINT_CONTEXT[ctx.levelId]
    ? ` (${LEVEL_HINT_CONTEXT[ctx.levelId]})`
    : '';
  const guidance =
    tier === 'subtle'
      ? 'Give one short, subtle gameplay hint without spoiling everything (max 14 words).'
      : 'Give one short, direct and practical gameplay hint to help them get past it (max 14 words).';
  return (
    `The player has died ${consecutiveDeaths} consecutive times in level "${ctx.levelName}" ` +
    `(levelId: ${ctx.levelId}${levelInfo}), most recently to ${ctx.cause}. ${guidance}`
  );
}

function resolveMilestone(count: number, total: number): CollectibleMilestone | null {
  if (count <= 0) return null;
  if (count === 1) return 'first';
  if (total > 1 && count >= total) return 'all';
  if (total > 2) {
    const halfway = Math.ceil(total / 2);
    if (halfway > 1 && halfway < total && count === halfway) return 'half';
  }
  return null;
}

function buildCollectiblePrompt(
  ctx: CollectibleContext,
  milestone: CollectibleMilestone,
): string {
  const itemLabel: Record<CollectibleKind, string> = {
    coins: 'coins',
    canvas: 'missing canvas pieces',
    crystal: 'time crystals',
  };
  const milestoneLabel: Record<CollectibleMilestone, string> = {
    first: 'just grabbed their first',
    half: 'reached halfway on',
    all: 'collected 100% of the',
  };
  const progress = ctx.total > 0 ? `${ctx.count}/${ctx.total}` : `${ctx.count}`;
  return (
    `The player ${milestoneLabel[milestone]} ${itemLabel[ctx.kind]} (${progress}) ` +
    `in level "${ctx.levelName}" (${ctx.levelId}). ` +
    'Give one short witty, encouraging comment (max 14 words).'
  );
}

function buildCompletionPrompt(ctx: LevelCompleteContext): string {
  return (
    `The player just completed level "${ctx.levelName}" (${ctx.levelId}) ` +
    `with ${ctx.coins} coins, score ${ctx.score}, and ${ctx.lives} life/lives remaining. ` +
    'Give one short, witty reaction congratulating or teasing them (max 14 words).'
  );
}

/**
 * Pure TypeScript coordinator for Cipher's reactive companion dialogue.
 *
 * Survives GameScene restarts so respawn lines display cleanly in HudScene
 * and Game Over lines update ResultScene without touching physics or state.
 */
export class DialogueManager {
  private readonly askFn: (prompt: string, options?: AskOptions) => Promise<string | null>;
  private readonly emitFn: (payload: CipherLine) => void;
  private readonly cooldownMs: number;
  private readonly dedupMs: number;
  private readonly now: () => number;

  private eventEpoch = 0;
  private pendingHudLine: CipherLine | null = null;
  private resultLine: CipherLine | null = null;
  private fallbackCursor: Record<DeathCause, number> = {
    enemy: 0,
    hazard: 0,
    pit: 0,
    laser: 0,
  };
  private completionFallbackCursor = 0;

  private lastDeathKey = '';
  private lastDeathAt = Number.NEGATIVE_INFINITY;
  private lastCompletionKey = '';
  private lastCompletionAt = Number.NEGATIVE_INFINITY;
  private activeLevelId = '';
  private consecutiveDeaths = 0;
  private triggeredStruggleMilestones = new Set<string>();
  private triggeredMilestones = new Set<string>();
  private lastAiRequestAt = Number.NEGATIVE_INFINITY;
  private inFlight = false;

  constructor(options: DialogueManagerOptions = {}) {
    this.askFn = options.askFn ?? ask;
    this.emitFn = options.emitFn ?? ((payload) => bus.emit('cipher:say', payload));
    this.cooldownMs = options.cooldownMs ?? DEFAULT_COOLDOWN_MS;
    this.dedupMs = options.dedupMs ?? DEFAULT_DEDUP_MS;
    this.now = options.now ?? (() => Date.now());
  }

  onPlayerDeath(ctx: DeathContext): CipherLine | null {
    const now = this.now();
    const deathKey = `${ctx.levelId}:${ctx.cause}:${ctx.livesRemaining}:${ctx.willRestart}`;
    if (this.lastDeathKey === deathKey && now - this.lastDeathAt < this.dedupMs) {
      return null;
    }
    this.lastDeathKey = deathKey;
    this.lastDeathAt = now;

    if (this.activeLevelId !== ctx.levelId) {
      this.activeLevelId = ctx.levelId;
      this.consecutiveDeaths = 0;
    }
    this.consecutiveDeaths += 1;
    const struggleTier = this.resolveStruggleTier(ctx.levelId, this.consecutiveDeaths);

    this.eventEpoch += 1;
    const epoch = this.eventEpoch;
    const fallbackText = struggleTier
      ? this.pickStruggleFallback(ctx.levelId, struggleTier)
      : this.pickFallback(ctx.cause);
    const entry: CipherLine = { text: fallbackText, epoch };

    if (ctx.livesRemaining <= 0) {
      this.resultLine = { ...entry };
      this.pendingHudLine = null;
    } else if (ctx.willRestart) {
      this.pendingHudLine = { ...entry };
      this.resultLine = null;
    } else {
      this.pendingHudLine = null;
      this.resultLine = null;
      this.emitFn({ ...entry, target: 'hud' });
    }

    const prompt = struggleTier
      ? buildStrugglePrompt(ctx, this.consecutiveDeaths, struggleTier)
      : buildDeathPrompt(ctx);

    this.requestAiLine(prompt, epoch, now, (text) => {
      if (ctx.livesRemaining <= 0) {
        this.resultLine = { text, epoch };
        this.emitFn({ text, epoch, target: 'result' });
      } else if (ctx.willRestart) {
        if (this.pendingHudLine && this.pendingHudLine.epoch === epoch) {
          this.pendingHudLine = { text, epoch };
        } else {
          this.emitFn({ text, epoch, target: 'hud' });
        }
      } else {
        this.emitFn({ text, epoch, target: 'hud' });
      }
    });

    return entry;
  }

  onLevelComplete(ctx: LevelCompleteContext): CipherLine | null {
    const now = this.now();
    const completionKey = `${ctx.levelId}:${ctx.coins}:${ctx.score}:${ctx.lives}`;
    if (this.lastCompletionKey === completionKey && now - this.lastCompletionAt < this.dedupMs) {
      return null;
    }
    this.lastCompletionKey = completionKey;
    this.lastCompletionAt = now;
    this.resetLevelStruggle();

    this.eventEpoch += 1;
    const epoch = this.eventEpoch;
    const fallbackText = this.pickCompletionFallback();
    const entry: CipherLine = { text: fallbackText, epoch };

    this.pendingHudLine = null;
    this.resultLine = { ...entry };

    this.requestAiLine(buildCompletionPrompt(ctx), epoch, now, (text) => {
      this.resultLine = { text, epoch };
      this.emitFn({ text, epoch, target: 'result' });
    });

    return entry;
  }

  onCollectibleMilestone(ctx: CollectibleContext): CipherLine | null {
    const milestone = resolveMilestone(ctx.count, ctx.total);
    if (!milestone) return null;

    const milestoneKey = `${ctx.levelId}:${ctx.kind}:${milestone}`;
    if (this.triggeredMilestones.has(milestoneKey)) return null;
    this.triggeredMilestones.add(milestoneKey);

    this.eventEpoch += 1;
    const epoch = this.eventEpoch;
    const fallbackText = COLLECTIBLE_FALLBACKS[ctx.kind][milestone];
    const entry: CipherLine = { text: fallbackText, epoch };

    this.pendingHudLine = null;
    this.resultLine = null;
    this.emitFn({ ...entry, target: 'hud' });

    const now = this.now();
    this.requestAiLine(buildCollectiblePrompt(ctx, milestone), epoch, now, (text) => {
      this.emitFn({ text, epoch, target: 'hud' });
    });

    return entry;
  }

  consumePendingHudLine(): CipherLine | null {
    const line = this.pendingHudLine;
    this.pendingHudLine = null;
    return line;
  }

  getResultLine(): CipherLine | null {
    return this.resultLine ? { ...this.resultLine } : null;
  }

  clearPendingHud(): void {
    this.pendingHudLine = null;
  }

  resetLevelStruggle(): void {
    this.consecutiveDeaths = 0;
    this.triggeredStruggleMilestones.clear();
  }

  reset(): void {
    this.eventEpoch += 1;
    this.pendingHudLine = null;
    this.resultLine = null;
    this.lastDeathKey = '';
    this.lastDeathAt = Number.NEGATIVE_INFINITY;
    this.lastCompletionKey = '';
    this.lastCompletionAt = Number.NEGATIVE_INFINITY;
    this.activeLevelId = '';
    this.consecutiveDeaths = 0;
    this.triggeredStruggleMilestones.clear();
    this.triggeredMilestones.clear();
  }

  private requestAiLine(
    prompt: string,
    epoch: number,
    now: number,
    onText: (text: string) => void,
  ): void {
    if (this.inFlight || now - this.lastAiRequestAt < this.cooldownMs) return;

    this.lastAiRequestAt = now;
    this.inFlight = true;

    void this.askFn(prompt, { system: CIPHER_SYSTEM_PROMPT, temperature: 0.75 })
      .then((raw) => {
        const text = sanitizeLine(raw);
        if (!text || epoch !== this.eventEpoch) return;
        onText(text);
      })
      .catch(() => {
        // Fallback line is already active; ignore unexpected rejections.
      })
      .finally(() => {
        this.inFlight = false;
      });
  }

  private pickFallback(cause: DeathCause): string {
    const pool = DEATH_FALLBACKS[cause];
    const index = this.fallbackCursor[cause] % pool.length;
    this.fallbackCursor[cause] += 1;
    return pool[index];
  }

  private resolveStruggleTier(levelId: string, consecutiveDeaths: number): StruggleTier | null {
    if (consecutiveDeaths !== 2 && consecutiveDeaths !== 3) return null;
    const key = `${levelId}:${consecutiveDeaths}`;
    if (this.triggeredStruggleMilestones.has(key)) return null;
    this.triggeredStruggleMilestones.add(key);
    return consecutiveDeaths === 2 ? 'subtle' : 'direct';
  }

  private pickStruggleFallback(levelId: string, tier: StruggleTier): string {
    if (tier === 'subtle') {
      return SUBTLE_HINTS[levelId] ?? GENERIC_STRUGGLE_HINTS.subtle;
    }
    return DIRECT_HINTS[levelId] ?? GENERIC_STRUGGLE_HINTS.direct;
  }

  private pickCompletionFallback(): string {
    const index = this.completionFallbackCursor % COMPLETION_FALLBACKS.length;
    this.completionFallbackCursor += 1;
    return COMPLETION_FALLBACKS[index];
  }
}

export const dialogueManager = new DialogueManager();
