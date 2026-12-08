/**
 * Lightweight procedural Web Audio synthesizer for crisp retro-glitch SFX.
 *
 * Lazily initializes an AudioContext on first playback and safely no-ops in
 * headless / Node test environments or when Web Audio is unavailable.
 */
class SoundSynth {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
      return this.ctx;
    }

    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      this.ctx = new AudioCtx();
      return this.ctx;
    } catch {
      return null;
    }
  }

  /** Crisp cyber-whoosh + pitch chirp when triggering Glitch Dash. */
  playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Fast frequency-swept sawtooth chirp
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(170, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);

    // High-pass noise burst for air-slice texture
    this.playNoiseBurst(ctx, now, 0.09, 1400, 0.08);
  }

  /** Short low-to-high chirp for the first, grounded jump. */
  playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, now, 280, 0.08, 0.07, 'square');
    this.playTone(ctx, now + 0.025, 440, 0.11, 0.055, 'triangle');
  }

  /** Brighter, higher-pitched pair of notes for the mid-air double jump. */
  playDoubleJump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, now, 740, 0.075, 0.065, 'sine');
    this.playTone(ctx, now + 0.035, 1046.5, 0.12, 0.06, 'triangle');
  }

  /** Punchy digital crunch + glitch shard arpeggio on Corrupted Block shatter. */
  playShatter(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Low-mid impact crunch
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'square';
    bass.frequency.setValueAtTime(240, now);
    bass.frequency.exponentialRampToValueAtTime(65, now + 0.13);

    bassGain.gain.setValueAtTime(0.16, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.15);

    // Rapid stepped digital shard blips
    const shards = [920, 640, 1280];
    shards.forEach((freq, i) => {
      const start = now + i * 0.028;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.6, start + 0.045);

      g.gain.setValueAtTime(0.1, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.05);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.055);
    });

    this.playNoiseBurst(ctx, now, 0.11, 900, 0.12);
  }

  /** Soft rising confirmation chime for each movement tutorial step. */
  playStepChime(step: 1 | 2 | 3): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const freqs = [523.25, 659.25, 783.99] as const;
    const freq = freqs[step - 1] ?? 523.25;
    this.playTone(ctx, ctx.currentTime, freq, 0.13, 0.08, 'sine');
  }

  /** Gentle two-note chime when the 3-step movement guide finishes. */
  playTutorialComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, now, 783.99, 0.12, 0.08, 'triangle');
    this.playTone(ctx, now + 0.09, 1046.5, 0.22, 0.09, 'triangle');
  }

  /** Shimmering portal warp chime when entering or leaving a painting. */
  playPortal(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, now, 392.0, 0.16, 0.08, 'sine');
    this.playTone(ctx, now + 0.05, 587.33, 0.2, 0.08, 'triangle');
    this.playTone(ctx, now + 0.11, 880.0, 0.26, 0.07, 'sine');
  }

  /** Bright chime when collecting a Missing Canvas Piece. */
  playPieceCollect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, now, 659.25, 0.12, 0.09, 'triangle');
    this.playTone(ctx, now + 0.07, 987.77, 0.22, 0.09, 'triangle');
  }

  /** Radiant ascending arpeggio when the Masterpiece Easel is restored. */
  playMasterpieceRestore(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.playTone(ctx, now + i * 0.075, freq, 0.28, 0.09, 'triangle');
    });
  }

  /** Crisp mechanical analog Chrono Vault clock tick. */
  playClockTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.playTone(ctx, ctx.currentTime, 1180, 0.032, 0.04, 'triangle');
  }

  /** Rising telemetry chirp while Temporal Laser warns before firing. */
  playLaserWarning(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, now, 540, 0.09, 0.045, 'sine');
    this.playTone(ctx, now + 0.08, 720, 0.09, 0.05, 'sine');
  }

  /** Sharp temporal beam discharge when laser turns ACTIVE. */
  playLaserFire(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.16);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Shimmering purple crystalline pickup chime for Time Crystals. */
  playCrystalPickup(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, now, 659.25, 0.14, 0.08, 'sine');
    this.playTone(ctx, now + 0.05, 880, 0.16, 0.08, 'triangle');
    this.playTone(ctx, now + 0.1, 1318.5, 0.24, 0.08, 'sine');
  }

  /** Heavy industrial switch toggle click + amber power-up tone. */
  playSwitchToggle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    this.playTone(ctx, now, 420, 0.06, 0.09, 'square');
    this.playTone(ctx, now + 0.04, 660, 0.18, 0.08, 'triangle');
  }

  /** Temporal Exit Portal surge activation chord. */
  playPortalActivate(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [330, 440, 659.25, 880, 1174.66].forEach((freq, i) => {
      this.playTone(ctx, now + i * 0.07, freq, 0.32, 0.08, 'triangle');
    });
  }

  /** Victorious fanfare on completing Level 4 / level exit. */
  playLevelComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.playTone(ctx, now + i * 0.085, freq, 0.3, 0.09, 'triangle');
    });
  }

  private playTone(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    durationSec: number,
    volume: number,
    type: OscillatorType,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.01);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    durationSec: number,
    filterHz: number,
    volume: number,
  ): void {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(filterHz, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(startTime);
    src.stop(startTime + durationSec + 0.01);
  }
}

export const soundSynth = new SoundSynth();
