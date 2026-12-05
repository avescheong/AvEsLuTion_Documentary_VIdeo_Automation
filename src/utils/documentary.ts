import {
  BEAT_RECIPES,
  BRAND_NAME,
  CURATED_TOPICS,
  FORMAT_CONFIG,
  SURFACE_CONFIG,
  VOICE_REPO_URL,
} from '../data/curatedTopics';
import { ORIGINAL_SKILL_PACK_FILES } from '../data/originalSkillPack';
import type {
  AdvancedVideoSettings,
  AspectRatio,
  BeatImageAsset,
  BeatItem,
  BeatMotion,
  BeatRecipe,
  BundleFileEntry,
  DocumentaryProject,
  ScriptLintIssue,
  SurfaceId,
  TopicCategory,
  TopicOption,
} from '../types/studio';

const MID_RECIPES: BeatRecipe[] = [
  'REVEAL_PHOTO',
  'YEAR_CARD',
  'NAME_TAG',
  'DOC_FOCUS',
  'THESIS',
  'STAMP',
  'DOC_FOCUS',
  'CONNECT',
  'NETWORK_REVEAL',
];

const VALID_RECIPES = new Set<string>(BEAT_RECIPES.map((r) => r.id));
const VALID_CATEGORIES = new Set<string>([
  'recent_news',
  'malaysian_historical',
  'biological_animal',
  'historical',
  'ufo',
]);

export function countWords(text: string): number {
  const s = (text || '').trim();
  return s ? s.split(/\s+/).length : 0;
}

export function fmtMMSS(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export function fmtTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = (safe % 60).toFixed(1);
  return `${m < 10 ? '0' : ''}${m}:${parseFloat(s) < 10 ? '0' : ''}${s}`;
}

export function slugify(input: string): string {
  return (
    (input || 'documentary')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 36) || 'documentary'
  );
}

export function estimateSyllables(sentence: string): number {
  return sentence
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .reduce((sum, word) => {
      const cleaned = word.toLowerCase().replace(/[^a-z0-9]/g, '');
      const vowelGroups = cleaned.match(/[aeiouy]+/g);
      const digitBonus = /\d/.test(cleaned) ? 2 : 0;
      return sum + Math.max(1, vowelGroups ? vowelGroups.length : 1) + digitBonus;
    }, 0);
}

export function lintVoScript(script: string): ScriptLintIssue[] {
  const text = script || '';
  const issues: ScriptLintIssue[] = [];

  const timestamps = text.match(/(?:\[\s*\d{1,2}:\d{2}(?:\.\d+)?(?:\s*[-–]\s*\d{1,2}:\d{2}(?:\.\d+)?)?\s*\]|\b\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}\b)/g);
  if (timestamps?.length) {
    issues.push({
      type: 'timestamp',
      label: 'Timestamps found (TTS will read these aloud)',
      matches: Array.from(new Set(timestamps)).slice(0, 5),
    });
  }

  const beatTags = text.match(/\b(?:BEAT\s*\d+|SCENE\s*\d+|SHOT\s*\d+|HOOK|INTRO|OUTRO|NARRATOR|VO)\s*[:\-]/gim);
  if (beatTags?.length) {
    issues.push({
      type: 'beat_tag',
      label: 'Beat or speaker tags found',
      matches: Array.from(new Set(beatTags.map((m) => m.trim()))).slice(0, 5),
    });
  }

  const stageDirs = text.match(/(?:\([^)]{2,48}\)|\[[^\]]{2,48}\])/g);
  if (stageDirs?.length) {
    // Filter out pure timestamps already reported
    const nonTs = stageDirs.filter((m) => !/^\[\s*\d{1,2}:\d{2}/.test(m));
    if (nonTs.length) {
      issues.push({
        type: 'stage_direction',
        label: 'Bracketed cues or stage directions',
        matches: Array.from(new Set(nonTs)).slice(0, 5),
      });
    }
  }

  const mdTokens = text.match(/(?:\*\*[^*]+\*\*|^\s*#{1,6}\s+)/gm);
  if (mdTokens?.length) {
    issues.push({
      type: 'markdown',
      label: 'Markdown symbols (**, #)',
      matches: Array.from(new Set(mdTokens.map((m) => m.trim()))).slice(0, 5),
    });
  }

  return issues;
}

export function cleanVoScript(script: string): string {
  let cleaned = String(script || '');
  // Remove bracketed timestamps & cues like [00:12], [00:12 - 00:18], [SFX: whoosh]
  cleaned = cleaned.replace(/\[[^\]]*\]/g, ' ');
  // Remove standalone timestamp ranges like 00:00 - 00:15
  cleaned = cleaned.replace(/\b\d{1,2}:\d{2}(?:\.\d+)?\s*[-–]\s*\d{1,2}:\d{2}(?:\.\d+)?\b/g, ' ');
  // Remove parenthetical stage directions like (pause), (dramatic music)
  cleaned = cleaned.replace(/\([^)]*\)/g, ' ');
  // Remove inline or line-leading beat/scene/speaker labels
  cleaned = cleaned.replace(/\b(?:BEAT\s*\d+|SCENE\s*\d+|SHOT\s*\d+|HOOK|INTRO|OUTRO|NARRATOR|VO)\s*[:\-]\s*/gim, ' ');
  // Remove markdown headings and bold/italic markers
  cleaned = cleaned.replace(/^\s*#{1,6}\s+/gm, '');
  cleaned = cleaned.replace(/\*\*([^*]+)\*\*/g, '$1');
  cleaned = cleaned.replace(/__([^_]+)__/g, '$1');
  // Normalize whitespace & line breaks into clean flowing paragraphs
  cleaned = cleaned
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/ ([.,!?;:])/g, '$1')
    .trim();
  return cleaned;
}

export function evaluatePacing(
  wordCount: number,
  durationSeconds: number,
  wpm: number,
): {
  targetWords: number;
  estimatedSeconds: number;
  deltaWords: number;
  status: 'empty' | 'short' | 'optimal' | 'long';
  message: string;
} {
  const safeWpm = Math.max(80, Math.min(220, Number(wpm) || 140));
  const safeDur = Math.max(10, Number(durationSeconds) || 90);
  const targetWords = Math.max(1, Math.round((safeDur / 60) * safeWpm));
  const estimatedSeconds = Math.round((wordCount / safeWpm) * 60);
  const deltaWords = wordCount - targetWords;

  if (wordCount === 0) {
    return {
      targetWords,
      estimatedSeconds: 0,
      deltaWords: -targetWords,
      status: 'empty',
      message: 'No narration yet — generate or paste your clean voiceover script.',
    };
  }

  const ratio = wordCount / targetWords;
  if (ratio < 0.78) {
    return {
      targetWords,
      estimatedSeconds,
      deltaWords,
      status: 'short',
      message: `Script runs ~${fmtMMSS(estimatedSeconds)} vs. ${fmtMMSS(safeDur)} target (${Math.abs(deltaWords)} words short).`,
    };
  }
  if (ratio > 1.22) {
    return {
      targetWords,
      estimatedSeconds,
      deltaWords,
      status: 'long',
      message: `Script runs ~${fmtMMSS(estimatedSeconds)} vs. ${fmtMMSS(safeDur)} target (${deltaWords} words over).`,
    };
  }
  return {
    targetWords,
    estimatedSeconds,
    deltaWords,
    status: 'optimal',
    message: `On pace (~${fmtMMSS(estimatedSeconds)} at ${safeWpm} WPM vs. ${fmtMMSS(safeDur)} target).`,
  };
}

export function splitSentences(text: string): string[] {
  const normalized = (text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const parts = normalized
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“'‘])/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length ? parts : [normalized];
}

const TAG_STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'of', 'in', 'on', 'at', 'to', 'for', 'by', 'with',
  'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'has', 'have', 'had',
  'that', 'this', 'these', 'those', 'their', 'its', 'it', 'into', 'across', 'during',
  'when', 'while', 'now', 'then', 'how', 'why', 'who', 'what', 'where', 'some', 'more',
  'than', 'over', 'still', 'just', 'very', 'also', 'known', 'locally', 'would', 'could',
  'did', 'does', 'do', 'one', 'two', 'man', 'men', 'help', 'make', 'made', 'get', 'got',
  'can', 'will', 'may', 'might', 'must', 'should', 'about', 'after', 'before', 'between',
  'under', 'through', 'there', 'here', 'them', 'they', 'both', 'each', 'every', 'other',
  'others', 'out', 'off', 'back', 'down', 'around', 'nearly', 'within', 'without', 'inside',
  'outside', 'along', 'beside', 'toward', 'towards', 'beneath', 'above', 'below', 'behind',
  'against', 'only', 'even', 'much', 'many', 'most', 'such', 'like', 'not', 'our', 'your',
  'his', 'her', 'she', 'him', 'you', 'all', 'any', 'few', 'less', 'same', 'own', 'too',
  'became', 'began', 'went', 'came', 'took', 'gave', 'seen', 'told', 'said', 'show',
  'shows', 'showed',
]);

export function deriveBeatLabel(sentence: string, fallbackIndex: number): string {
  const yearMatch = sentence.match(/\b(1[6-9]\d{2}|20[0-3]\d)\b/);
  const cleanedWords = sentence
    .replace(/[^a-zA-Z0-9\s'-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const keywords = cleanedWords.filter((w) => {
    const low = w.toLowerCase().replace(/^'+|'+$/g, '');
    return low.length > 2 && !TAG_STOPWORDS.has(low);
  });

  const chosen = (keywords.length >= 2 ? keywords : cleanedWords)
    .slice(0, 3)
    .join(' ')
    .toUpperCase();

  if (yearMatch && !chosen.includes(yearMatch[1])) {
    const shortTopic = (keywords.length ? keywords : cleanedWords)
      .filter((w) => w !== yearMatch[1])
      .slice(0, 2)
      .join(' ')
      .toUpperCase();
    return shortTopic ? `${yearMatch[1]} · ${shortTopic}` : yearMatch[1];
  }
  return chosen || `BEAT ${fallbackIndex}`;
}

export function recalculateBeatTimings(beats: BeatItem[], totalDuration: number): BeatItem[] {
  const dur = Math.max(5, Number(totalDuration) || 90);
  if (!beats.length) return [];
  const totalWeight = Math.max(
    1,
    beats.reduce((sum, b) => sum + Math.max(1, Number(b.weight) || estimateSyllables(b.note)), 0),
  );
  let cursor = 0;
  return beats.map((beat, idx) => {
    const w = Math.max(1, Number(beat.weight) || estimateSyllables(beat.note));
    const span = (w / totalWeight) * dur;
    const tStart = Number(cursor.toFixed(2));
    const tEnd = Number((idx === beats.length - 1 ? dur : cursor + span).toFixed(2));
    cursor += span;
    return {
      ...beat,
      index: idx + 1,
      weight: w,
      t_start: tStart,
      t_end: tEnd,
    };
  });
}

/**
 * Splits a narration beat into crisp, balanced subtitle phrases so long sentences
 * never clip or truncate on screen (both in LiveBoardPreview and render_all.py).
 */
export function splitCaptionChunks(text: string, maxChars = 76): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const words = clean.split(' ');
  const totalChunks = Math.max(2, Math.ceil(clean.length / maxChars));
  const targetLen = clean.length / totalChunks;
  const chunks: string[] = [];
  let current: string[] = [];
  let currentLen = 0;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const projected = currentLen ? currentLen + 1 + w.length : w.length;
    const remainingWords = words.length - i;
    const chunksLeft = totalChunks - chunks.length;

    const shouldBreakHard = current.length > 0 && projected > maxChars;
    const prevWord = current[current.length - 1] || '';
    const isClauseBoundary = /[,;:—–]$/.test(prevWord);
    const shouldBreakSoft =
      chunksLeft > 1 &&
      remainingWords >= chunksLeft &&
      current.length >= 3 &&
      ((isClauseBoundary && currentLen >= targetLen * 0.65) || currentLen >= targetLen * 0.92);

    if (shouldBreakHard || shouldBreakSoft) {
      chunks.push(current.join(' '));
      current = [w];
      currentLen = w.length;
    } else {
      current.push(w);
      currentLen = projected;
    }
  }
  if (current.length) {
    // Avoid leaving a tiny orphan tail (1-2 short words) if it fits in previous chunk
    if (chunks.length > 0 && current.length <= 2 && chunks[chunks.length - 1].length + 1 + currentLen <= maxChars + 10) {
      chunks[chunks.length - 1] = `${chunks[chunks.length - 1]} ${current.join(' ')}`;
    } else {
      chunks.push(current.join(' '));
    }
  }
  return chunks;
}

export function getActiveCaptionChunk(
  note: string,
  progress: number,
  isPortrait: boolean,
): {
  chunkText: string;
  words: string[];
  highlightedCount: number;
  chunkIndex: number;
  totalChunks: number;
} {
  const maxChars = isPortrait ? 58 : 96;
  const chunks = splitCaptionChunks(note, maxChars);
  if (!chunks.length) {
    return { chunkText: '', words: [], highlightedCount: 0, chunkIndex: 0, totalChunks: 0 };
  }

  const clamped = Math.max(0, Math.min(0.9999, progress));
  const weights = chunks.map((c) => Math.max(1, estimateSyllables(c)));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cursor = 0;
  let chunkIndex = chunks.length - 1;
  let localProgress = 1;
  for (let i = 0; i < chunks.length; i++) {
    const frac = weights[i] / totalWeight;
    if (clamped < cursor + frac || i === chunks.length - 1) {
      chunkIndex = i;
      localProgress = frac > 0 ? Math.max(0, Math.min(1, (clamped - cursor) / frac)) : 1;
      break;
    }
    cursor += frac;
  }

  const chunkText = chunks[chunkIndex];
  const words = chunkText.split(/\s+/).filter(Boolean);
  const highlightedCount = Math.max(1, Math.min(words.length, Math.ceil(words.length * Math.min(1, localProgress * 1.06))));
  return { chunkText, words, highlightedCount, chunkIndex, totalChunks: chunks.length };
}

/**
 * Snaps beat start/end boundaries to real spoken pause endpoints detected in voiceover audio
 * while keeping contiguous, monotonic windows spanning 0.0 -> totalDuration.
 */
export function alignBeatsToPauseTimestamps(
  beats: BeatItem[],
  pauseEnds: number[],
  totalDuration: number,
  maxSnapSec = 3.0,
): BeatItem[] {
  const dur = Math.max(2, Number(totalDuration) || 90);
  if (!beats.length) return [];
  const base = recalculateBeatTimings(beats, dur);
  if (base.length <= 1 || !pauseEnds.length) return base;

  const sortedPauses = Array.from(new Set(pauseEnds.filter((p) => Number.isFinite(p) && p > 0.6 && p < dur - 0.6))).sort(
    (a, b) => a - b,
  );
  if (!sortedPauses.length) return base;

  // Fast-path: when exact inter-sentence pause count matches beat boundary count within 3.2s each
  if (
    sortedPauses.length === base.length - 1 &&
    sortedPauses.every((p, idx) => Math.abs(p - base[idx + 1].t_start) <= 3.2) &&
    sortedPauses.every((p, idx) => (idx === 0 ? p >= 0.85 : p - sortedPauses[idx - 1] >= 0.85)) &&
    dur - sortedPauses[sortedPauses.length - 1] >= 0.85
  ) {
    const exactBounds = [0, ...sortedPauses.map((p) => Number(p.toFixed(2))), Number(dur.toFixed(2))];
    return base.map((beat, idx) => {
      const tStart = exactBounds[idx];
      const tEnd = exactBounds[idx + 1];
      return {
        ...beat,
        index: idx + 1,
        t_start: tStart,
        t_end: tEnd,
        weight: Math.max(2, Math.round((tEnd - tStart) * 10)),
      };
    });
  }

  const boundaries: number[] = [0];
  const usedPauses = new Set<number>();

  for (let i = 1; i < base.length; i++) {
    const est = base[i].t_start;
    const prevBound = boundaries[i - 1];
    const minAllowed = prevBound + 0.85;
    const maxAllowed = dur - (base.length - i) * 0.85;

    let bestPause: number | null = null;
    let bestDist = Infinity;
    for (const p of sortedPauses) {
      if (usedPauses.has(p) || p < minAllowed || p > maxAllowed) continue;
      const dist = Math.abs(p - est);
      if (dist <= maxSnapSec && dist < bestDist) {
        bestDist = dist;
        bestPause = p;
      }
    }

    if (bestPause !== null) {
      usedPauses.add(bestPause);
      boundaries.push(Number(bestPause.toFixed(2)));
    } else {
      boundaries.push(Number(Math.max(minAllowed, Math.min(maxAllowed, est)).toFixed(2)));
    }
  }
  boundaries.push(Number(dur.toFixed(2)));

  return base.map((beat, idx) => {
    const tStart = boundaries[idx];
    const tEnd = boundaries[idx + 1];
    return {
      ...beat,
      index: idx + 1,
      t_start: tStart,
      t_end: tEnd,
      weight: Math.max(2, Math.round((tEnd - tStart) * 10)),
    };
  });
}

export function rebuildBeatsFromScript(
  voScript: string,
  title: string,
  durationSeconds: number,
  existingBeats?: BeatItem[],
): BeatItem[] {
  const sentences = splitSentences(voScript || title || 'Documentary');
  const list = sentences.length ? sentences : [title || 'Documentary'];
  const vintageIdx = list.length >= 5 ? Math.floor(list.length * 0.68) : -1;

  const rawBeats: BeatItem[] = list.map((sent, i) => {
    const prev = existingBeats && existingBeats[i] && existingBeats[i].note === sent ? existingBeats[i] : undefined;
    const defaultRecipe: BeatRecipe =
      i === list.length - 1
        ? 'TITLE_GLITCH'
        : i === vintageIdx
          ? 'VINTAGE_2D_INSERT'
          : MID_RECIPES[i % MID_RECIPES.length];
    const recipe = prev?.recipe ?? defaultRecipe;
    const defaultMotion: BeatMotion =
      recipe === 'TITLE_GLITCH'
        ? 'static'
        : i % 3 === 0
          ? 'zoom_in'
          : i % 3 === 1
            ? 'pan_right'
            : 'zoom_out';
    const syllables = estimateSyllables(sent);
    return {
      id: prev?.id ?? `beat-${i + 1}-${slugify(sent).slice(0, 10)}`,
      index: i + 1,
      t_start: 0,
      t_end: 0,
      recipe,
      motion: prev?.motion ?? defaultMotion,
      label: prev?.label ?? deriveBeatLabel(sent, i + 1),
      note: sent,
      weight: prev?.weight ?? syllables,
      sfxWhoosh: prev?.sfxWhoosh ?? i > 0,
      sfxType: prev?.sfxType ?? true,
      sfxThud: prev?.sfxThud ?? recipe === 'STAMP',
    };
  });

  return recalculateBeatTimings(rawBeats, durationSeconds);
}

export function splitBeatAt(beats: BeatItem[], beatId: string, totalDuration: number): BeatItem[] {
  const idx = beats.findIndex((b) => b.id === beatId);
  if (idx === -1) return beats;
  const target = beats[idx];
  const text = target.note.trim();
  const words = text.split(/\s+/).filter(Boolean);

  let firstPart = text;
  let secondPart = '';
  if (words.length >= 4) {
    // Prefer splitting cleanly near a comma, semicolon, or conjunction around the middle
    const mid = Math.floor(text.length / 2);
    const commaCandidates = [
      ...Array.from(text.matchAll(/[,;—–]\s+/g)),
      ...Array.from(text.matchAll(/\s+(?:and|while|but|yet|before|after)\s+/gi)),
    ];
    let bestIdx = -1;
    let bestDist = Infinity;
    for (const m of commaCandidates) {
      if (m.index !== undefined && m.index > text.length * 0.22 && m.index < text.length * 0.78) {
        const dist = Math.abs(m.index - mid);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = m.index + (m[0].startsWith(',') || m[0].startsWith(';') ? 1 : 0);
        }
      }
    }
    if (bestIdx > 0) {
      firstPart = text.slice(0, bestIdx).trim();
      secondPart = text.slice(bestIdx).replace(/^[,;—–\s]+/, '').trim();
    } else {
      const halfWords = Math.ceil(words.length / 2);
      firstPart = words.slice(0, halfWords).join(' ');
      secondPart = words.slice(halfWords).join(' ');
    }
  } else {
    secondPart = text;
  }

  const stamp = Date.now();
  const firstBeat: BeatItem = {
    ...target,
    note: firstPart,
    weight: Math.max(2, estimateSyllables(firstPart)),
  };
  const nextRecipe: BeatRecipe =
    target.recipe === 'TITLE_GLITCH'
      ? 'TITLE_GLITCH'
      : MID_RECIPES[(idx + 1) % MID_RECIPES.length];
  const secondBeat: BeatItem = {
    ...target,
    id: `beat-split-${stamp}-${idx + 2}`,
    recipe: nextRecipe,
    label: deriveBeatLabel(secondPart, idx + 2),
    note: secondPart,
    weight: Math.max(2, estimateSyllables(secondPart)),
    sfxWhoosh: true,
    sfxType: target.sfxType,
    sfxThud: nextRecipe === 'STAMP',
  };

  const next = [...beats.slice(0, idx), firstBeat, secondBeat, ...beats.slice(idx + 1)];
  return recalculateBeatTimings(next, totalDuration);
}

export function mergeBeatWithNext(beats: BeatItem[], beatId: string, totalDuration: number): BeatItem[] {
  const idx = beats.findIndex((b) => b.id === beatId);
  if (idx === -1 || idx >= beats.length - 1) return beats;
  const current = beats[idx];
  const following = beats[idx + 1];
  const mergedNote = `${current.note.trim()} ${following.note.trim()}`.trim();
  const merged: BeatItem = {
    ...current,
    note: mergedNote,
    weight: Math.max(2, current.weight + following.weight),
    sfxThud: current.sfxThud || following.sfxThud,
  };
  const next = [...beats.slice(0, idx), merged, ...beats.slice(idx + 2)];
  return recalculateBeatTimings(next, totalDuration);
}

export function moveBeat(
  beats: BeatItem[],
  beatId: string,
  direction: -1 | 1,
  totalDuration: number,
): BeatItem[] {
  const idx = beats.findIndex((b) => b.id === beatId);
  const swapIdx = idx + direction;
  if (idx === -1 || swapIdx < 0 || swapIdx >= beats.length) return beats;
  const copy = [...beats];
  [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
  return recalculateBeatTimings(copy, totalDuration);
}

export function duplicateBeat(beats: BeatItem[], beatId: string, totalDuration: number): BeatItem[] {
  const idx = beats.findIndex((b) => b.id === beatId);
  if (idx === -1) return beats;
  const src = beats[idx];
  const dup: BeatItem = {
    ...src,
    id: `beat-dup-${Date.now()}-${idx + 2}`,
    sfxWhoosh: true,
  };
  const next = [...beats.slice(0, idx + 1), dup, ...beats.slice(idx + 1)];
  return recalculateBeatTimings(next, totalDuration);
}

export function addCustomBeat(beats: BeatItem[], totalDuration: number, afterBeatId?: string): BeatItem[] {
  const insertAt = afterBeatId ? beats.findIndex((b) => b.id === afterBeatId) + 1 : beats.length;
  const pos = insertAt > 0 ? insertAt : beats.length;
  const newBeat: BeatItem = {
    id: `beat-custom-${Date.now()}`,
    index: pos + 1,
    t_start: 0,
    t_end: 0,
    recipe: pos === 0 ? 'REVEAL_PHOTO' : 'DOC_FOCUS',
    motion: 'zoom_in',
    label: `EVIDENCE BEAT ${pos + 1}`,
    note: 'Add spoken narration or archival evidence note here.',
    weight: 10,
    sfxWhoosh: true,
    sfxType: true,
    sfxThud: false,
  };
  const next = [...beats.slice(0, pos), newBeat, ...beats.slice(pos)];
  return recalculateBeatTimings(next, totalDuration);
}

export function deleteBeat(beats: BeatItem[], beatId: string, totalDuration: number): BeatItem[] {
  if (beats.length <= 1) return beats;
  const next = beats.filter((b) => b.id !== beatId);
  return recalculateBeatTimings(next, totalDuration);
}

export function applySmartRecipeVariety(beats: BeatItem[]): BeatItem[] {
  return beats.map((b, i) => {
    const txt = `${b.label} ${b.note}`;
    let recipe: BeatRecipe;
    if (i === beats.length - 1 && beats.length > 1) {
      recipe = 'TITLE_GLITCH';
    } else if (i === 0) {
      recipe = 'REVEAL_PHOTO';
    } else if (/\b(1[6-9]\d{2}|20[0-3]\d)\b/.test(txt)) {
      recipe = 'YEAR_CARD';
    } else if (/\b(audit|evict|ban|classified|verified|enforc|violat|arrest|sanction|secret)\w*\b/i.test(txt)) {
      recipe = 'STAMP';
    } else if (/\b(\d+%|percent|million|billion|thousand|ringgit|dollar|ceiling|income|statistic)\b/i.test(txt)) {
      recipe = 'DOC_FOCUS';
    } else if (/\b(network|route|corridor|border|link|across|hub|chain|map)\w*\b/i.test(txt)) {
      recipe = 'CONNECT';
    } else if (/\b(official|minister|archduke|colonel|director|pilot|tenant|family|families)\w*\b/i.test(txt)) {
      recipe = 'NAME_TAG';
    } else {
      recipe = MID_RECIPES[i % MID_RECIPES.length];
    }
    return {
      ...b,
      recipe,
      label: deriveBeatLabel(b.note, i + 1),
      sfxType: true,
      sfxThud: recipe === 'STAMP',
    };
  });
}

export const DEFAULT_VIDEO_SETTINGS: AdvancedVideoSettings = {
  fps: 30,
  quality: 'balanced_crf24',
  motionIntensity: 'documentary',
  cardTiltDeg: 4,
  filmGrain: 'subtle',
  vignette: 'cinema',
  accentOverride: '',
  musicMood: 'dark_tension',
  loudnessLufs: -14,
  enableHeartbeat: true,
  enableProjectorSfx: true,
};

export function createInitialProject(): DocumentaryProject {
  const starter = CURATED_TOPICS[0];
  const duration = 90;
  const beats = rebuildBeatsFromScript(starter.starterScript || starter.premise, starter.title, duration);
  return {
    id: 'proj-sarajevo-1914',
    updatedAt: new Date().toISOString(),
    title: starter.title,
    subtitle: starter.subtitle,
    category: starter.category,
    aspect: '16:9',
    duration,
    wpm: 140,
    surface: starter.surface,
    premise: starter.premise,
    voFilename: 'vo.mp3',
    voScript: starter.starterScript || '',
    beats,
    scriptManuallyEdited: false,
    autoBeatsForGemini: true,
    productionEngine: 'master_cinema',
    includeVintageInsert: true,
    videoSettings: { ...DEFAULT_VIDEO_SETTINGS },
  };
}

export function extractJsonFromText(rawText: string): unknown {
  const s = String(rawText || '').trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence ? fence[1].trim() : s;
  try {
    return JSON.parse(candidate);
  } catch {
    // Fallback to outermost array or object slice
  }
  const a0 = candidate.indexOf('[');
  const a1 = candidate.lastIndexOf(']');
  const o0 = candidate.indexOf('{');
  const o1 = candidate.lastIndexOf('}');
  if (a0 !== -1 && (o0 === -1 || a0 < o0) && a1 > a0) {
    return JSON.parse(candidate.slice(a0, a1 + 1));
  }
  if (o0 !== -1 && o1 > o0) {
    return JSON.parse(candidate.slice(o0, o1 + 1));
  }
  throw new Error('No valid JSON structure found in pasted content.');
}

export interface ParsedTopicPackResult {
  topics: TopicOption[];
  importedCount: number;
}

export function parseTopicPackPayload(
  rawInput: string,
  fallbackSurface: SurfaceId = 'map_board',
): ParsedTopicPackResult {
  const parsed = extractJsonFromText(rawInput);

  let rawList: unknown[] = [];
  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.topics)) {
      rawList = obj.topics;
    } else if (typeof obj.title === 'string' && obj.title.trim()) {
      rawList = [obj];
    }
  }

  const topics: TopicOption[] = rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const title = String(item.title || '').trim();
      if (!title) return null;

      const rawSubtitle = String(item.subtitle || 'INVESTIGATION').trim().toUpperCase().slice(0, 36);
      const rawCat = String(item.category || '').trim().toLowerCase();
      const category: TopicCategory = VALID_CATEGORIES.has(rawCat)
        ? (rawCat as TopicCategory)
        : 'recent_news';

      const rawSurf = String(item.surface || '').trim().toLowerCase();
      const surface: SurfaceId = rawSurf in SURFACE_CONFIG ? (rawSurf as SurfaceId) : fallbackSurface;

      const premise = String(item.premise || '').trim() || `Investigative documentary exploring ${title}.`;

      const voiceObj =
        item.voiceover && typeof item.voiceover === 'object'
          ? (item.voiceover as Record<string, unknown>)
          : null;
      const rawScript =
        (typeof item.voScript === 'string' && item.voScript) ||
        (typeof item.vo_script === 'string' && item.vo_script) ||
        (typeof item.starterScript === 'string' && item.starterScript) ||
        (typeof item.script === 'string' && item.script) ||
        (typeof voiceObj?.clean_script_without_beats === 'string' && voiceObj.clean_script_without_beats) ||
        '';
      const cleanedScript = cleanVoScript(rawScript);

      const rawId = typeof item.id === 'string' && item.id.trim() ? slugify(item.id) : slugify(title);
      const option: TopicOption = {
        id: `imported-${rawId}-${idx + 1}`,
        title,
        subtitle: rawSubtitle || 'INVESTIGATION',
        category,
        surface,
        premise,
        ...(cleanedScript ? { starterScript: cleanedScript } : {}),
        source: 'imported',
      };
      return option;
    })
    .filter((t): t is TopicOption => t !== null);

  if (topics.length === 0) {
    throw new Error('No valid topics with a title were found in the pasted JSON.');
  }

  return {
    topics,
    importedCount: topics.length,
  };
}

export interface UnpackedVoResult {
  mode: 'json' | 'plain_text';
  patch: Partial<DocumentaryProject>;
  wordCount: number;
}

export function unpackVoPayload(rawInput: string): UnpackedVoResult {
  const txt = String(rawInput || '').trim();
  if (!txt) {
    throw new Error('Paste a JSON VO pack or plain narration script first.');
  }

  try {
    const parsed = extractJsonFromText(txt) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Expected a JSON object.');
    }

    const patch: Partial<DocumentaryProject> = {};
    const projectObj = (parsed.project && typeof parsed.project === 'object' ? parsed.project : null) as Record<
      string,
      unknown
    > | null;
    const voObj = (parsed.voiceover && typeof parsed.voiceover === 'object' ? parsed.voiceover : null) as Record<
      string,
      unknown
    > | null;

    const title = (parsed.title ?? projectObj?.title) as string | undefined;
    if (typeof title === 'string' && title.trim()) patch.title = title.trim();

    const subtitle = (parsed.subtitle ?? projectObj?.subtitle) as string | undefined;
    if (typeof subtitle === 'string' && subtitle.trim()) patch.subtitle = subtitle.trim();

    const premise = (parsed.premise ?? projectObj?.premise) as string | undefined;
    if (typeof premise === 'string' && premise.trim()) patch.premise = premise.trim();

    const aspect = (parsed.aspect_ratio ?? parsed.aspect ?? projectObj?.aspect_ratio) as string | undefined;
    if (aspect && aspect in FORMAT_CONFIG) patch.aspect = aspect as AspectRatio;

    const dur = Number(parsed.duration_seconds ?? parsed.duration ?? projectObj?.duration_seconds);
    if (Number.isFinite(dur) && dur >= 10 && dur <= 3600) patch.duration = Number(dur.toFixed(2));

    const surf = (parsed.surface ??
      ((parsed.evidence_board as Record<string, unknown> | undefined)?.surface as Record<string, unknown> | undefined)
        ?.id) as string | undefined;
    if (surf && surf in SURFACE_CONFIG) patch.surface = surf as SurfaceId;

    const cat = (parsed.category ?? projectObj?.category) as string | undefined;
    if (cat && VALID_CATEGORIES.has(cat)) {
      patch.category = cat as TopicCategory;
    }

    const voText =
      (typeof parsed.voScript === 'string' && parsed.voScript) ||
      (typeof parsed.vo_script === 'string' && parsed.vo_script) ||
      (typeof voObj?.clean_script_without_beats === 'string' && voObj.clean_script_without_beats) ||
      '';

    if (voText.trim()) {
      patch.voScript = cleanVoScript(voText);
      patch.scriptManuallyEdited = true;
    }

    if (Array.isArray((parsed.evidence_board as Record<string, unknown> | undefined)?.beats)) {
      const incoming = (parsed.evidence_board as { beats: Array<Record<string, unknown>> }).beats;
      const mapped: BeatItem[] = incoming
        .filter((b) => b && typeof b.note === 'string')
        .map((b, idx) => {
          const rec = typeof b.recipe === 'string' && VALID_RECIPES.has(b.recipe) ? (b.recipe as BeatRecipe) : 'DOC_FOCUS';
          return {
            id: `imported-beat-${idx + 1}`,
            index: idx + 1,
            t_start: Number(b.t_start) || 0,
            t_end: Number(b.t_end) || 0,
            recipe: rec,
            label: typeof b.label === 'string' && b.label.trim() ? b.label.trim() : deriveBeatLabel(String(b.note), idx + 1),
            note: String(b.note).trim(),
            weight: estimateSyllables(String(b.note)),
            sfxWhoosh: idx > 0,
            sfxType: true,
            sfxThud: rec === 'STAMP',
          };
        });
      if (mapped.length) {
        patch.beats = recalculateBeatTimings(mapped, patch.duration ?? 90);
      }
    }

    if (!patch.title && !patch.voScript) {
      throw new Error('JSON did not contain a title or voScript field.');
    }

    return {
      mode: 'json',
      patch,
      wordCount: countWords(patch.voScript || ''),
    };
  } catch {
    const cleaned = cleanVoScript(txt);
    return {
      mode: 'plain_text',
      patch: { voScript: cleaned, scriptManuallyEdited: true },
      wordCount: countWords(cleaned),
    };
  }
}

export function buildCues(project: DocumentaryProject) {
  const dur = Number(project.duration) || 90;
  const vs = project.videoSettings || DEFAULT_VIDEO_SETTINGS;
  const vintageBeats =
    project.includeVintageInsert && vs.enableProjectorSfx
      ? project.beats.filter((b) => b.recipe === 'VINTAGE_2D_INSERT')
      : [];

  return {
    duration: dur,
    music_mood: vs.musicMood,
    heartbeat: vs.enableHeartbeat,
    whoosh: project.beats.filter((b) => b.sfxWhoosh).map((b) => b.t_start),
    type: project.beats
      .filter((b) => b.sfxType)
      .map((b) => [b.t_start, Math.max(8, (b.label || 'TAG').length)]),
    title_bell: project.beats
      .filter((b) => b.sfxType && (b.recipe === 'TITLE_GLITCH' || b.recipe === 'YEAR_CARD' || b.index === 1))
      .map((b) => Number((b.t_start + Math.min(1.2, Math.max(8, (b.label || 'TAG').length) / 22)).toFixed(2))),
    thud: project.beats
      .filter((b) => b.sfxThud)
      .map((b) => Number((b.t_start + 0.25).toFixed(2))),
    shot: project.beats
      .filter((b) => (project.includeVintageInsert && b.recipe === 'VINTAGE_2D_INSERT') || b.recipe === 'STAMP')
      .map((b) => Number((b.t_start + Math.max(0.25, (b.t_end - b.t_start) * 0.55)).toFixed(2))),
    scratch: project.beats
      .filter((b) => b.recipe === 'DOC_FOCUS' || b.recipe === 'CONNECT' || b.recipe === 'NETWORK_REVEAL')
      .map((b) => [Number((b.t_start + 0.15).toFixed(2)), 0.45]),
    film: vintageBeats.map((b) => [b.t_start, b.t_end]),
    engine: vintageBeats.map((b) => [
      b.t_start,
      Number((b.t_start + Math.max(0.4, (b.t_end - b.t_start) * 0.55)).toFixed(2)),
    ]),
    tension: [Number((dur * 0.25).toFixed(1)), Number((dur * 0.72).toFixed(1))],
  };
}

export function buildBrief(project: DocumentaryProject) {
  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const surf = SURFACE_CONFIG[project.surface] || SURFACE_CONFIG.map_board;
  const vs = project.videoSettings || DEFAULT_VIDEO_SETTINGS;
  const crf = vs.quality === 'master_crf18' ? 18 : vs.quality === 'draft_crf28' ? 28 : 24;
  const vintageBeat = project.includeVintageInsert
    ? project.beats.find((b) => b.recipe === 'VINTAGE_2D_INSERT')
    : undefined;

  return {
    template_brand: BRAND_NAME,
    opening_banner: '# **PIPELINE POWERED BY AvEsLuTion**',
    schema_version: '6.3.0',
    production_engine: project.productionEngine,
    include_vintage_insert: project.includeVintageInsert,
    voice_generator: VOICE_REPO_URL,
    project: {
      title: project.title,
      subtitle: project.subtitle,
      category: project.category,
      aspect_ratio: project.aspect,
      resolution: fmt.res,
      fps: vs.fps,
      duration_seconds: Number(project.duration),
      target_wpm: project.wpm,
      premise: project.premise,
    },
    render_settings: {
      fps: vs.fps,
      crf,
      quality_preset: vs.quality,
      motion_intensity: vs.motionIntensity,
      card_tilt_deg: vs.cardTiltDeg,
      film_grain: vs.filmGrain,
      vignette: vs.vignette,
    },
    audio_mastering: {
      music_mood: vs.musicMood,
      loudness_lufs: vs.loudnessLufs,
      heartbeat_pulse: vs.enableHeartbeat,
      projector_sfx: vs.enableProjectorSfx,
    },
    voiceover: {
      filename: project.voFilename || 'vo.mp3',
      clean_script_without_beats: project.voScript,
      word_count: countWords(project.voScript),
    },
    evidence_board: {
      autonomous_beat_direction: project.autoBeatsForGemini,
      ...(vintageBeat
        ? {
            vintage_insert_window: {
              beat_index: vintageBeat.index,
              t_start: vintageBeat.t_start,
              t_end: vintageBeat.t_end,
              start_frame: Math.round(vintageBeat.t_start * vs.fps),
              end_frame: Math.round(vintageBeat.t_end * vs.fps),
            },
          }
        : {}),
      surface: {
        id: project.surface,
        name: surf.name,
        pattern: surf.pattern,
        hex: surf.hex,
        card_hex: surf.cardHex,
        ink_hex: surf.inkHex,
        card_dark: Boolean(surf.cardDark),
        bg_bgr: surf.bgr,
      },
      accent_color_hex: vs.accentOverride || surf.accentHex,
      beats: project.beats.map((b) => ({
        index: b.index,
        t_start: b.t_start,
        t_end: b.t_end,
        recipe: b.recipe,
        motion: b.motion || 'zoom_in',
        label: b.label,
        note: b.note,
        sfx: {
          whoosh: b.sfxWhoosh,
          typewriter: b.sfxType,
          thud: b.sfxThud,
        },
      })),
    },
    audio_cues: buildCues(project),
  };
}

export function buildSoundBedPy(): string {
  return [
    `# ${BRAND_NAME}: Procedural Documentary Sound Bed & SFX Synthesizer`,
    'import json, sys, wave',
    'import numpy as np',
    '',
    'c = json.load(open(sys.argv[1], encoding="utf-8"))',
    'sr = 48000',
    'D = max(1.0, float(c["duration"]))',
    'n = int(sr * D)',
    't = np.arange(n) / sr',
    'rng = np.random.default_rng(7)',
    'mood = str(c.get("music_mood", "dark_tension"))',
    '',
    'if mood == "silent":',
    '    x = np.zeros(n, dtype=np.float64)',
    'else:',
    '    if mood == "newsroom_pulse":',
    '        freqs = [(65.4, 0.9), (98.0, 0.6), (130.8, 0.4), (196.0, 0.22)]',
    '        lfo = 0.55 + 0.45 * np.sin(2 * np.pi * t * 1.25) ** 2',
    '    elif mood == "archival_minimal":',
    '        freqs = [(55.0, 0.75), (82.4, 0.45), (110.0, 0.28)]',
    '        lfo = 0.65 + 0.35 * np.sin(2 * np.pi * t / 28.0) ** 2',
    '    else:',
    '        freqs = [(55.0, 1.0), (65.4, 0.55), (82.4, 0.45), (110.0, 0.30)]',
    '        lfo = 0.5 + 0.5 * np.sin(2 * np.pi * t / 23.0) ** 2',
    '    pad = sum(a * np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * 0.07 * t) * 2.0) for f, a in freqs)',
    '    pad *= lfo * np.clip(t / 2.5, 0, 1) * np.clip((D - t) / 2.0, 0, 1)',
    '    for p in c.get("tension", []):',
    '        pad *= 1.0 + 0.55 * np.exp(-((t - float(p)) / 5.0) ** 2)',
    '    x = pad / (np.abs(pad).max() + 1e-9) * (0.11 if mood == "archival_minimal" else 0.15)',
    '',
    'if c.get("heartbeat", True) and mood != "silent" and D > 8.0:',
    '    for b in np.arange(6.0, max(6.1, D - 2.0), 1.25):',
    '        i = int(b * sr)',
    '        L = min(int(0.24 * sr), max(0, n - i))',
    '        if L > 0:',
    '            u = np.arange(L) / sr',
    '            x[i:i + L] += 0.07 * np.sin(2 * np.pi * 48 * u) * np.exp(-u * 18)',
    '',
    'def add(sig, at, gain):',
    '    i = int(float(at) * sr)',
    '    e = min(n, i + len(sig))',
    '    if i < e and i >= 0:',
    '        x[i:e] += gain * sig[:e - i]',
    '',
    'def whoosh(d=0.52):',
    '    L = int(d * sr)',
    '    r = rng.normal(0, 1, L)',
    '    env = np.sin(np.linspace(0, np.pi, L)) ** 2',
    '    y = np.zeros(L)',
    '    a = 0.0',
    '    for k in range(L):',
    '        a += (0.02 + 0.25 * env[k]) * (r[k] - a)',
    '        y[k] = a',
    '    return y * env / (np.abs(y).max() + 1e-9)',
    '',
    'tt = np.arange(int(1.0 * sr)) / sr',
    'thud = np.sin(2 * np.pi * (72 * np.exp(-tt * 6) + 38) * tt) * np.exp(-tt * 7) + 0.28 * rng.normal(0, 1, len(tt)) * np.exp(-tt * 42)',
    'shot = rng.normal(0, 1, len(tt)) * np.exp(-tt * 10) + 0.75 * np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 4.5)',
    'bt = np.arange(int(0.45 * sr)) / sr',
    'bell = (np.sin(2 * np.pi * 2480 * bt) * np.exp(-bt * 9.5) + 0.35 * np.sin(2 * np.pi * 4970 * bt) * np.exp(-bt * 16.0)) * 0.42',
    'click = lambda: rng.normal(0, 1, int(0.032 * sr)) * np.exp(-np.arange(int(0.032 * sr)) / sr * 240)',
    '',
    'W = whoosh()',
    'for a in c.get("whoosh", []):',
    '    add(W, a, 0.22)',
    'for s, k in c.get("type", []):',
    '    for j in range(min(26, int(k))):',
    '        jitter = float(rng.uniform(-0.008, 0.012))',
    '        add(click(), max(0.0, float(s) + j / 22.0 + jitter), 0.13)',
    'for b_at in c.get("title_bell", []):',
    '    add(bell, b_at, 0.16)',
    'for a in c.get("thud", []):',
    '    add(thud, a, 0.48)',
    'for a in c.get("shot", []):',
    '    add(shot, a, 0.36)',
    'for a, d in c.get("scratch", []):',
    '    L = max(1, int(float(d) * sr))',
    '    add(rng.normal(0, 1, L) * 0.45 * (1 + np.sin(np.arange(L) / sr * 90)), a, 0.04)',
    'for a, b in c.get("film", []):',
    '    i, j = max(0, int(float(a) * sr)), min(n, int(float(b) * sr))',
    '    if j > i:',
    '        x[i:j] *= 0.55',
    '        L = j - i',
    '        seg = np.zeros(L)',
    '        for k in range(int(L / sr * 24)):',
    '            p = int(k * sr / 24)',
    '            m = int(0.012 * sr)',
    '            if p + m < L:',
    '                seg[p:p + m] += rng.normal(0, 1, m) * np.exp(-np.arange(m) / sr * 400)',
    '        x[i:j] += seg * 0.055 + rng.normal(0, 1, L) * 0.015',
    'for a, b in c.get("engine", []):',
    '    i, j = max(0, int(float(a) * sr)), min(n, int(float(b) * sr))',
    '    if j > i:',
    '        u = np.arange(j - i) / sr',
    '        x[i:j] += np.sin(2 * np.pi * 38 * u) * (np.sin(2 * np.pi * 9 * u) > 0) * 0.09',
    '',
    'with wave.open(sys.argv[2], "wb") as w:',
    '    w.setnchannels(1)',
    '    w.setsampwidth(2)',
    '    w.setframerate(sr)',
    '    w.writeframes((np.clip(x, -1.0, 1.0) * 32767).astype(np.int16).tobytes())',
  ].join('\n');
}

export function buildRenderAllPy(): string {
  return [
    `# ${BRAND_NAME}: Aspect-Aware 1080p MP4 Documentary Renderer`,
    '# Usage: python3 render_all.py  (requires pillow, numpy, ffmpeg)',
    '# Optional: drop archival images into assets/beat_01.png (or .jpg) to composite automatically.',
    'import glob, json, math, os, re, subprocess, sys, textwrap',
    'import numpy as np',
    'from PIL import Image, ImageDraw, ImageFont',
    '',
    'brief_files = sorted(glob.glob("aveslution_*_brief.json"))',
    'if not brief_files:',
    '    sys.exit("No aveslution_*_brief.json found in current directory.")',
    'brief = json.load(open(brief_files[0], encoding="utf-8"))',
    'proj = brief["project"]',
    'board = brief["evidence_board"]',
    'render_cfg = brief.get("render_settings", {})',
    'audio_cfg = brief.get("audio_mastering", {})',
    'beats = [dict(b) for b in board["beats"]]',
    'W, H = [int(v) for v in proj.get("resolution", "1920x1080").split("x")]',
    'FPS = int(proj.get("fps", 30))',
    'DUR = max(1.0, float(proj.get("duration_seconds", 90.0)))',
    'IS_PORTRAIT = H > W',
    'PAD = int(W * 0.055)',
    'SCALE = min(W, H) / 1080.0',
    '',
    'def probe_audio_duration(path):',
    '    try:',
    '        out = subprocess.check_output(',
    '            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path],',
    '            text=True',
    '        ).strip()',
    '        val = float(out)',
    '        return val if val > 0.5 else None',
    '    except Exception:',
    '        return None',
    '',
    'def detect_vo_pauses(path):',
    '    try:',
    '        res = subprocess.run(',
    '            ["ffmpeg", "-i", path, "-af", "silencedetect=n=-32dB:d=0.22", "-f", "null", "-"],',
    '            capture_output=True, text=True',
    '        )',
    '        return [float(x) for x in re.findall(r"silence_end: ([\\d.]+)", res.stderr)]',
    '    except Exception:',
    '        return []',
    '',
    'def est_syllables(s):',
    '    words = re.findall(r"[A-Za-z0-9\']+", str(s or ""))',
    '    if not words:',
    '        return 1',
    '    tot = 0',
    '    for w in words:',
    '        vg = len(re.findall(r"[aeiouy]+", w.lower()))',
    '        tot += max(1, vg) + (2 if re.search(r"\\d", w) else 0)',
    '    return max(1, tot)',
    '',
    'def align_beats_to_vo(beats_list, vo_path, target_dur):',
    '    if not beats_list:',
    '        return beats_list',
    '    prev_dur = max(0.5, float(beats_list[-1].get("t_end", target_dur)))',
    '    scale = target_dur / prev_dur',
    '    for i, b in enumerate(beats_list):',
    '        b["t_start"] = round(float(b["t_start"]) * scale, 2)',
    '        b["t_end"] = round(target_dur if i == len(beats_list) - 1 else float(b["t_end"]) * scale, 2)',
    '    pauses = [p for p in detect_vo_pauses(vo_path) if 0.6 < p < target_dur - 0.6]',
    '    if len(beats_list) <= 1 or not pauses:',
    '        return beats_list',
    '    if len(pauses) == len(beats_list) - 1 and all(abs(pauses[i] - float(beats_list[i + 1]["t_start"])) <= 3.2 for i in range(len(pauses))):',
    '        bounds = [0.0] + [round(p, 2) for p in pauses] + [round(target_dur, 2)]',
    '    else:',
    '        bounds = [0.0]',
    '        used = set()',
    '        for i in range(1, len(beats_list)):',
    '            est = float(beats_list[i]["t_start"])',
    '            lo = bounds[-1] + 0.85',
    '            hi = target_dur - (len(beats_list) - i) * 0.85',
    '            best, best_d = None, 1e9',
    '            for p in pauses:',
    '                if p in used or p < lo or p > hi:',
    '                    continue',
    '                d = abs(p - est)',
    '                if d <= 3.0 and d < best_d:',
    '                    best, best_d = p, d',
    '            if best is not None:',
    '                used.add(best)',
    '                bounds.append(round(best, 2))',
    '            else:',
    '                bounds.append(round(max(lo, min(hi, est)), 2))',
    '        bounds.append(round(target_dur, 2))',
    '    for i, b in enumerate(beats_list):',
    '        b["t_start"] = bounds[i]',
    '        b["t_end"] = bounds[i + 1]',
    '    return beats_list',
    '',
    'vo = brief["voiceover"].get("filename", "vo.mp3")',
    'if not os.path.exists(vo):',
    '    for cand in ("vo.wav", "vo.mp3", "vo.m4a"):',
    '        if os.path.exists(cand):',
    '            vo = cand',
    '            break',
    '',
    'if os.path.exists(vo):',
    '    real_dur = probe_audio_duration(vo)',
    '    if real_dur:',
    '        DUR = round(real_dur, 2)',
    '    beats = align_beats_to_vo(beats, vo, DUR)',
    '',
    'def sync_cues_with_beats(cues_path, beats_list, dur_val):',
    '    if not os.path.exists(cues_path):',
    '        return',
    '    cues = json.load(open(cues_path, encoding="utf-8"))',
    '    cues["duration"] = dur_val',
    '    cues["whoosh"] = [b["t_start"] for b in beats_list if b.get("sfx", {}).get("whoosh")]',
    '    cues["type"] = [[b["t_start"], max(8, len(str(b.get("label", "TAG"))))] for b in beats_list if b.get("sfx", {}).get("typewriter")]',
    '    cues["title_bell"] = [round(b["t_start"] + min(1.2, max(8, len(str(b.get("label", "TAG")))) / 22.0), 2) for b in beats_list if b.get("sfx", {}).get("typewriter") and (b.get("recipe") in ("TITLE_GLITCH", "YEAR_CARD") or int(b.get("index", 0)) == 1)]',
    '    cues["thud"] = [round(b["t_start"] + 0.25, 2) for b in beats_list if b.get("sfx", {}).get("thud")]',
    '    cues["scratch"] = [[round(b["t_start"] + 0.15, 2), 0.45] for b in beats_list if b.get("recipe") in ("DOC_FOCUS", "CONNECT", "NETWORK_REVEAL")]',
    '    v_beats = [b for b in beats_list if b.get("recipe") == "VINTAGE_2D_INSERT"] if brief.get("include_vintage_insert", True) and audio_cfg.get("projector_sfx", True) else []',
    '    cues["film"] = [[b["t_start"], b["t_end"]] for b in v_beats]',
    '    cues["engine"] = [[b["t_start"], round(b["t_start"] + max(0.4, (b["t_end"] - b["t_start"]) * 0.55), 2)] for b in v_beats]',
    '    cues["tension"] = [round(dur_val * 0.25, 1), round(dur_val * 0.72, 1)]',
    '    json.dump(cues, open(cues_path, "w", encoding="utf-8"), indent=2)',
    '',
    'if os.path.exists("cues.json") and os.path.exists("sound_bed.py"):',
    '    sync_cues_with_beats("cues.json", beats, DUR)',
    '    subprocess.run([sys.executable, "sound_bed.py", "cues.json", "bed.wav"], check=True)',
    '',
    'def hex_rgb(h, fallback):',
    '    s = str(h or "").lstrip("#")',
    '    if len(s) == 6:',
    '        try:',
    '            return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))',
    '        except Exception:',
    '            pass',
    '    return fallback',
    '',
    'surf_meta = board["surface"]',
    'PATTERN = str(surf_meta.get("pattern", "cartography"))',
    'bgr = surf_meta.get("bg_bgr", [42, 40, 22])',
    'BG_RGB = (int(bgr[2]), int(bgr[1]), int(bgr[0]))',
    'GRID_RGB = tuple(min(255, c + 16) if sum(BG_RGB) < 380 else max(0, c - 20) for c in BG_RGB)',
    'CREAM = hex_rgb(surf_meta.get("card_hex"), (238, 232, 218))',
    'INK = hex_rgb(surf_meta.get("ink_hex"), (22, 27, 34))',
    'RED = hex_rgb(board.get("accent_color_hex"), (208, 49, 45))',
    'IS_CARD_DARK = bool(surf_meta.get("card_dark", False))',
    'CARD_BORDER = (34, 211, 238) if IS_CARD_DARK else (175, 168, 152)',
    'MUTED_INK = (148, 163, 184) if IS_CARD_DARK else (92, 98, 108)',
    '',
    'def load_font(sz, mono=False, serif=False):',
    '    if mono:',
    '        candidates = ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf", "/System/Library/Fonts/Menlo.ttc", "consola.ttf"]',
    '    elif serif:',
    '        candidates = ["/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]',
    '    else:',
    '        candidates = ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf", "/System/Library/Fonts/Helvetica.ttc", "arialbd.ttf", "arial.ttf"]',
    '    for p in candidates:',
    '        if os.path.exists(p):',
    '            try:',
    '                return ImageFont.truetype(p, max(12, int(sz)))',
    '            except Exception:',
    '                pass',
    '    return ImageFont.load_default()',
    '',
    'F_HERO = load_font(int(56 * SCALE), serif=True)',
    'F_YEAR = load_font(int(88 * SCALE), serif=True)',
    'F_LG = load_font(int(36 * SCALE))',
    'F_MD = load_font(int(28 * SCALE))',
    'F_SUB = load_font(int((34 if IS_PORTRAIT else 32) * SCALE))',
    'F_SM = load_font(int(20 * SCALE))',
    'F_MONO = load_font(int(24 * SCALE), mono=True)',
    'F_MONO_SM = load_font(int(18 * SCALE), mono=True)',
    '',
    'def text_w(draw, txt, fnt):',
    '    if not txt:',
    '        return 0',
    '    bb = draw.textbbox((0, 0), txt, font=fnt)',
    '    return max(0, bb[2] - bb[0])',
    '',
    'def text_h(draw, txt, fnt):',
    '    bb = draw.textbbox((0, 0), txt or "Ag", font=fnt)',
    '    return max(12, bb[3] - bb[1])',
    '',
    'def wrap_text_px(draw, text, fnt, max_w):',
    '    words = str(text or "").split()',
    '    if not words:',
    '        return []',
    '    lines, cur = [], words[0]',
    '    for w in words[1:]:',
    '        cand = cur + " " + w',
    '        if text_w(draw, cand, fnt) <= max_w:',
    '            cur = cand',
    '        else:',
    '            lines.append(cur)',
    '            cur = w',
    '    lines.append(cur)',
    '    return lines',
    '',
    'def fit_wrapped_font(draw, text, max_w, max_lines, start_sz, min_sz=22, serif=False):',
    '    sz = int(start_sz)',
    '    while sz >= min_sz:',
    '        fnt = load_font(sz, serif=serif)',
    '        lines = wrap_text_px(draw, text, fnt, max_w)',
    '        if len(lines) <= max_lines and all(text_w(draw, ln, fnt) <= max_w for ln in lines):',
    '            return fnt, lines',
    '        sz -= 4',
    '    fnt = load_font(min_sz, serif=serif)',
    '    return fnt, wrap_text_px(draw, text, fnt, max_w)[:max_lines]',
    '',
    'def build_timed_caption_chunks(draw, note, t0, t1, fnt, max_w):',
    '    text = re.sub(r"\\s+", " ", str(note or "")).strip()',
    '    if not text:',
    '        return []',
    '    full_lines = wrap_text_px(draw, text, fnt, max_w)',
    '    if len(full_lines) <= 2:',
    '        return [(t0, t1, text, full_lines)]',
    '    words = text.split()',
    '    target_chunks = max(2, math.ceil(len(full_lines) / 2.0))',
    '    avg_chars = len(text) / target_chunks',
    '    raw_chunks, cur, cur_len = [], [], 0',
    '    for idx, w in enumerate(words):',
    '        cand_txt = (" ".join(cur + [w])).strip()',
    '        cand_lines = wrap_text_px(draw, cand_txt, fnt, max_w)',
    '        rem_words = len(words) - idx',
    '        chunks_left = target_chunks - len(raw_chunks)',
    '        prev_w = cur[-1] if cur else ""',
    '        at_clause = bool(re.search(r"[,;:—–]$", prev_w))',
    '        soft_break = (',
    '            chunks_left > 1 and rem_words >= chunks_left and len(cur) >= 3',
    '            and ((at_clause and cur_len >= avg_chars * 0.62) or cur_len >= avg_chars * 0.90)',
    '        )',
    '        if cur and (len(cand_lines) > 2 or soft_break):',
    '            raw_chunks.append(" ".join(cur))',
    '            cur, cur_len = [w], len(w)',
    '        else:',
    '            cur.append(w)',
    '            cur_len = len(cand_txt)',
    '    if cur:',
    '        if raw_chunks and len(cur) <= 2:',
    '            merged = raw_chunks[-1] + " " + " ".join(cur)',
    '            if len(wrap_text_px(draw, merged, fnt, max_w)) <= 2:',
    '                raw_chunks[-1] = merged',
    '            else:',
    '                raw_chunks.append(" ".join(cur))',
    '        else:',
    '            raw_chunks.append(" ".join(cur))',
    '    weights = [est_syllables(ch) for ch in raw_chunks]',
    '    tot_w = max(1, sum(weights))',
    '    span = max(0.3, t1 - t0)',
    '    out, cursor = [], t0',
    '    for idx, ch in enumerate(raw_chunks):',
    '        dur_ch = span * (weights[idx] / tot_w)',
    '        end_t = t1 if idx == len(raw_chunks) - 1 else round(cursor + dur_ch, 3)',
    '        out.append((round(cursor, 3), end_t, ch, wrap_text_px(draw, ch, fnt, max_w)[:2]))',
    '        cursor += dur_ch',
    '    return out',
    '',
    'def fmt_srt_ts(sec):',
    '    ms = max(0, int(round(sec * 1000)))',
    '    hh = ms // 3600000; ms %= 3600000',
    '    mm = ms // 60000; ms %= 60000',
    '    ss = ms // 1000; ms %= 1000',
    '    return f"{hh:02d}:{mm:02d}:{ss:02d},{ms:03d}"',
    '',
    '# Pre-compute zero-truncation timed subtitle chunks for every beat and export subtitles.srt',
    'probe_draw = ImageDraw.Draw(Image.new("RGB", (16, 16)))',
    'SUB_MAX_W = int(W - PAD * (2.6 if IS_PORTRAIT else 3.2))',
    'beat_sub_chunks = {}',
    'srt_entries = []',
    'for b in beats:',
    '    chunks = build_timed_caption_chunks(probe_draw, b.get("note", ""), float(b["t_start"]), float(b["t_end"]), F_SUB, SUB_MAX_W)',
    '    beat_sub_chunks[int(b["index"])] = chunks',
    '    for c0, c1, _txt, lines in chunks:',
    '        srt_entries.append((c0, c1, "\\n".join(lines)))',
    'with open("subtitles.srt", "w", encoding="utf-8") as sf:',
    '    for idx, (c0, c1, body) in enumerate(srt_entries, 1):',
    '        sf.write(f"{idx}\\n{fmt_srt_ts(c0)} --> {fmt_srt_ts(c1)}\\n{body}\\n\\n")',
    '',
    '# Pre-build static background canvas + vignette + grain templates for crisp, fast rendering',
    'def build_backdrop_image():',
    '    bg = Image.new("RGB", (W, H), BG_RGB)',
    '    d = ImageDraw.Draw(bg)',
    '    step = max(64, int(110 * SCALE))',
    '    if PATTERN == "broadsheet":',
    '        for gx in range(0, W, max(120, int(W / 4))):',
    '            d.line([(gx, 0), (gx, H)], fill=GRID_RGB, width=2)',
    '        d.line([(PAD, int(H * 0.12)), (W - PAD, int(H * 0.12))], fill=INK, width=3)',
    '        d.line([(PAD, int(H * 0.125)), (W - PAD, int(H * 0.125))], fill=GRID_RGB, width=1)',
    '    elif PATTERN == "corkboard":',
    '        d.rectangle([0, 0, W - 1, H - 1], outline=(78, 52, 30), width=max(12, int(22 * SCALE)))',
    '        d.line([(PAD, int(H * 0.24)), (W - PAD, int(H * 0.60))], fill=RED, width=3)',
    '        d.ellipse([PAD - 8, int(H * 0.24) - 8, PAD + 8, int(H * 0.24) + 8], fill=RED)',
    '    elif PATTERN == "chalkboard":',
    '        for gy in range(0, H, step):',
    '            d.line([(0, gy), (W, gy)], fill=GRID_RGB, width=1)',
    '        d.line([(PAD, int(H * 0.13)), (W - PAD, int(H * 0.13))], fill=(226, 232, 220), width=2)',
    '    elif PATTERN == "cyber_hud":',
    '        for gx in range(0, W, step):',
    '            d.line([(gx, 0), (gx, H)], fill=GRID_RGB, width=1)',
    '        for gy in range(0, H, step):',
    '            d.line([(0, gy), (W, gy)], fill=GRID_RGB, width=1)',
    '        d.ellipse([int(W * 0.60), int(H * 0.16), int(W * 0.94), int(H * 0.68)], outline=GRID_RGB, width=2)',
    '    else:',
    '        for gx in range(0, W, step):',
    '            d.line([(gx, 0), (gx, H)], fill=GRID_RGB, width=1)',
    '        for gy in range(0, H, step):',
    '            d.line([(0, gy), (W, gy)], fill=GRID_RGB, width=1)',
    '        d.ellipse([int(W * 0.12), int(H * 0.14), int(W * 0.88), int(H * 0.84)], outline=GRID_RGB, width=2)',
    '    return bg',
    '',
    'BASE_BG = build_backdrop_image()',
    'vig_mode = str(render_cfg.get("vignette", "cinema"))',
    'grain_mode = str(render_cfg.get("film_grain", "subtle"))',
    'motion_mode = str(render_cfg.get("motion_intensity", "documentary"))',
    'motion_amp = 14.0 if motion_mode == "subtle" else (38.0 if motion_mode == "kinetic" else 24.0)',
    '',
    'yy, xx = np.ogrid[:H, :W]',
    'vig_strength = 0.0 if vig_mode == "off" else (0.50 if vig_mode == "deep" else 0.30)',
    'VIG_MASK = (1.0 - vig_strength * np.clip(((xx - W / 2.0) / (W * 0.62)) ** 2 + ((yy - H / 2.0) / (H * 0.62)) ** 2, 0.0, 1.0))[..., None].astype(np.float32)',
    'rng_g = np.random.default_rng(11)',
    'grain_sigma = 0.0 if grain_mode == "off" else (11.0 if grain_mode == "heavy" else 5.0)',
    'GRAINS = [rng_g.normal(0.0, grain_sigma, (H, W, 1)).astype(np.float32) for _ in range(6)] if grain_sigma > 0 else None',
    '',
    'def load_beat_image(idx, target_w, target_h):',
    '    for ext in ("png", "jpg", "jpeg", "webp"):',
    '        p = os.path.join("assets", f"beat_{idx:02d}.{ext}")',
    '        if os.path.exists(p):',
    '            im = Image.open(p).convert("RGB")',
    '            im.thumbnail((target_w, target_h), Image.LANCZOS)',
    '            return im',
    '    return None',
    '',
    'def draw_recipe_plate(d, x0, y0, pw, ph, recipe, label, note, bidx, u):',
    '    plate_bg = (12, 20, 36) if IS_CARD_DARK else (20, 26, 38)',
    '    d.rectangle([x0, y0, x0 + pw, y0 + ph], fill=plate_bg, outline=RED if recipe == "STAMP" else (58, 72, 92), width=2)',
    '    yr_m = re.search(r"\\b(1[6-9]\\d{2}|20[0-3]\\d)\\b", f"{label} {note}")',
    '    if recipe == "YEAR_CARD":',
    '        tag = "TIMELINE MARKER" if yr_m else "KEY MOMENT"',
    '        d.text((x0 + 22, y0 + 20), tag, font=F_MONO_SM, fill=(148, 163, 184))',
    '        big = yr_m.group(1) if yr_m else f"FILE {bidx:02d}"',
    '        bw = text_w(d, big, F_YEAR)',
    '        bh = text_h(d, big, F_YEAR)',
    '        d.text((x0 + (pw - bw) // 2, y0 + (ph - bh) // 2 - 12), big, font=F_YEAR, fill=RED)',
    '        bar_y = y0 + ph - 36',
    '        d.rectangle([x0 + 28, bar_y, x0 + pw - 28, bar_y + 10], fill=(40, 50, 68))',
    '        fill_w = int((pw - 56) * min(1.0, 0.25 + u * 0.75))',
    '        d.rectangle([x0 + 28, bar_y, x0 + 28 + fill_w, bar_y + 10], fill=RED)',
    '    elif recipe in ("CONNECT", "NETWORK_REVEAL"):',
    '        d.text((x0 + 18, y0 + 16), "EVIDENCE LINK MAP", font=F_MONO_SM, fill=(148, 163, 184))',
    '        pts = [(x0 + int(pw * 0.20), y0 + int(ph * 0.34)), (x0 + int(pw * 0.52), y0 + int(ph * 0.56)), (x0 + int(pw * 0.82), y0 + int(ph * 0.32)), (x0 + int(pw * 0.74), y0 + int(ph * 0.78)), (x0 + int(pw * 0.28), y0 + int(ph * 0.76))]',
    '        edges = [(0, 1), (1, 2), (1, 3), (0, 4), (4, 3)]',
    '        prog = min(1.0, u * 1.45) * len(edges)',
    '        for ei, (a_i, b_i) in enumerate(edges):',
    '            if prog <= ei:',
    '                break',
    '            frac = min(1.0, prog - ei)',
    '            pa, pb = pts[a_i], pts[b_i]',
    '            pe = (pa[0] + (pb[0] - pa[0]) * frac, pa[1] + (pb[1] - pa[1]) * frac)',
    '            d.line([pa, pe], fill=RED if ei % 2 == 0 else (56, 189, 248), width=4)',
    '        for pi, (px, py) in enumerate(pts):',
    '            r = 12 if pi == 1 else 9',
    '            d.ellipse([px - r, py - r, px + r, py + r], fill=RED if pi == 1 else (15, 23, 42), outline=RED if pi != 1 else (248, 250, 252), width=3)',
    '    elif recipe in ("DOC_FOCUS", "THESIS", "STAMP"):',
    '        doc_bg = (16, 26, 46) if IS_CARD_DARK else (248, 243, 230)',
    '        doc_ink = (226, 232, 240) if IS_CARD_DARK else (30, 41, 59)',
    '        d.rectangle([x0 + 8, y0 + 8, x0 + pw - 8, y0 + ph - 8], fill=doc_bg)',
    '        d.text((x0 + 22, y0 + 20), f"DOSSIER EXCERPT // DOC-{bidx:02d}", font=F_MONO_SM, fill=RED)',
    '        ly = y0 + 62',
    '        for li, frac_w in enumerate((0.88, 0.74, 0.84, 0.62)):',
    '            bar_w = int((pw - 48) * frac_w)',
    '            if li == 1:',
    '                hw = int(bar_w * min(1.0, u * 2.0))',
    '                d.rectangle([x0 + 22, ly - 3, x0 + 22 + hw, ly + 17], fill=(208, 49, 45))',
    '            else:',
    '                d.rectangle([x0 + 22, ly, x0 + 22 + bar_w, ly + 12], fill=(64, 78, 98) if IS_CARD_DARK else (196, 190, 176))',
    '            ly += 34',
    '        if recipe == "STAMP" and u > 0.18:',
    '            st_w = min(pw - 40, int(210 * SCALE))',
    '            sx0, sy0 = x0 + pw - st_w - 20, y0 + ph - 78',
    '            d.rectangle([sx0, sy0, sx0 + st_w, sy0 + 54], outline=RED, width=5)',
    '            sw = text_w(d, "VERIFIED", F_MD)',
    '            d.text((sx0 + (st_w - sw) // 2, sy0 + 10), "VERIFIED", font=F_MD, fill=RED)',
    '    elif recipe == "NAME_TAG":',
    '        d.text((x0 + 18, y0 + 16), f"SUBJECT PROFILE #{bidx:02d}", font=F_MONO_SM, fill=(148, 163, 184))',
    '        cx_p, cy_p = x0 + pw // 2, y0 + ph // 2 - 6',
    '        r_o = max(36, int(min(pw, ph) * 0.24))',
    '        d.ellipse([cx_p - r_o, cy_p - r_o, cx_p + r_o, cy_p + r_o], fill=(30, 41, 59), outline=RED, width=4)',
    '        d.ellipse([cx_p - r_o // 3, cy_p - r_o // 2, cx_p + r_o // 3, cy_p + r_o // 6], fill=(226, 232, 240))',
    '        d.pieslice([cx_p - int(r_o * 0.65), cy_p + int(r_o * 0.15), cx_p + int(r_o * 0.65), cy_p + int(r_o * 1.05)], 180, 360, fill=(226, 232, 240))',
    '    else:',
    '        d.text((x0 + 18, y0 + 16), f"EXHIBIT {bidx:02d}  ●  ARCHIVE", font=F_MONO_SM, fill=RED)',
    '        d.rectangle([x0 + 22, y0 + 54, x0 + pw - 22, y0 + ph - 44], outline=(71, 85, 105), width=2)',
    '        pts = [(x0 + 38, y0 + ph - 74), (x0 + int(pw * 0.34), y0 + int(ph * 0.44)), (x0 + int(pw * 0.54), y0 + int(ph * 0.62)), (x0 + int(pw * 0.72), y0 + int(ph * 0.34)), (x0 + pw - 38, y0 + ph - 74)]',
    '        d.line(pts, fill=RED, width=4)',
    '        d.ellipse([pts[3][0] - 8, pts[3][1] - 8, pts[3][0] + 8, pts[3][1] + 8], fill=RED)',
    '        d.text((x0 + 22, y0 + ph - 34), "EVIDENCE PLATE · ARCHIVAL BOARD", font=F_MONO_SM, fill=(148, 163, 184))',
    '',
    'asset_cache = {}',
    'print(f"Rendering {W}x{H} @ {FPS}fps ({DUR:.2f}s) -> silent_board.mp4 ...")',
    'ff = subprocess.Popen([',
    '    "ffmpeg", "-y", "-loglevel", "error",',
    '    "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",',
    '    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "silent_board.mp4"',
    '], stdin=subprocess.PIPE)',
    '',
    'total_frames = max(1, int(round(DUR * FPS)))',
    'for fi in range(total_frames):',
    '    t = fi / FPS',
    '    beat = beats[-1]',
    '    for bi, b in enumerate(beats):',
    '        if float(b["t_start"]) <= t and (t < float(b["t_end"]) or bi == len(beats) - 1):',
    '            beat = b',
    '            break',
    '    b_start = float(beat["t_start"])',
    '    b_end = float(beat["t_end"])',
    '    span = max(0.4, b_end - b_start)',
    '    u = max(0.0, min(1.0, (t - b_start) / span))',
    '    recipe = str(beat.get("recipe", "DOC_FOCUS"))',
    '    motion = str(beat.get("motion", "zoom_in"))',
    '    bidx = int(beat.get("index", 1))',
    '    label = str(beat.get("label", "")).strip() or f"BEAT {bidx}"',
    '',
    '    im = BASE_BG.copy()',
    '    d = ImageDraw.Draw(im)',
    '',
    '    # Smooth camera motion drift driven by beat["motion"] & render_settings.motion_intensity',
    '    dx_cam, dy_cam = 0, 0',
    '    if motion == "pan_right":',
    '        dx_cam = int((-0.5 + u) * motion_amp * 2.0 * SCALE)',
    '    elif motion == "pan_left":',
    '        dx_cam = int((0.5 - u) * motion_amp * 2.0 * SCALE)',
    '    elif motion == "zoom_in":',
    '        dy_cam = int((0.5 - u) * motion_amp * 0.7 * SCALE)',
    '    elif motion == "zoom_out":',
    '        dy_cam = int((-0.5 + u) * motion_amp * 0.7 * SCALE)',
    '',
    '    if recipe == "VINTAGE_2D_INSERT":',
    '        # Authentic sepia silent-film insert frame with boiling route & intertitle climax',
    '        im = Image.new("RGB", (W, H), (224, 206, 170))',
    '        d = ImageDraw.Draw(im)',
    '        for gy in range(0, H, max(50, int(72 * SCALE))):',
    '            d.line([(0, gy), (W, gy)], fill=(208, 189, 152), width=1)',
    '        sep_ink = (52, 38, 26)',
    '        sep_red = (178, 40, 32)',
    '        bx0, by0, bx1, by1 = PAD, int(H * (0.17 if IS_PORTRAIT else 0.16)), W - PAD, int(H * (0.68 if IS_PORTRAIT else 0.73))',
    '        if u > 0.62:',
    '            d.rectangle([bx0, by0, bx1, by1], fill=(18, 14, 10), outline=(212, 192, 152), width=5)',
    '            d.rectangle([bx0 + 14, by0 + 14, bx1 - 14, by1 - 14], outline=(168, 148, 114), width=2)',
    '            for (rx, ry) in ((bx0 + 26, by0 + 26), (bx1 - 26, by0 + 26), (bx0 + 26, by1 - 26), (bx1 - 26, by1 - 26)):',
    '                d.ellipse([rx - 8, ry - 8, rx + 8, ry + 8], fill=sep_red)',
    '            ih = text_h(d, "INTERTITLE", F_MONO_SM)',
    '            iw = text_w(d, "ARCHIVAL INTERTITLE", F_MONO_SM)',
    '            d.text((W // 2 - iw // 2, by0 + 48), "ARCHIVAL INTERTITLE", font=F_MONO_SM, fill=sep_red)',
    '            tfnt, tlines = fit_wrapped_font(d, label, (bx1 - bx0) - 96, 3, int(54 * SCALE), 26, serif=True)',
    '            ty = (by0 + by1) // 2 - (len(tlines) * int(text_h(d, "Ag", tfnt) * 1.25)) // 2',
    '            for ln in tlines:',
    '                lw = text_w(d, ln, tfnt)',
    '                d.text((W // 2 - lw // 2, ty), ln, font=tfnt, fill=(235, 220, 190))',
    '                ty += int(text_h(d, "Ag", tfnt) * 1.28)',
    '        else:',
    '            d.rectangle([bx0, by0, bx1, by1], fill=(232, 216, 184), outline=sep_ink, width=4)',
    '            d.text((bx0 + 28, by0 + 24), "12 FPS SILENT-FILM RECONSTRUCTION", font=F_MONO_SM, fill=sep_ink)',
    '            r_pts = [(bx0 + int((bx1 - bx0) * 0.14), by0 + int((by1 - by0) * 0.72)), (bx0 + int((bx1 - bx0) * 0.44), by0 + int((by1 - by0) * 0.46)), (bx0 + int((bx1 - bx0) * 0.76), by0 + int((by1 - by0) * 0.36))]',
    '            d.line([(bx0 + 20, by0 + int((by1 - by0) * 0.64)), (bx1 - 20, by0 + int((by1 - by0) * 0.64))], fill=(145, 120, 88), width=18)',
    '            prog = min(1.0, u / 0.55)',
    '            if prog > 0.02:',
    '                p0, p1, p2 = r_pts',
    '                if prog < 0.5:',
    '                    f = prog * 2.0',
    '                    d.line([p0, (p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f)], fill=sep_red, width=6)',
    '                else:',
    '                    f = (prog - 0.5) * 2.0',
    '                    d.line([p0, p1], fill=sep_red, width=6)',
    '                    d.line([p1, (p1[0] + (p2[0] - p1[0]) * f, p1[1] + (p2[1] - p1[1]) * f)], fill=sep_red, width=6)',
    '                    d.ellipse([p2[0] - 28, p2[1] - 28, p2[0] + 28, p2[1] + 28], outline=sep_red, width=5)',
    '            tfnt, tlines = fit_wrapped_font(d, label, (bx1 - bx0) - 64, 2, int(44 * SCALE), 22, serif=True)',
    '            ty = by1 - int(112 * SCALE)',
    '            for ln in tlines:',
    '                d.text((bx0 + 28, ty), ln, font=tfnt, fill=sep_ink)',
    '                ty += int(text_h(d, "Ag", tfnt) * 1.18)',
    '    elif recipe == "TITLE_GLITCH":',
    '        bx0, by0, bx1, by1 = PAD, int(H * (0.22 if IS_PORTRAIT else 0.21)), W - PAD, int(H * (0.64 if IS_PORTRAIT else 0.70))',
    '        d.rectangle([bx0 + 10, by0 + 12, bx1 + 10, by1 + 12], fill=(6, 10, 18))',
    '        d.rectangle([bx0, by0, bx1, by1], fill=(12, 16, 26), outline=RED, width=5)',
    '        d.rectangle([bx0 + 44, by0 + 42, bx0 + 140, by0 + 50], fill=RED)',
    '        tfnt, title_lines = fit_wrapped_font(d, proj.get("title", "Documentary"), (bx1 - bx0) - 96, 3, int(60 * SCALE), 28, serif=True)',
    '        ty = by0 + int(82 * SCALE)',
    '        for line in title_lines:',
    '            d.text((bx0 + 44, ty), line, font=tfnt, fill=(248, 250, 252))',
    '            ty += int(text_h(d, "Ag", tfnt) * 1.24)',
    '        sub_txt = str(proj.get("subtitle", "")).upper().strip()',
    '        if sub_txt:',
    '            d.text((bx0 + 44, min(by1 - 54, ty + 20)), sub_txt, font=F_MONO, fill=RED)',
    '    else:',
    '        card_w = int(W * (0.88 if IS_PORTRAIT else 0.76))',
    '        card_h = int(H * (0.46 if IS_PORTRAIT else 0.56))',
    '        cx = max(PAD, min(W - PAD - card_w, (W - card_w) // 2 + dx_cam))',
    '        cy = int(H * (0.18 if IS_PORTRAIT else 0.17)) + dy_cam',
    '        # Back stacked card depth + soft shadow',
    '        d.rectangle([cx + 14, cy + 16, cx + card_w + 14, cy + card_h + 16], fill=(8, 12, 20))',
    '        d.rectangle([cx, cy, cx + card_w, cy + card_h], fill=CREAM, outline=RED if recipe == "STAMP" else CARD_BORDER, width=4)',
    '        d.ellipse([cx + card_w // 2 - 11, cy - 11, cx + card_w // 2 + 11, cy + 11], fill=RED, outline=(255, 255, 255), width=2)',
    '',
    '        inner_pad = int(28 * SCALE)',
    '        if IS_PORTRAIT:',
    '            plate_x, plate_y = cx + inner_pad, cy + inner_pad + int(34 * SCALE)',
    '            plate_w = card_w - inner_pad * 2',
    '            plate_h = int(card_h * 0.48)',
    '            text_x, text_y, text_max_w = cx + inner_pad, plate_y + plate_h + int(22 * SCALE), card_w - inner_pad * 2',
    '        else:',
    '            plate_x, plate_y = cx + inner_pad, cy + inner_pad + int(32 * SCALE)',
    '            plate_w = int((card_w - inner_pad * 3) * 0.46)',
    '            plate_h = card_h - inner_pad * 2 - int(48 * SCALE)',
    '            text_x = plate_x + plate_w + inner_pad',
    '            text_y = plate_y',
    '            text_max_w = (cx + card_w - inner_pad) - text_x',
    '',
    '        # Top card recipe meta strip',
    '        d.text((cx + inner_pad, cy + int(16 * SCALE)), recipe.replace("_", " "), font=F_MONO_SM, fill=RED)',
    '        win_str = f"#{bidx:02d}  {b_start:.1f}s - {b_end:.1f}s"',
    '        d.text((cx + card_w - inner_pad - text_w(d, win_str, F_MONO_SM), cy + int(16 * SCALE)), win_str, font=F_MONO_SM, fill=MUTED_INK)',
    '',
    '        # Left/Top visual plate (pinned custom image OR procedural documentary graphic)',
    '        if bidx not in asset_cache:',
    '            asset_cache[bidx] = load_beat_image(bidx, plate_w, plate_h)',
    '        if asset_cache[bidx] is not None:',
    '            d.rectangle([plate_x, plate_y, plate_x + plate_w, plate_y + plate_h], fill=(12, 18, 30), outline=CARD_BORDER, width=2)',
    '            im_p = asset_cache[bidx]',
    '            im.paste(im_p, (plate_x + (plate_w - im_p.width) // 2, plate_y + (plate_h - im_p.height) // 2))',
    '        else:',
    '            draw_recipe_plate(d, plate_x, plate_y, plate_w, plate_h, recipe, label, str(beat.get("note", "")), bidx, u)',
    '',
    '        # Right/Bottom card typography — strictly pixel-fitted so ZERO text can ever overflow the card!',
    '        head_sz = int((44 if recipe in ("YEAR_CARD", "THESIS") else 36) * SCALE)',
    '        hfnt, body_lines = fit_wrapped_font(d, label, text_max_w, 3, head_sz, 22, serif=recipe in ("YEAR_CARD", "THESIS"))',
    '        ly = text_y',
    '        for line in body_lines:',
    '            d.text((text_x, ly), line, font=hfnt, fill=INK)',
    '            ly += int(text_h(d, "Ag", hfnt) * 1.24)',
    '        # Animated red underline on DOC_FOCUS / THESIS',
    '        if recipe in ("DOC_FOCUS", "THESIS") and body_lines:',
    '            ul_w = int(min(text_max_w, text_w(d, body_lines[-1], hfnt)) * min(1.0, u * 2.2))',
    '            d.line([(text_x, ly + 2), (text_x + ul_w, ly + 2)], fill=RED, width=5)',
    '            ly += 14',
    '        # Episode context subtitle & key card footer',
    '        ctx_lines = wrap_text_px(d, proj.get("title", ""), F_SM, text_max_w)[:2]',
    '        ly += int(10 * SCALE)',
    '        for cl in ctx_lines:',
    '            if ly + 24 < cy + card_h - 46:',
    '                d.text((text_x, ly), cl, font=F_SM, fill=MUTED_INK)',
    '                ly += int(26 * SCALE)',
    '        foot_y = cy + card_h - int(36 * SCALE)',
    '        d.line([(text_x, foot_y - 10), (cx + card_w - inner_pad, foot_y - 10)], fill=CARD_BORDER, width=1)',
    '        d.text((text_x, foot_y), f"CAM: {motion.upper().replace(\'_\', \' \')}", font=F_MONO_SM, fill=MUTED_INK)',
    '        if recipe in ("CONNECT", "NETWORK_REVEAL"):',
    '            ex = min(W - PAD, int(cx + card_w + 130 * min(1.0, u * 1.8) * SCALE))',
    '            d.line([(cx + card_w // 2, cy), (ex, cy + 70)], fill=RED, width=4)',
    '',
    '    # Top-left Typewriter Tag (crisp 22 chars/sec reveal + pixel-measured pill width)',
    '    elapsed_beat = max(0.0, t - b_start)',
    '    n_typed = min(len(label), max(1, int(elapsed_beat * 22.0)))',
    '    show_cur = (n_typed < len(label)) or ((fi // 10) % 2 == 0 and elapsed_beat < 2.8)',
    '    typed = label[:n_typed] + ("_" if show_cur else "")',
    '    tag_y = int(H * (0.055 if IS_PORTRAIT else 0.042))',
    '    tag_h = int(54 * SCALE)',
    '    tag_w = min(W - PAD * 2, text_w(d, label + "_", F_MONO) + int(48 * SCALE))',
    '    d.rectangle([PAD, tag_y, PAD + tag_w, tag_y + tag_h], fill=(10, 15, 28))',
    '    d.rectangle([PAD, tag_y, PAD + max(5, int(6 * SCALE)), tag_y + tag_h], fill=RED)',
    '    d.text((PAD + int(20 * SCALE), tag_y + (tag_h - text_h(d, "Ag", F_MONO)) // 2 - 2), typed, font=F_MONO, fill=(248, 250, 252))',
    '',
    '    # Top-right compact beat indicator',
    '    badge_txt = f"BEAT {bidx:02d}/{len(beats):02d}"',
    '    bw = text_w(d, badge_txt, F_MONO_SM) + int(28 * SCALE)',
    '    d.rectangle([W - PAD - bw, tag_y + 4, W - PAD, tag_y + tag_h - 4], fill=(10, 15, 28))',
    '    d.text((W - PAD - bw + int(14 * SCALE), tag_y + (tag_h - text_h(d, "Ag", F_MONO_SM)) // 2 - 1), badge_txt, font=F_MONO_SM, fill=(203, 213, 225))',
    '',
    '    # Timed Zero-Truncation Broadcast Subtitles (Shorts-safe elevated placement on 9:16)',
    '    chunks = beat_sub_chunks.get(bidx, [])',
    '    active_chunk = chunks[-1] if chunks else None',
    '    for ch in chunks:',
    '        if ch[0] <= t <= ch[1]:',
    '            active_chunk = ch',
    '            break',
    '    if active_chunk is not None:',
    '        c0, c1, _ctext, clines = active_chunk',
    '        c_prog = max(0.0, min(1.0, (t - c0) / max(0.2, c1 - c0)))',
    '        all_words = " ".join(clines).split()',
    '        lit_words = max(1, min(len(all_words), int(math.ceil(len(all_words) * min(1.0, c_prog * 1.06)))))',
    '        line_h = int(text_h(d, "Ag", F_SUB) * 1.32)',
    '        box_h = len(clines) * line_h + int(34 * SCALE)',
    '        # Keep 9:16 captions safely above the bottom 15% TikTok/Shorts UI overlay dead-zone',
    '        sub_bottom = int(H * (0.84 if IS_PORTRAIT else 0.945))',
    '        sub_top = sub_bottom - box_h',
    '        max_line_w = max((text_w(d, ln, F_SUB) for ln in clines), default=200)',
    '        box_w = min(W - PAD * 2, max_line_w + int(56 * SCALE))',
    '        box_x0 = (W - box_w) // 2',
    '        d.rounded_rectangle([box_x0, sub_top, box_x0 + box_w, sub_bottom], radius=14, fill=(8, 12, 22), outline=(36, 46, 68), width=2)',
    '        # Subtle red accent progress bar along bottom edge of caption plate',
    '        prog_w = int((box_w - 24) * max(0.0, min(1.0, t / DUR)))',
    '        d.rectangle([box_x0 + 12, sub_bottom - 6, box_x0 + 12 + prog_w, sub_bottom - 2], fill=RED)',
    '        w_idx = 0',
    '        sp_w = max(8, text_w(d, " ", F_SUB))',
    '        cy_txt = sub_top + int(14 * SCALE)',
    '        for ln in clines:',
    '            l_words = ln.split()',
    '            lw_total = text_w(d, ln, F_SUB)',
    '            wx = (W - lw_total) // 2',
    '            for w_tok in l_words:',
    '                col = (255, 255, 255) if w_idx < lit_words else (156, 172, 194)',
    '                d.text((wx, cy_txt), w_tok, font=F_SUB, fill=col)',
    '                wx += text_w(d, w_tok, F_SUB) + sp_w',
    '                w_idx += 1',
    '            cy_txt += line_h',
    '',
    '    # Optional film vignette, grain & brief TITLE_GLITCH horizontal slice',
    '    arr = np.asarray(im, dtype=np.float32)',
    '    if recipe == "TITLE_GLITCH" and 0.08 < elapsed_beat < 0.48:',
    '        gr = np.random.default_rng(fi)',
    '        for _ in range(4):',
    '            gy = int(gr.integers(int(H * 0.2), int(H * 0.7)))',
    '            gh = int(gr.integers(6, 22))',
    '            sh = int(gr.integers(-28, 28))',
    '            arr[gy:gy + gh] = np.roll(arr[gy:gy + gh], sh, axis=1)',
    '    if vig_strength > 0.0:',
    '        arr *= VIG_MASK',
    '    if GRAINS is not None:',
    '        arr += GRAINS[fi % 6]',
    '    if t < 0.35:',
    '        arr *= max(0.0, t / 0.35)',
    '    ff.stdin.write(np.clip(arr, 0, 255).astype(np.uint8).tobytes())',
    '',
    'ff.stdin.close()',
    'ff.wait()',
    '',
    'out_mp4 = "aveslution_final_documentary.mp4"',
    'crf = int(brief.get("render_settings", {}).get("crf", 24))',
    'lufs = int(brief.get("audio_mastering", {}).get("loudness_lufs", -14))',
    'if os.path.exists(vo) and os.path.exists("bed.wav"):',
    '    subprocess.run([',
    '        "ffmpeg", "-y", "-loglevel", "error",',
    '        "-i", "silent_board.mp4", "-i", vo, "-i", "bed.wav",',
    '        "-filter_complex", f"[1:a]aresample=48000,aformat=channel_layouts=mono,asplit=2[v1][v2];[2:a]aresample=48000,aformat=channel_layouts=mono[b];[b][v1]sidechaincompress=threshold=0.05:ratio=6:attack=20:release=300[bd];[bd][v2]amix=inputs=2:duration=shortest:normalize=0,loudnorm=I={lufs}:TP=-1.5,aresample=48000[a]",',
    '        "-map", "0:v", "-map", "[a]",',
    '        "-c:v", "libx264", "-preset", "veryfast", "-crf", str(crf), "-pix_fmt", "yuv420p",',
    '        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-shortest", "-movflags", "+faststart", out_mp4',
    '    ], check=True)',
    'elif os.path.exists("bed.wav"):',
    '    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "silent_board.mp4", "-i", "bed.wav", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-shortest", "-movflags", "+faststart", out_mp4], check=True)',
    'else:',
    '    os.replace("silent_board.mp4", out_mp4)',
    'print("DONE! Rendered:", out_mp4, "+ subtitles.srt")',
  ].join('\n');
}

export function buildReadmeTxt(project: DocumentaryProject, hasAudio: boolean, beatImageCount = 0): string {
  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const slug = slugify(project.title);
  const isMaster = project.productionEngine === 'master_cinema';
  return [
    `${BRAND_NAME} — Render Bundle Guide`,
    '====================================================',
    `Engine:     ${isMaster ? 'AvEsLuTion Master Cinema (Original Skill Pack)' : 'Quick Board (Lightweight)'}`,
    `Project:    ${project.title}`,
    `Format:     ${project.aspect} (${fmt.res} @ 30fps)`,
    `Duration:   ${project.duration}s (${Math.round(project.duration * 30)} frames)`,
    `Beats:      ${project.beats.length}`,
    `Voiceover:  ${hasAudio ? `${project.voFilename} (packed in this ZIP)` : `Not attached yet — generate via Studio TTS or ${VOICE_REPO_URL}`}`,
    `Assets:     ${beatImageCount > 0 ? `${beatImageCount} custom beat image(s) packed in assets/` : 'Optional — drop assets/beat_01.png etc. or attach archival photos'}`,
    '',
    'FILES INCLUDED:',
    `1. aveslution_${slug}_brief.json  — Master documentary specification`,
    '2. cues.json                      — Synced whoosh, typewriter, thud, scratch, shot & film cues',
    '3. gemini_webchat_prompt.txt      — Ready-to-paste prompt for Gemini Task / Web Chat',
    `4. ${hasAudio ? project.voFilename : 'vo_script_for_AvEsLution_Voice.txt'}`,
    ...(isMaster
      ? [
          '5. README_RENDER.txt              — This quick-start guide',
          '6. aveslution-documentary/        — Full Original Skill Pack (SKILL.md, style-guide.md,',
          '                                    engine-guide.md, board_engine.py, vintage_engine.py,',
          '                                    sound_bed.py, align_timing.py, splice.sh, mix_and_mux.sh)',
        ]
      : [
          '5. render_all.py                  — Aspect-aware Python/FFmpeg renderer (16:9, 9:16, 1:1)',
          '6. sound_bed.py                   — Procedural documentary drone & SFX synthesizer',
          '7. README_RENDER.txt              — This quick-start guide',
        ]),
    ...(beatImageCount > 0 ? [`+  assets/beat_*.png|jpg          — ${beatImageCount} pinned archival beat visual(s)`] : []),
    '',
    isMaster ? 'GEMINI TASK / PRODUCTION RENDER:' : 'LOCAL RENDER (1 COMMAND):',
    ...(isMaster
      ? [
          '  Upload this .zip to Gemini Task / Code Interpreter and paste gemini_webchat_prompt.txt.',
          '  It will follow aveslution-documentary/SKILL.md to customize board_engine.py &',
          '  vintage_engine.py, run stills contact-sheet QC, splice the vintage insert, and mux',
          '  with sound_bed.py + mix_and_mux.sh (-14 LUFS, CRF 24).',
        ]
      : ['  pip install pillow numpy', '  python3 render_all.py']),
    '',
    'WINDOWS NOTE:',
    '  If Windows blocks extracted scripts, right-click the .zip -> Properties -> check Unblock before unzipping.',
  ].join('\n');
}

export function buildTopicsBridgePrompt(
  project: DocumentaryProject,
  categoryFilter: string,
  focusKeyword: string,
): string {
  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const surf = SURFACE_CONFIG[project.surface] || SURFACE_CONFIG.map_board;
  const dur = Number(project.duration) || 90;
  const wpm = Number(project.wpm) || 140;
  const words = Math.max(20, Math.round((dur / 60) * wpm));
  const focus = focusKeyword.trim();
  const isMaster = project.productionEngine === 'master_cinema';

  return [
    '# **PIPELINE POWERED BY AvEsLuTion**',
    '',
    `Pre-configured Page 1 Format Settings: Engine=${isMaster ? 'AvEsLuTion Master Cinema (Original Skill Pack)' : 'Quick Board'} · aspect_ratio '${project.aspect}' (${fmt.label}, ${fmt.res}) · duration_seconds ${dur} (~${words} words at ${wpm} WPM) · surface '${project.surface}' (${surf.name})${project.subtitle.trim() ? ` · closing tagline "${project.subtitle.trim()}"` : ''}.`,
    '',
    `TASK: Autonomously research the web right now and find 6 recent, high-retention investigative documentary topics (Category: ${categoryFilter}${focus ? `, Focus: ${focus}` : ''}).`,
    ...(isMaster && project.includeVintageInsert
      ? [
          'Prioritize stories with strong geography/maps, archival clues, and a dramatic turning-point moment suited for a Vintage 2D Silent-Film Insert.',
        ]
      : []),
    'Do NOT wait for me to pick a topic first — write the complete, ready-to-record clean voiceover script for ALL 6 topics immediately so I can import the entire 6-topic pack into Page 2.',
    '',
    'RETURN ONE SINGLE VALID JSON CODE BLOCK (`aveslution_topics_pack.json`) WITH THIS EXACT STRUCTURE:',
    '```json',
    '{',
    '  "topics": [',
    '    {',
    '      "id": "topic-1-slug",',
    '      "title": "Sharp Documentary Headline (6-12 words)",',
    '      "subtitle": "2-4 UPPERCASE TAGLINE WORDS",',
    '      "category": "recent_news | malaysian_historical | biological_animal | historical | ufo",',
    `      "surface": "${project.surface}",`,
    '      "premise": "1 crisp sentence describing the investigative angle.",',
    `      "voScript": "PURE continuous spoken narration calibrated to ~${words} words (${dur}s at ${wpm} WPM). ZERO timestamps, ZERO beat labels, ZERO parenthetical stage directions, ZERO markdown."`,
    '    }',
    '  ]',
    '}',
    '```',
    '',
    'CRITICAL RULES:',
    '- Include exactly 6 complete topic objects inside `topics`.',
    `- Calibrate every \`voScript\` to ~${words} words (${dur} seconds at ${wpm} WPM) for ${project.aspect} (${fmt.label}).`,
    '- Every `voScript` must be pure spoken prose ready for direct copy-paste or TTS synthesis (no `[00:10]`, no `BEAT 1:`, no `(pause)`, no `**`).',
  ].join('\n');
}

export function buildMasterPrompt(project: DocumentaryProject, hasAudio: boolean): string {
  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const slug = slugify(project.title);
  const vs = project.videoSettings || DEFAULT_VIDEO_SETTINGS;
  const crf = vs.quality === 'master_crf18' ? 18 : vs.quality === 'draft_crf28' ? 28 : 24;
  const proSpecs = `PRO RENDER SPECS: ${vs.fps}fps · CRF ${crf} · Motion=${vs.motionIntensity} · CardTilt=±${vs.cardTiltDeg}° · Grain=${vs.filmGrain} · Vignette=${vs.vignette} · Music=${vs.musicMood} · Loudness=${vs.loudnessLufs} LUFS${vs.accentOverride ? ` · Accent=${vs.accentOverride}` : ''}.`;
  const isMaster = project.productionEngine === 'master_cinema';
  const beatDirection = project.autoBeatsForGemini
    ? 'BEAT & VISUAL DIRECTION: Autonomous Gemini Direction is ENABLED. Design and refine visual recipes, beat cuts, archival stills, camera motion, and SFX cues autonomously to fit the voiceover script & audio (auto-timed fallback beats are included in the brief JSON).'
    : 'BEAT & VISUAL DIRECTION: Manual Beat Sheet LOCKED. Follow the exact timestamps, recipes, on-screen tags, camera motion, and SFX cues defined in the brief JSON.';

  if (isMaster) {
    return [
      '# **PIPELINE POWERED BY AvEsLuTion**',
      '',
      'I have attached a self-contained **AvEsLuTion Master Cinema** ZIP bundle containing the full Original Skill Pack + my project brief:',
      `- Master Brief JSON (\`aveslution_${slug}_brief.json\`)`,
      '- Full Audio & Vintage Film Cues (`cues.json` — includes `whoosh`, `type`, `thud`, `shot`, `scratch`, `film`, `engine`, `tension`)',
      `- Voiceover (${hasAudio ? `\`${project.voFilename}\`` : '`vo_script_for_AvEsLution_Voice.txt` — script only'})`,
      '- Full Original Skill Pack (`aveslution-documentary/SKILL.md`, `references/style-guide.md`, `references/engine-guide.md`, `scripts/board_engine.py`, `scripts/vintage_engine.py`, `scripts/sound_bed.py`, `scripts/align_timing.py`, `scripts/splice.sh`, `scripts/mix_and_mux.sh`)',
      '',
      proSpecs,
      beatDirection,
      '',
      'PRODUCTION INSTRUCTIONS (FOLLOW `aveslution-documentary/SKILL.md` STRICTLY):',
      '1. Unzip the archive and read `aveslution-documentary/SKILL.md`, `references/style-guide.md`, and `references/engine-guide.md`.',
      '2. Gather or generate authentic archival photos/documents/map images (reusing any files already inside `assets/beat_NN.*`) and align sentence timings with `scripts/align_timing.py` if voiceover audio is attached.',
      '3. Draw a numbered coordinate grid (`map_grid.jpg`) over any map background and customize `scripts/board_engine.py` (`5000x4100` continuous camera world, zero hard cuts, single red `#d0312d` meaning rule, `card_anchor()`, `make_paper_tracked()`, `text_underline_world()`, `text_circle_world()`).',
      '4. Run `python3 board_engine.py stills t1,t2,...` to build a visual QC contact sheet and verify every red string, underline, circle, stamp, and mono tag has zero drift or overlap.',
      project.includeVintageInsert
        ? '5. Build the dramatic turning-point sequence in `scripts/vintage_engine.py` (12 fps boiling-ink sepia map -> side-view action -> 30 fps impact flash -> double-bordered intertitle -> iris wipes) and splice via `scripts/splice.sh`.'
        : '5. Render the full continuous evidence-board video (Vintage 2D insert disabled for this episode).',
      `6. Synthesize full audio via \`python3 sound_bed.py cues.json bed.wav\` and mix/mux to \`${vs.loudnessLufs} LUFS\` H.264/AAC (CRF ${crf}) via \`scripts/mix_and_mux.sh\`.`,
      '',
      `Project: ${project.title} | ${project.aspect} (${fmt.res} @ ${vs.fps}fps) | ${project.duration}s | ${project.beats.length} beats`,
      '',
      '```json',
      JSON.stringify(buildBrief(project), null, 2),
      '```',
    ].join('\n');
  }

  return [
    '# **PIPELINE POWERED BY AvEsLuTion**',
    '',
    'I have attached a self-contained AvEsLuTion Quick Board ZIP render bundle containing:',
    `- Master Brief JSON (\`aveslution_${slug}_brief.json\`)`,
    '- Audio & SFX Cues (`cues.json`)',
    `- Voiceover (${hasAudio ? `\`${project.voFilename}\`` : '`vo_script_for_AvEsLution_Voice.txt` — script only'})`,
    '- Runnable Python/FFmpeg scripts (`render_all.py` and `sound_bed.py`)',
    '',
    proSpecs,
    beatDirection,
    '',
    'INSTRUCTIONS:',
    '1. If you have Python/FFmpeg execution (Gemini Task / Code Interpreter), unzip the attached archive, optionally generate cohesive archival documentary stills into `assets/beat_01.png` ... `assets/beat_NN.png`, and run `python3 render_all.py` to produce and return the finished MP4.',
    '2. If this chat cannot execute FFmpeg, generate cohesive archival documentary visuals for each beat below (named `beat_01.png`, `beat_02.png`, etc.) so I can drop them into `assets/` beside `render_all.py` locally.',
    '',
    `Project: ${project.title} | ${project.aspect} (${fmt.res} @ ${vs.fps}fps) | ${project.duration}s | ${project.beats.length} beats`,
    '',
    '```json',
    JSON.stringify(buildBrief(project), null, 2),
    '```',
  ].join('\n');
}

export function buildBundleManifest(
  project: DocumentaryProject,
  loadedAudioBytes: Uint8Array | null,
  beatImages?: Record<number, BeatImageAsset>,
): BundleFileEntry[] {
  const slug = slugify(project.title);
  const enc = new TextEncoder();
  const hasAudio = Boolean(loadedAudioBytes && loadedAudioBytes.length > 0);
  const isMaster = project.productionEngine === 'master_cinema';
  const beatImageEntries = beatImages
    ? Object.values(beatImages)
        .filter((asset) => asset && asset.bytes && asset.bytes.length > 0)
        .sort((a, b) => a.beatIndex - b.beatIndex)
    : [];
  const briefText = JSON.stringify(buildBrief(project), null, 2);
  const cuesText = JSON.stringify(buildCues(project), null, 2);
  const promptText = buildMasterPrompt(project, hasAudio);
  const readmeText = buildReadmeTxt(project, hasAudio, beatImageEntries.length);

  const audioEntry: BundleFileEntry = hasAudio
    ? {
        name: project.voFilename || 'vo.wav',
        role: 'Packed narration audio track',
        data: loadedAudioBytes!,
        sizeBytes: loadedAudioBytes!.length,
        isBinary: true,
        status: 'ready',
      }
    : {
        name: 'vo_script_for_AvEsLution_Voice.txt',
        role: 'Clean VO script fallback (no audio attached yet)',
        data: project.voScript || '',
        sizeBytes: enc.encode(project.voScript || '').length,
        isBinary: false,
        status: 'fallback',
      };

  const textEntries: Array<{ name: string; role: string; data: string }> = [
    { name: `aveslution_${slug}_brief.json`, role: 'Master documentary brief & beat spec', data: briefText },
    { name: 'cues.json', role: 'Synced whoosh, typewriter, thud, shot & film cues', data: cuesText },
    { name: 'gemini_webchat_prompt.txt', role: 'Paste-ready prompt for Gemini Task / Chat', data: promptText },
  ];

  const engineEntries: Array<{ name: string; role: string; data: string }> = isMaster
    ? [
        ...ORIGINAL_SKILL_PACK_FILES.map((f) => ({
          name: f.path,
          role: f.role,
          data: f.content,
        })),
        { name: 'README_RENDER.txt', role: 'Quick-start Master Cinema render guide', data: readmeText },
      ]
    : [
        { name: 'render_all.py', role: 'Aspect-aware 1080p MP4 FFmpeg renderer', data: buildRenderAllPy() },
        { name: 'sound_bed.py', role: 'Procedural documentary drone & SFX generator', data: buildSoundBedPy() },
        { name: 'README_RENDER.txt', role: 'Quick-start local & Gemini Task render guide', data: readmeText },
      ];

  const packedBeatAssets: BundleFileEntry[] = beatImageEntries.map((asset) => ({
    name: `assets/beat_${String(asset.beatIndex).padStart(2, '0')}.${asset.ext}`,
    role: `Pinned archival visual for Beat #${asset.beatIndex}`,
    data: asset.bytes,
    sizeBytes: asset.bytes.length,
    isBinary: true,
    status: 'ready',
  }));

  return [
    ...textEntries.map((e) => ({
      ...e,
      sizeBytes: enc.encode(e.data).length,
      isBinary: false,
      status: 'ready' as const,
    })),
    audioEntry,
    ...engineEntries.map((e) => ({
      ...e,
      sizeBytes: enc.encode(e.data).length,
      isBinary: false,
      status: 'ready' as const,
    })),
    ...packedBeatAssets,
  ];
}

export function buildReadinessChecks(
  project: DocumentaryProject,
  hasAudio: boolean,
): Array<{ id: string; label: string; detail: string; status: 'ok' | 'warn' | 'error' }> {
  const issues = lintVoScript(project.voScript);
  const words = countWords(project.voScript);
  const pacing = evaluatePacing(words, project.duration, project.wpm);

  return [
    {
      id: 'title',
      label: 'Documentary Title',
      detail: project.title.trim() ? project.title.trim() : 'Missing title — select or enter one in Step 2.',
      status: project.title.trim() ? 'ok' : 'error',
    },
    {
      id: 'script',
      label: 'Clean Voiceover Script',
      detail:
        words === 0
          ? 'Script is empty — select a topic in Step 2 or draft narration in Step 3.'
          : issues.length > 0
            ? `${issues.length} formatting issue(s) detected (${issues[0].label}). Clean in Step 3.`
            : `${words} clean words · ${pacing.message}`,
      status: words === 0 ? 'error' : issues.length > 0 || pacing.status !== 'optimal' ? 'warn' : 'ok',
    },
    {
      id: 'beats',
      label: 'Evidence-Board Beats & Direction',
      detail:
        project.beats.length === 0
          ? 'No beats generated yet.'
          : project.autoBeatsForGemini
            ? `Autonomous Gemini Direction enabled (${project.beats.length} auto-timed fallback beats ready)`
            : `${project.beats.length} manual beats spanning 0.0s – ${project.duration.toFixed(1)}s`,
      status: project.beats.length > 0 ? 'ok' : 'error',
    },
    {
      id: 'audio',
      label: 'Voiceover Audio Track',
      detail: hasAudio
        ? `${project.voFilename} attached and synced to ${project.duration.toFixed(1)}s`
        : 'Optional: generate TTS or drop vo.mp3 in Step 3 to bundle audio directly.',
      status: hasAudio ? 'ok' : 'warn',
    },
  ];
}
