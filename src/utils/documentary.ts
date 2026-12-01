import {
  BEAT_RECIPES,
  BRAND_NAME,
  CURATED_TOPICS,
  FORMAT_CONFIG,
  SURFACE_CONFIG,
  VOICE_REPO_URL,
} from '../data/curatedTopics';
import type {
  AspectRatio,
  BeatItem,
  BeatMotion,
  BeatRecipe,
  BundleFileEntry,
  DocumentaryProject,
  ScriptLintIssue,
  SurfaceId,
  TopicCategory,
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
  const estimatedSeconds = (wordCount / safeWpm) * 60;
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
    if (cat === 'recent_news' || cat === 'historical' || cat === 'ufo') {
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
  return {
    duration: dur,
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
    tension: [Number((dur * 0.25).toFixed(1)), Number((dur * 0.72).toFixed(1))],
  };
}

export function buildBrief(project: DocumentaryProject) {
  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const surf = SURFACE_CONFIG[project.surface] || SURFACE_CONFIG.map_board;
  return {
    template_brand: BRAND_NAME,
    opening_banner: `# **PIPELINE POWERED BY ${BRAND_NAME}**`,
    schema_version: '6.1.0',
    voice_generator: VOICE_REPO_URL,
    project: {
      title: project.title,
      subtitle: project.subtitle,
      category: project.category,
      aspect_ratio: project.aspect,
      resolution: fmt.res,
      fps: 30,
      duration_seconds: Number(project.duration),
      target_wpm: project.wpm,
      premise: project.premise,
    },
    voiceover: {
      filename: project.voFilename || 'vo.mp3',
      clean_script_without_beats: project.voScript,
      word_count: countWords(project.voScript),
    },
    evidence_board: {
      surface: {
        id: project.surface,
        name: surf.name,
        hex: surf.hex,
        bg_bgr: surf.bgr,
      },
      accent_color_hex: surf.accentHex,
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
    '',
    'pad = sum(a * np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * 0.07 * t) * 2.0) for f, a in [(55.0, 1.0), (65.4, 0.55), (82.4, 0.45), (110.0, 0.30)])',
    'pad *= (0.5 + 0.5 * np.sin(2 * np.pi * t / 23.0) ** 2) * np.clip(t / 3.0, 0, 1) * np.clip((D - t) / 2.5, 0, 1)',
    'for p in c.get("tension", []):',
    '    pad *= 1.0 + 0.55 * np.exp(-((t - float(p)) / 5.0) ** 2)',
    'x = pad / (np.abs(pad).max() + 1e-9) * 0.16',
    '',
    'def add(sig, at, gain):',
    '    i = int(float(at) * sr)',
    '    e = min(n, i + len(sig))',
    '    if i < e and i >= 0:',
    '        x[i:e] += gain * sig[:e - i]',
    '',
    'def whoosh(d=0.55):',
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
    'tt = np.arange(int(1.1 * sr)) / sr',
    'thud = np.sin(2 * np.pi * (72 * np.exp(-tt * 6) + 38) * tt) * np.exp(-tt * 7) + 0.3 * rng.normal(0, 1, len(tt)) * np.exp(-tt * 42)',
    'bt = np.arange(int(0.45 * sr)) / sr',
    'bell = (np.sin(2 * np.pi * 2480 * bt) * np.exp(-bt * 9.5) + 0.35 * np.sin(2 * np.pi * 4970 * bt) * np.exp(-bt * 16.0)) * 0.45',
    'click = lambda: rng.normal(0, 1, int(0.032 * sr)) * np.exp(-np.arange(int(0.032 * sr)) / sr * 240)',
    '',
    'W = whoosh()',
    'for a in c.get("whoosh", []):',
    '    add(W, a, 0.24)',
    'for s, k in c.get("type", []):',
    '    for j in range(int(k)):',
    '        jitter = float(rng.uniform(-0.008, 0.012))',
    '        add(click(), max(0.0, float(s) + j / 21.0 + jitter), 0.15)',
    'for b_at in c.get("title_bell", []):',
    '    add(bell, b_at, 0.18)',
    'for a in c.get("thud", []):',
    '    add(thud, a, 0.52)',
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
    'import glob, json, os, subprocess, sys, textwrap',
    'from PIL import Image, ImageDraw, ImageFont',
    '',
    'brief_files = sorted(glob.glob("aveslution_*_brief.json"))',
    'if not brief_files:',
    '    sys.exit("No aveslution_*_brief.json found in current directory.")',
    'brief = json.load(open(brief_files[0], encoding="utf-8"))',
    'proj = brief["project"]',
    'board = brief["evidence_board"]',
    'beats = board["beats"]',
    'W, H = [int(v) for v in proj.get("resolution", "1920x1080").split("x")]',
    'FPS = int(proj.get("fps", 30))',
    'DUR = max(1.0, float(proj.get("duration_seconds", 90.0)))',
    'IS_PORTRAIT = H > W',
    'bgr = board["surface"].get("bg_bgr", [42, 40, 22])',
    'BG_RGB = (int(bgr[2]), int(bgr[1]), int(bgr[0]))',
    'GRID_RGB = tuple(min(255, c + 14) for c in BG_RGB)',
    'CREAM = (238, 232, 218)',
    'INK = (22, 27, 34)',
    'RED = (208, 49, 45)',
    '',
    'def load_font(sz, mono=False):',
    '    candidates = (',
    '        ["/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", "/System/Library/Fonts/Menlo.ttc", "consola.ttf"]',
    '        if mono else',
    '        ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/System/Library/Fonts/Helvetica.ttc", "arialbd.ttf", "arial.ttf"]',
    '    )',
    '    for p in candidates:',
    '        if os.path.exists(p):',
    '            try:',
    '                return ImageFont.truetype(p, sz)',
    '            except Exception:',
    '                pass',
    '    return ImageFont.load_default()',
    '',
    'SCALE = min(W, H) / 1080.0',
    'F_HERO = load_font(max(36, int(58 * SCALE)))',
    'F_LG = load_font(max(24, int(34 * SCALE)))',
    'F_MD = load_font(max(18, int(26 * SCALE)))',
    'F_MONO = load_font(max(18, int(24 * SCALE)), mono=True)',
    '',
    'if os.path.exists("cues.json") and os.path.exists("sound_bed.py"):',
    '    subprocess.run([sys.executable, "sound_bed.py", "cues.json", "bed.wav"], check=True)',
    '',
    'def load_beat_image(idx, target_w, target_h):',
    '    for ext in ("png", "jpg", "jpeg", "webp"):',
    '        p = os.path.join("assets", f"beat_{idx:02d}.{ext}")',
    '        if os.path.exists(p):',
    '            im = Image.open(p).convert("RGB")',
    '            im.thumbnail((target_w, target_h))',
    '            return im',
    '    return None',
    '',
    'asset_cache = {}',
    'vo = brief["voiceover"].get("filename", "vo.mp3")',
    'print(f"Rendering {W}x{H} @ {FPS}fps ({DUR:.2f}s) -> silent_board.mp4 ...")',
    'ff = subprocess.Popen([',
    '    "ffmpeg", "-y", "-loglevel", "error",',
    '    "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",',
    '    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "silent_board.mp4"',
    '], stdin=subprocess.PIPE)',
    '',
    'total_frames = int(round(DUR * FPS))',
    'for fi in range(total_frames):',
    '    t = fi / FPS',
    '    beat = beats[-1]',
    '    for b in beats:',
    '        if float(b["t_start"]) <= t <= float(b["t_end"]):',
    '            beat = b',
    '            break',
    '    span = max(0.4, float(beat["t_end"]) - float(beat["t_start"]))',
    '    u = max(0.0, min(1.0, (t - float(beat["t_start"])) / span))',
    '    im = Image.new("RGB", (W, H), BG_RGB)',
    '    d = ImageDraw.Draw(im)',
    '',
    '    step = max(64, int(110 * SCALE))',
    '    for gx in range(0, W, step):',
    '        d.line([(gx, 0), (gx, H)], fill=GRID_RGB, width=1)',
    '    for gy in range(0, H, step):',
    '        d.line([(0, gy), (W, gy)], fill=GRID_RGB, width=1)',
    '',
    '    pad = int(W * 0.06)',
    '    card_w = int(W * (0.86 if IS_PORTRAIT else 0.56))',
    '    card_h = int(H * (0.38 if IS_PORTRAIT else 0.52))',
    '    cx = int((W - card_w) // 2 + (u - 0.5) * 24 * SCALE)',
    '    cy = int(H * (0.24 if IS_PORTRAIT else 0.21))',
    '    recipe = beat.get("recipe", "DOC_FOCUS")',
    '    label = str(beat.get("label", "")).strip() or f"BEAT {beat.get(\'index\', 1)}"',
    '',
    '    if recipe == "TITLE_GLITCH":',
    '        d.rectangle([pad, int(H * 0.25), W - pad, int(H * 0.68)], fill=(12, 16, 26), outline=RED, width=4)',
    '        title_lines = textwrap.wrap(proj.get("title", "Documentary"), width=24 if IS_PORTRAIT else 34)[:3]',
    '        ty = int(H * 0.34)',
    '        for line in title_lines:',
    '            d.text((pad + 44, ty), line, font=F_HERO, fill=(248, 250, 252))',
    '            ty += int(66 * SCALE)',
    '        d.text((pad + 44, ty + 18), str(proj.get("subtitle", "")).upper(), font=F_MONO, fill=RED)',
    '    else:',
    '        d.rectangle([cx + 10, cy + 12, cx + card_w + 10, cy + card_h + 12], fill=(8, 12, 18))',
    '        d.rectangle([cx, cy, cx + card_w, cy + card_h], fill=CREAM, outline=RED if recipe == "STAMP" else (180, 172, 156), width=4)',
    '        d.ellipse([cx + card_w // 2 - 10, cy - 10, cx + card_w // 2 + 10, cy + 10], fill=RED)',
    '        d.text((cx + 32, cy + 28), recipe.replace("_", " "), font=F_MONO, fill=RED)',
    '        bidx = int(beat.get("index", 1))',
    '        if bidx not in asset_cache:',
    '            asset_cache[bidx] = load_beat_image(bidx, card_w - 64, card_h - 140)',
    '        if asset_cache[bidx] is not None:',
    '            im.paste(asset_cache[bidx], (cx + 32, cy + 84))',
    '        else:',
    '            body_lines = textwrap.wrap(label, width=22 if IS_PORTRAIT else 30)[:3]',
    '            ly = cy + 92',
    '            for line in body_lines:',
    '                d.text((cx + 32, ly), line, font=F_HERO if recipe in ("YEAR_CARD", "THESIS") else F_LG, fill=INK)',
    '                ly += int(58 * SCALE)',
    '            if recipe in ("CONNECT", "NETWORK_REVEAL"):',
    '                ex = min(W - pad, int(cx + card_w + 180 * min(1.0, u * 1.8) * SCALE))',
    '                d.line([(cx + card_w // 2, cy), (ex, cy + 80)], fill=RED, width=5)',
    '            if recipe == "STAMP" and u > 0.2:',
    '                d.rectangle([cx + card_w - 250, cy + card_h - 90, cx + card_w - 30, cy + card_h - 26], outline=RED, width=5)',
    '                d.text((cx + card_w - 230, cy + card_h - 74), "VERIFIED", font=F_LG, fill=RED)',
    '',
    '    typed = label[:max(1, int(len(label) * min(1.0, u * 2.4)))] + ("_" if (fi // 8) % 2 == 0 else " ")',
    '    d.rectangle([pad, int(H * 0.05), min(W - pad, pad + max(360, len(label) * 18 + 60)), int(H * 0.05) + int(62 * SCALE)], fill=(12, 18, 30))',
    '    d.text((pad + 22, int(H * 0.05) + int(16 * SCALE)), typed, font=F_MONO, fill=(248, 250, 252))',
    '',
    '    bar_h = int(H * (0.16 if IS_PORTRAIT else 0.17))',
    '    d.rectangle([0, H - bar_h, W, H], fill=(10, 14, 24))',
    '    wrap_cols = 40 if IS_PORTRAIT else 76',
    '    caption_lines = textwrap.wrap(str(beat.get("note", "")), width=wrap_cols)[:3]',
    '    cy_txt = H - bar_h + int(24 * SCALE)',
    '    for line in caption_lines:',
    '        d.text((pad, cy_txt), line, font=F_MD, fill=(245, 247, 250))',
    '        cy_txt += int(36 * SCALE)',
    '',
    '    ff.stdin.write(im.tobytes())',
    '',
    'ff.stdin.close()',
    'ff.wait()',
    '',
    'out_mp4 = "aveslution_final_documentary.mp4"',
    'if os.path.exists(vo) and os.path.exists("bed.wav"):',
    '    subprocess.run([',
    '        "ffmpeg", "-y", "-loglevel", "error",',
    '        "-i", "silent_board.mp4", "-i", vo, "-i", "bed.wav",',
    '        "-filter_complex", "[1:a]aresample=48000,asplit=2[v1][v2];[2:a]aformat=channel_layouts=mono[b];[b][v1]sidechaincompress=threshold=0.05:ratio=6:attack=20:release=300[bd];[bd][v2]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5[a]",',
    '        "-map", "0:v", "-map", "[a]",',
    '        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p",',
    '        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out_mp4',
    '    ], check=True)',
    'elif os.path.exists("bed.wav"):',
    '    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "silent_board.mp4", "-i", "bed.wav", "-c:v", "copy", "-c:a", "aac", "-shortest", out_mp4], check=True)',
    'else:',
    '    os.replace("silent_board.mp4", out_mp4)',
    'print("DONE! Rendered:", out_mp4)',
  ].join('\n');
}

export function buildReadmeTxt(project: DocumentaryProject, hasAudio: boolean): string {
  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const slug = slugify(project.title);
  return [
    `${BRAND_NAME} — Render Bundle Guide`,
    '====================================================',
    `Project:    ${project.title}`,
    `Format:     ${project.aspect} (${fmt.res} @ 30fps)`,
    `Duration:   ${project.duration}s (${Math.round(project.duration * 30)} frames)`,
    `Beats:      ${project.beats.length}`,
    `Voiceover:  ${hasAudio ? `${project.voFilename} (packed in this ZIP)` : 'Not attached yet — generate via Studio TTS or AvEsLution_Voice'}`,
    '',
    'FILES INCLUDED:',
    `1. aveslution_${slug}_brief.json  — Master documentary specification`,
    '2. cues.json                      — Synced whoosh, typewriter, thud & tension cues',
    '3. gemini_webchat_prompt.txt      — Ready-to-paste prompt for Gemini Task / Web Chat',
    `4. ${hasAudio ? project.voFilename : 'vo_script_for_AvEsLution_Voice.txt'}`,
    '5. render_all.py                  — Aspect-aware Python/FFmpeg renderer (16:9, 9:16, 1:1)',
    '6. sound_bed.py                   — Procedural documentary drone & SFX synthesizer',
    '7. README_RENDER.txt              — This quick-start guide',
    '',
    'LOCAL RENDER (1 COMMAND):',
    '  pip install pillow numpy',
    '  python3 render_all.py',
    '',
    'OPTIONAL ARCHIVAL VISUALS:',
    '  Create an assets/ folder beside render_all.py and place beat_01.png, beat_02.png, etc.',
    '  render_all.py automatically composites matching images onto each beat card.',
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

  return [
    `# **PIPELINE POWERED BY ${BRAND_NAME}**`,
    '',
    `Pre-configured Studio Settings: ${fmt.label} (${fmt.res}) · ${dur}s (~${words} words @ ${wpm} WPM) · Surface: ${surf.name} ('${project.surface}')${project.subtitle.trim() ? ` · Tagline: "${project.subtitle.trim()}"` : ''}.`,
    '',
    `1) Search the web for the 10 hottest documentary story topics (Category: ${categoryFilter}${focus ? `, Focus: ${focus}` : ''}) and list them #1 to #10.`,
    `2) Once I reply with my chosen topic number, pack ONE clean JSON code block (\`aveslution_vo_pack.json\`) with keys: title, subtitle, category, aspect_ratio ('${project.aspect}'), duration_seconds (${dur}), surface ('${project.surface}'), premise, and voScript (PURE continuous spoken narration ~${words} words at ${wpm} WPM with ZERO timestamps, ZERO beat tags, and ZERO stage directions) so I can jump straight to Step 2 and import it.`,
  ].join('\n');
}

export function buildMasterPrompt(project: DocumentaryProject, hasAudio: boolean): string {
  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const slug = slugify(project.title);
  return [
    `Start line 1 with: # **PIPELINE POWERED BY ${BRAND_NAME}**`,
    '',
    'I have attached a self-contained AvEsLuTion ZIP render bundle containing:',
    `- Master Brief JSON (\`aveslution_${slug}_brief.json\`)`,
    '- Audio & SFX Cues (`cues.json`)',
    `- Voiceover (${hasAudio ? `\`${project.voFilename}\`` : '`vo_script_for_AvEsLution_Voice.txt` — script only'})`,
    '- Runnable Python/FFmpeg scripts (`render_all.py` and `sound_bed.py`)',
    '',
    'INSTRUCTIONS:',
    '1. If you have Python/FFmpeg execution (Gemini Task / Code Interpreter), unzip the attached archive, optionally generate cohesive archival documentary stills into `assets/beat_01.png` ... `assets/beat_NN.png`, and run `python3 render_all.py` to produce and return the finished MP4.',
    '2. If this chat cannot execute FFmpeg, generate cohesive archival documentary visuals for each beat below (named `beat_01.png`, `beat_02.png`, etc.) so I can drop them into `assets/` beside `render_all.py` locally.',
    '',
    `Project: ${project.title} | ${project.aspect} (${fmt.res} @ 30fps) | ${project.duration}s | ${project.beats.length} beats`,
    '',
    '```json',
    JSON.stringify(buildBrief(project), null, 2),
    '```',
  ].join('\n');
}

export function buildBundleManifest(
  project: DocumentaryProject,
  loadedAudioBytes: Uint8Array | null,
): BundleFileEntry[] {
  const slug = slugify(project.title);
  const enc = new TextEncoder();
  const hasAudio = Boolean(loadedAudioBytes && loadedAudioBytes.length > 0);
  const briefText = JSON.stringify(buildBrief(project), null, 2);
  const cuesText = JSON.stringify(buildCues(project), null, 2);
  const promptText = buildMasterPrompt(project, hasAudio);
  const renderPy = buildRenderAllPy();
  const soundPy = buildSoundBedPy();
  const readmeText = buildReadmeTxt(project, hasAudio);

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
    { name: 'cues.json', role: 'Synced whoosh, typewriter & thud SFX cues', data: cuesText },
    { name: 'gemini_webchat_prompt.txt', role: 'Paste-ready prompt for Gemini Task / Chat', data: promptText },
  ];

  const scriptEntries: Array<{ name: string; role: string; data: string }> = [
    { name: 'render_all.py', role: 'Aspect-aware 1080p MP4 FFmpeg renderer', data: renderPy },
    { name: 'sound_bed.py', role: 'Procedural documentary drone & SFX generator', data: soundPy },
    { name: 'README_RENDER.txt', role: 'Quick-start local & Gemini Task render guide', data: readmeText },
  ];

  return [
    ...textEntries.map((e) => ({
      ...e,
      sizeBytes: enc.encode(e.data).length,
      isBinary: false,
      status: 'ready' as const,
    })),
    audioEntry,
    ...scriptEntries.map((e) => ({
      ...e,
      sizeBytes: enc.encode(e.data).length,
      isBinary: false,
      status: 'ready' as const,
    })),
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
      detail: project.title.trim() ? project.title.trim() : 'Missing title — enter one in Step 1.',
      status: project.title.trim() ? 'ok' : 'error',
    },
    {
      id: 'script',
      label: 'Clean Voiceover Script',
      detail:
        words === 0
          ? 'Script is empty — write or generate narration in Step 2.'
          : issues.length > 0
            ? `${issues.length} formatting issue(s) detected (${issues[0].label}). Clean in Step 2.`
            : `${words} clean words · ${pacing.message}`,
      status: words === 0 ? 'error' : issues.length > 0 || pacing.status !== 'optimal' ? 'warn' : 'ok',
    },
    {
      id: 'beats',
      label: 'Synced Evidence-Board Beats',
      detail:
        project.beats.length > 0
          ? `${project.beats.length} beats spanning 0.0s – ${project.duration.toFixed(1)}s`
          : 'No beats generated yet.',
      status: project.beats.length > 0 ? 'ok' : 'error',
    },
    {
      id: 'audio',
      label: 'Voiceover Audio Track',
      detail: hasAudio
        ? `${project.voFilename} attached and synced to ${project.duration.toFixed(1)}s`
        : 'Optional: generate TTS or drop vo.mp3 in Step 2 to bundle audio directly.',
      status: hasAudio ? 'ok' : 'warn',
    },
  ];
}
