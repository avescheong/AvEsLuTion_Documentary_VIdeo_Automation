// Web Audio API synthesized documentary SFX:
// mechanical typewriter click + burst + carriage bell, paper whoosh, stamp thud

let audioCtx: AudioContext | null = null;

function getAudioContext(enabled: boolean): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function playTypeClick(enabled: boolean, gainValue = 0.14): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  const now = ctx.currentTime;

  // Crisp mechanical striker noise burst
  const dur = 0.036;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.0045));
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1950 + Math.random() * 850;
  filter.Q.value = 1.9;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);

  // Subtle low mechanical key-body clack
  const bodyOsc = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  bodyOsc.type = 'triangle';
  bodyOsc.frequency.setValueAtTime(240 + Math.random() * 70, now);
  bodyOsc.frequency.exponentialRampToValueAtTime(95, now + 0.024);
  bodyGain.gain.setValueAtTime(gainValue * 0.45, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
  bodyOsc.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  bodyOsc.start(now);
  bodyOsc.stop(now + 0.03);
}

export function playTypewriterBell(enabled: boolean, gainValue = 0.09): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  const now = ctx.currentTime;
  const partials = [
    { freq: 2480, amp: 1.0, decay: 0.42 },
    { freq: 4970, amp: 0.36, decay: 0.24 },
  ];
  for (const p of partials) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(p.freq, now);
    gain.gain.setValueAtTime(gainValue * p.amp, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + p.decay);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + p.decay + 0.02);
  }
}

export function playPaperWhoosh(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  const now = ctx.currentTime;
  const dur = 0.18;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const env = Math.sin((i / data.length) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env * 0.3;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(280, now);
  filter.frequency.exponentialRampToValueAtTime(1450, now + dur * 0.52);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

export function playStampThud(enabled: boolean): void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(115, now);
  osc.frequency.exponentialRampToValueAtTime(36, now + 0.15);
  gain.gain.setValueAtTime(0.24, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.24);
}

export function playProjectorClatter(enabled: boolean, durationMs = 650): () => void {
  const ctx = getAudioContext(enabled);
  if (!ctx) return () => {};
  const timers: number[] = [];
  const intervalMs = 42; // ~24fps silent film projector cadence
  const steps = Math.max(4, Math.floor(durationMs / intervalMs));

  for (let i = 0; i < steps; i++) {
    const id = window.setTimeout(() => {
      playTypeClick(true, 0.045);
    }, i * intervalMs);
    timers.push(id);
  }

  return () => {
    for (const id of timers) window.clearTimeout(id);
  };
}

/**
 * Plays a realistic staggered mechanical typewriter burst synchronized with
 * optional character-by-character UI reveal callback, plus optional carriage bell.
 * Returns a cancel function to stop cleanly if another beat is triggered.
 */
export function playTypewriterBurst(
  enabled: boolean,
  textLength: number,
  options?: {
    withBell?: boolean;
    startDelayMs?: number;
    onStep?: (typedChars: number) => void;
    onDone?: () => void;
  },
): () => void {
  const timers: number[] = [];
  const totalChars = Math.max(1, Math.min(36, textLength));
  let cursorMs = options?.startDelayMs ?? 0;

  for (let i = 1; i <= totalChars; i++) {
    const stepDelay = 38 + ((i * 19) % 28);
    cursorMs += stepDelay;
    const charIndex = i;
    const id = window.setTimeout(() => {
      if (enabled) playTypeClick(true, 0.13);
      options?.onStep?.(charIndex);
    }, cursorMs);
    timers.push(id);
  }

  if (options?.withBell) {
    const bellId = window.setTimeout(() => {
      if (enabled) playTypewriterBell(true, 0.085);
    }, cursorMs + 70);
    timers.push(bellId);
  }

  const doneId = window.setTimeout(() => {
    options?.onDone?.();
  }, cursorMs + (options?.withBell ? 220 : 90));
  timers.push(doneId);

  return () => {
    for (const id of timers) window.clearTimeout(id);
  };
}

/**
 * Auditions a full documentary beat cue stack (Whoosh -> Typewriter Title Reveal -> Stamp Thud).
 */
export function playBeatSfxSequence(
  enabled: boolean,
  beat: {
    label: string;
    recipe: string;
    sfxWhoosh: boolean;
    sfxType: boolean;
    sfxThud: boolean;
  },
  callbacks?: {
    onTypedCount?: (count: number) => void;
    onDone?: () => void;
  },
): () => void {
  const timers: number[] = [];
  let cancelBurst: (() => void) | null = null;
  let cancelProjector: (() => void) | null = null;

  if (beat.sfxWhoosh) {
    playPaperWhoosh(enabled);
  }

  if (beat.recipe === 'VINTAGE_2D_INSERT') {
    cancelProjector = playProjectorClatter(enabled, 680);
  }

  const labelLen = Math.max(6, Math.min(32, (beat.label || 'TITLE').length));
  const startDelay = beat.sfxWhoosh ? 130 : 10;

  if (beat.sfxType) {
    cancelBurst = playTypewriterBurst(enabled, labelLen, {
      withBell: beat.recipe === 'TITLE_GLITCH' || beat.recipe === 'YEAR_CARD',
      startDelayMs: startDelay,
      onStep: callbacks?.onTypedCount,
      onDone: () => {
        if (beat.sfxThud) {
          playStampThud(enabled);
        }
        callbacks?.onDone?.();
      },
    });
  } else {
    callbacks?.onTypedCount?.(labelLen);
    if (beat.sfxThud) {
      const thudId = window.setTimeout(() => {
        playStampThud(enabled);
        callbacks?.onDone?.();
      }, startDelay + 120);
      timers.push(thudId);
    } else {
      const doneId = window.setTimeout(() => callbacks?.onDone?.(), startDelay + 120);
      timers.push(doneId);
    }
  }

  return () => {
    for (const id of timers) window.clearTimeout(id);
    cancelBurst?.();
    cancelProjector?.();
  };
}
