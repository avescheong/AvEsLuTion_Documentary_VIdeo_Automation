/**
 * Client-side Web Audio API silence/pause detector for snapping documentary beats
 * to real spoken narration pauses in vo.wav / vo.mp3.
 */

export interface AudioPauseAnalysis {
  duration: number;
  pauseEnds: number[];
}

/**
 * Pure PCM silence/pause detector (unit-testable in Node without Web Audio API).
 * Scans mono float32 PCM samples in 20ms windows and returns pause end timestamps (seconds).
 */
export function detectPausesFromPcm(
  samples: Float32Array,
  sampleRate: number,
  options?: { minSilenceSec?: number; silenceRatio?: number },
): number[] {
  if (!samples.length || sampleRate <= 0) return [];
  const winSize = Math.max(1, Math.round(sampleRate * 0.02)); // 20ms frame
  const totalWindows = Math.floor(samples.length / winSize);
  if (totalWindows < 5) return [];

  const rmsList = new Float32Array(totalWindows);
  let maxRms = 0;
  for (let w = 0; w < totalWindows; w++) {
    let sumSq = 0;
    const base = w * winSize;
    for (let i = 0; i < winSize; i++) {
      const v = samples[base + i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / winSize);
    rmsList[w] = rms;
    if (rms > maxRms) maxRms = rms;
  }

  if (maxRms < 1e-4) return [];

  // Roughly -30dB below peak speech RMS (~0.032)
  const threshold = maxRms * (options?.silenceRatio ?? 0.035);
  const minSilenceWindows = Math.max(3, Math.round((options?.minSilenceSec ?? 0.22) / 0.02));
  const pauseEnds: number[] = [];

  let silentStart = -1;
  for (let w = 0; w < totalWindows; w++) {
    const isSilent = rmsList[w] < threshold;
    if (isSilent) {
      if (silentStart === -1) silentStart = w;
    } else if (silentStart !== -1) {
      const run = w - silentStart;
      // Ignore leading silence at 0.0s; keep real inter-sentence pauses
      if (silentStart > 2 && run >= minSilenceWindows) {
        pauseEnds.push(Number((w * 0.02).toFixed(2)));
      }
      silentStart = -1;
    }
  }
  return pauseEnds;
}

export async function analyzeAudioPauses(bytes: Uint8Array): Promise<AudioPauseAnalysis | null> {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    const copy = bytes.slice().buffer;
    const decoded = await ctx.decodeAudioData(copy);
    const channel = decoded.getChannelData(0);
    const pauseEnds = detectPausesFromPcm(channel, decoded.sampleRate);
    return {
      duration: Number(decoded.duration.toFixed(2)),
      pauseEnds,
    };
  } catch {
    return null;
  } finally {
    if (ctx) {
      void ctx.close().catch(() => {});
    }
  }
}
