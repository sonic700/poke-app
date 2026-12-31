/**
 * Zero-dependency Web Audio synthesized retro Pokémon SFX engine.
 * All functions are gated by `enabled` and silently swallow AudioContext errors.
 */

type AudioContextCtor = typeof AudioContext;

interface WebkitWindow extends Window {
  webkitAudioContext?: AudioContextCtor;
}

let sharedCtx: AudioContext | null = null;
let masterGainNode: GainNode | null = null;
let masterVolume = 0.7;

export function setMasterVolume(vol: number): void {
  const clamped = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.7;
  masterVolume = clamped;
  if (masterGainNode && sharedCtx) {
    try {
      masterGainNode.gain.setValueAtTime(clamped, sharedCtx.currentTime);
    } catch {
      masterGainNode.gain.value = clamped;
    }
  }
}

export function getMasterVolume(): number {
  return masterVolume;
}

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    if (!sharedCtx) {
      const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
      if (!Ctor) return null;
      sharedCtx = new Ctor();
      masterGainNode = sharedCtx.createGain();
      masterGainNode.gain.value = masterVolume;
      masterGainNode.connect(sharedCtx.destination);
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

interface ToneOptions {
  type?: OscillatorType;
  freqStart: number;
  freqEnd?: number;
  startOffset?: number;
  duration: number;
  gain: number;
}

function scheduleTone(ctx: AudioContext, opts: ToneOptions): void {
  if (masterVolume <= 0.001) return;
  const now = ctx.currentTime + (opts.startOffset ?? 0);
  const osc = ctx.createOscillator();
  const env = ctx.createGain();

  osc.type = opts.type ?? 'square';
  osc.frequency.setValueAtTime(opts.freqStart, now);
  if (opts.freqEnd !== undefined && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + opts.duration);
  }

  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(opts.gain, now + Math.min(0.012, opts.duration * 0.25));
  env.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  osc.connect(env);
  env.connect(masterGainNode ?? ctx.destination);

  osc.start(now);
  osc.stop(now + opts.duration + 0.015);
}

/**
 * Short, pleasant 2-note chime for volume preview in HUD/Settings.
 */
export function playVolumePreviewSfx(): void {
  if (masterVolume <= 0.001) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    scheduleTone(ctx, { type: 'triangle', freqStart: 523.25, startOffset: 0, duration: 0.09, gain: 0.14 });
    scheduleTone(ctx, { type: 'square', freqStart: 783.99, startOffset: 0.08, duration: 0.15, gain: 0.1 });
  } catch {
    // ignore audio errors silently
  }
}

/**
 * Hit impact SFX:
 * - mult >= 2: punchy super-effective chime + crisp impact
 * - mult < 1: dull low not-very-effective thud
 * - normal: crisp retro battle hit
 */
export function playHitSfx(mult: number, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (mult >= 2) {
      // Punchy impact + bright super-effective double chime
      scheduleTone(ctx, { type: 'sawtooth', freqStart: 240, freqEnd: 88, duration: 0.09, gain: 0.14 });
      scheduleTone(ctx, { type: 'square', freqStart: 587.33, freqEnd: 880, startOffset: 0.025, duration: 0.09, gain: 0.12 });
      scheduleTone(ctx, { type: 'square', freqStart: 880, freqEnd: 1174.66, startOffset: 0.095, duration: 0.14, gain: 0.13 });
    } else if (mult > 0 && mult < 1) {
      // Dull low thud for resisted hits
      scheduleTone(ctx, { type: 'triangle', freqStart: 150, freqEnd: 72, duration: 0.1, gain: 0.13 });
    } else {
      // Crisp normal retro hit
      scheduleTone(ctx, { type: 'square', freqStart: 320, freqEnd: 120, duration: 0.08, gain: 0.11 });
      scheduleTone(ctx, { type: 'triangle', freqStart: 460, freqEnd: 210, startOffset: 0.015, duration: 0.06, gain: 0.08 });
    }
  } catch {
    // ignore audio errors silently
  }
}

/**
 * Poké Ball wobble/shake chirp.
 */
export function playBallShakeSfx(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    scheduleTone(ctx, { type: 'triangle', freqStart: 260, freqEnd: 410, startOffset: 0, duration: 0.075, gain: 0.12 });
    scheduleTone(ctx, { type: 'triangle', freqStart: 410, freqEnd: 290, startOffset: 0.075, duration: 0.075, gain: 0.1 });
  } catch {
    // ignore audio errors silently
  }
}

/**
 * Classic celebratory 4-note catch jingle (plus extra sparkle tail on new Pokédex registration).
 */
export function playCatchSuccessSfx(isNewDex: boolean, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    // 4-note celebratory jingle: C5 -> E5 -> G5 -> C6
    const notes: Array<{ freq: number; offset: number; dur: number }> = [
      { freq: 523.25, offset: 0.0, dur: 0.11 },
      { freq: 659.25, offset: 0.11, dur: 0.11 },
      { freq: 783.99, offset: 0.22, dur: 0.12 },
      { freq: 1046.5, offset: 0.35, dur: 0.32 },
    ];
    for (const n of notes) {
      scheduleTone(ctx, { type: 'square', freqStart: n.freq, startOffset: n.offset, duration: n.dur, gain: 0.11 });
      scheduleTone(ctx, { type: 'triangle', freqStart: n.freq * 0.5, startOffset: n.offset, duration: n.dur, gain: 0.08 });
    }

    if (isNewDex) {
      // Extra Pokédex registration flourish
      const flourish = [1318.51, 1567.98, 2093.0];
      flourish.forEach((freq, idx) => {
        scheduleTone(ctx, {
          type: 'square',
          freqStart: freq,
          startOffset: 0.52 + idx * 0.065,
          duration: idx === flourish.length - 1 ? 0.26 : 0.09,
          gain: 0.09,
        });
      });
    }
  } catch {
    // ignore audio errors silently
  }
}

/**
 * Bright glittering shiny sparkle arpeggio.
 */
export function playShinySparkleSfx(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const arpeggio = [1046.5, 1318.51, 1567.98, 2093.0, 2637.02, 3135.96];
    arpeggio.forEach((freq, idx) => {
      const startOffset = idx * 0.05;
      scheduleTone(ctx, {
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 1.03,
        startOffset,
        duration: 0.18,
        gain: 0.1,
      });
      scheduleTone(ctx, {
        type: 'triangle',
        freqStart: freq * 0.5,
        startOffset: startOffset + 0.01,
        duration: 0.14,
        gain: 0.06,
      });
    });
  } catch {
    // ignore audio errors silently
  }
}

/**
 * Ascending retro evolution fanfare.
 */
export function playEvolutionSfx(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const phrase: Array<{ freq: number; offset: number; dur: number }> = [
      { freq: 392.0, offset: 0.0, dur: 0.1 },
      { freq: 440.0, offset: 0.1, dur: 0.1 },
      { freq: 493.88, offset: 0.2, dur: 0.1 },
      { freq: 523.25, offset: 0.3, dur: 0.12 },
      { freq: 659.25, offset: 0.42, dur: 0.12 },
      { freq: 783.99, offset: 0.54, dur: 0.14 },
      { freq: 1046.5, offset: 0.68, dur: 0.38 },
    ];
    for (const step of phrase) {
      scheduleTone(ctx, { type: 'square', freqStart: step.freq, startOffset: step.offset, duration: step.dur, gain: 0.11 });
      scheduleTone(ctx, { type: 'triangle', freqStart: step.freq * 0.5, startOffset: step.offset, duration: step.dur, gain: 0.08 });
    }
  } catch {
    // ignore audio errors silently
  }
}

/**
 * Gym / Raid victory chord fanfare.
 */
export function playVictoryFanfareSfx(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    // Triumphant lead pickup
    const lead: Array<{ freq: number; offset: number; dur: number }> = [
      { freq: 523.25, offset: 0.0, dur: 0.1 },
      { freq: 659.25, offset: 0.1, dur: 0.1 },
      { freq: 783.99, offset: 0.2, dur: 0.1 },
    ];
    for (const note of lead) {
      scheduleTone(ctx, { type: 'square', freqStart: note.freq, startOffset: note.offset, duration: note.dur, gain: 0.11 });
    }

    // Full major victory chord: C5 + E5 + G5 + C6 + bass C4
    const chord = [261.63, 523.25, 659.25, 783.99, 1046.5];
    for (const freq of chord) {
      scheduleTone(ctx, {
        type: freq < 400 ? 'triangle' : 'square',
        freqStart: freq,
        startOffset: 0.32,
        duration: 0.5,
        gain: freq < 400 ? 0.1 : 0.075,
      });
    }
  } catch {
    // ignore audio errors silently
  }
}
