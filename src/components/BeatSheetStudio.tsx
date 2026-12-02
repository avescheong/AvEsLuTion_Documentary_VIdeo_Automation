import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Merge,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { BEAT_MOTIONS, BEAT_RECIPES } from '../data/curatedTopics';
import type { BeatItem, BeatMotion, BeatRecipe, DocumentaryProject } from '../types/studio';
import {
  addCustomBeat,
  applySmartRecipeVariety,
  deleteBeat,
  deriveBeatLabel,
  duplicateBeat,
  fmtMMSS,
  mergeBeatWithNext,
  moveBeat,
  recalculateBeatTimings,
  splitBeatAt,
} from '../utils/documentary';
import { playBeatSfxSequence, playPaperWhoosh, playStampThud, playTypewriterBurst } from '../utils/sfx';

interface BeatSheetStudioProps {
  project: DocumentaryProject;
  currentTime: number;
  hasAudio: boolean;
  soundEnabled: boolean;
  onJumpToTime: (t: number) => void;
  onUpdateBeats: (beats: BeatItem[]) => void;
  onResetBeats: () => void;
}

const RECIPE_ACCENT: Record<BeatRecipe, string> = {
  REVEAL_PHOTO: 'bg-sky-500',
  YEAR_CARD: 'bg-amber-500',
  NAME_TAG: 'bg-indigo-500',
  DOC_FOCUS: 'bg-emerald-500',
  THESIS: 'bg-violet-500',
  STAMP: 'bg-rose-500',
  CONNECT: 'bg-cyan-500',
  NETWORK_REVEAL: 'bg-teal-500',
  VINTAGE_2D_INSERT: 'bg-orange-500',
  TITLE_GLITCH: 'bg-red-600',
};

export function BeatSheetStudio({
  project,
  currentTime,
  hasAudio,
  soundEnabled,
  onJumpToTime,
  onUpdateBeats,
  onResetBeats,
}: BeatSheetStudioProps) {
  const [isHidden, setIsHidden] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [focusedBeatId, setFocusedBeatId] = useState<string>(project.beats[0]?.id || '');
  const [typedTitleChars, setTypedTitleChars] = useState<number>(999);
  const [auditioningBeatId, setAuditioningBeatId] = useState<string | null>(null);
  const cancelSfxRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cancelSfxRef.current?.();
    };
  }, []);

  // Keep focused beat valid when beats list changes
  const focusedBeat = useMemo(() => {
    return (
      project.beats.find((b) => b.id === focusedBeatId) ||
      project.beats.find(
        (b, i) =>
          currentTime >= b.t_start &&
          (i === project.beats.length - 1 ? currentTime <= b.t_end : currentTime < b.t_end),
      ) ||
      project.beats[0] ||
      null
    );
  }, [project.beats, focusedBeatId, currentTime]);

  const sfxStats = useMemo(() => {
    const typeCount = project.beats.filter((b) => b.sfxType).length;
    const whooshCount = project.beats.filter((b) => b.sfxWhoosh).length;
    const thudCount = project.beats.filter((b) => b.sfxThud).length;
    return { typeCount, whooshCount, thudCount };
  }, [project.beats]);

  const visibleBeats = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return project.beats;
    return project.beats.filter(
      (b) =>
        b.label.toLowerCase().includes(q) ||
        b.note.toLowerCase().includes(q) ||
        b.recipe.toLowerCase().includes(q) ||
        String(b.index) === q,
    );
  }, [project.beats, filterQuery]);

  const totalDuration = Math.max(5, Number(project.duration) || 90);
  const allTypeOn = project.beats.length > 0 && sfxStats.typeCount === project.beats.length;
  const allWhooshOn = project.beats.length > 0 && sfxStats.whooshCount === project.beats.length;

  const triggerAudition = (beat: BeatItem, alsoJumpAudio = false) => {
    cancelSfxRef.current?.();
    setFocusedBeatId(beat.id);
    setAuditioningBeatId(beat.id);
    setTypedTitleChars(0);

    if (alsoJumpAudio) {
      onJumpToTime(beat.t_start);
    }

    cancelSfxRef.current = playBeatSfxSequence(soundEnabled, beat, {
      onTypedCount: (n) => setTypedTitleChars(n),
      onDone: () => {
        setTypedTitleChars(999);
        setAuditioningBeatId(null);
      },
    });
  };

  const updateSingleBeat = (beatId: string, patch: Partial<BeatItem>, recalcTiming = false) => {
    const updated = project.beats.map((b) => (b.id === beatId ? { ...b, ...patch } : b));
    onUpdateBeats(recalcTiming ? recalculateBeatTimings(updated, totalDuration) : updated);
  };

  const handleBulkToggleType = () => {
    const nextVal = !allTypeOn;
    onUpdateBeats(project.beats.map((b) => ({ ...b, sfxType: nextVal })));
    if (nextVal) {
      playTypewriterBurst(soundEnabled, 8, { withBell: true });
    }
  };

  const handleBulkToggleWhoosh = () => {
    const nextVal = !allWhooshOn;
    onUpdateBeats(project.beats.map((b, i) => ({ ...b, sfxWhoosh: nextVal ? i > 0 || nextVal : false })));
    if (nextVal) playPaperWhoosh(soundEnabled);
  };

  const handleTitlesTypeOnly = () => {
    onUpdateBeats(
      project.beats.map((b, i) => ({
        ...b,
        sfxType: i === 0 || b.recipe === 'TITLE_GLITCH' || b.recipe === 'YEAR_CARD' || b.recipe === 'THESIS',
      })),
    );
    playTypewriterBurst(soundEnabled, 10, { withBell: true });
  };

  const handleEvenPacing = () => {
    const even = project.beats.map((b) => ({ ...b, weight: 10 }));
    onUpdateBeats(recalculateBeatTimings(even, totalDuration));
  };

  const handleSmartVariety = () => {
    const next = applySmartRecipeVariety(project.beats);
    onUpdateBeats(recalculateBeatTimings(next, totalDuration));
    playTypewriterBurst(soundEnabled, 9, { withBell: false });
  };

  const activeTitleDisplay = focusedBeat
    ? focusedBeat.label.slice(0, Math.min(focusedBeat.label.length, typedTitleChars))
    : '';

  return (
    <section
      data-testid="beat-sheet-studio"
      className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]"
    >
      {/* Header Bar with Hide/Show Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Editable Beat & Timing Sheet ({project.beats.length} Beats)
          </h2>
          <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {fmtMMSS(totalDuration)} total · {sfxStats.typeCount} Typewriter · {sfxStats.whooshCount} Whoosh ·{' '}
            {sfxStats.thudCount} Thud
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isHidden && (
            <>
              <button
                type="button"
                onClick={() => onUpdateBeats(addCustomBeat(project.beats, totalDuration, focusedBeat?.id))}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Beat
              </button>
              <button
                type="button"
                onClick={onResetBeats}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset Auto-Timing
              </button>
            </>
          )}
          <button
            type="button"
            aria-expanded={!isHidden}
            onClick={() => setIsHidden((h) => !h)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
          >
            {isHidden ? (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Show Beat Sheet
              </>
            ) : (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Hide Beat Sheet
              </>
            )}
          </button>
        </div>
      </div>

      {!isHidden && (
        <div className="mt-5 space-y-5">
          {/* BOLD INNOVATION: Proportional Visual Pacing Timeline + Live Typewriter Cue Audition Bar */}
          <div className="border-y border-slate-200 py-4 dark:border-slate-800">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pacing Rhythm & Cue Timeline
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                Click any beat block to audition its Whoosh · Typewriter · Thud cue stack
              </span>
            </div>

            {/* Proportional Track Blocks */}
            <div
              data-testid="pacing-timeline"
              className="relative flex w-full gap-1 overflow-x-auto pb-1"
              role="list"
              aria-label="Proportional beat pacing timeline"
            >
              {project.beats.map((beat, idx) => {
                const span = Math.max(0.4, beat.t_end - beat.t_start);
                const pct = Math.max(6, (span / totalDuration) * 100);
                const isFocused = focusedBeat?.id === beat.id;
                const isAudioCurrent =
                  currentTime >= beat.t_start &&
                  (idx === project.beats.length - 1 ? currentTime <= beat.t_end : currentTime < beat.t_end);
                const accentBar = RECIPE_ACCENT[beat.recipe] || 'bg-blue-500';
                return (
                  <button
                    key={beat.id}
                    type="button"
                    role="listitem"
                    aria-pressed={isFocused}
                    style={{ flexGrow: Math.round(span * 10), flexBasis: `${pct}%` }}
                    onClick={() => triggerAudition(beat, true)}
                    title={`Beat ${beat.index}: ${beat.label} (${span.toFixed(1)}s)`}
                    className={`group relative min-w-[78px] overflow-hidden rounded-md border px-2 py-2 text-left transition-colors ${
                      isFocused
                        ? 'border-blue-600 bg-blue-50/80 dark:border-blue-400 dark:bg-blue-950/40'
                        : isAudioCurrent
                          ? 'border-slate-400 bg-slate-100 dark:border-slate-600 dark:bg-[#1a243a]'
                          : 'border-slate-200 bg-slate-50 hover:border-blue-400 dark:border-slate-800 dark:bg-[#131b2c] dark:hover:border-blue-500'
                    }`}
                  >
                    <span className={`absolute inset-x-0 top-0 h-0.5 ${accentBar}`} aria-hidden="true" />
                    <div className="flex items-center justify-between gap-1 font-mono text-[11px] tabular-nums">
                      <span className="font-bold text-slate-800 dark:text-slate-100">#{beat.index}</span>
                      <span className="text-slate-500 dark:text-slate-400">{span.toFixed(1)}s</span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      {beat.label}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 font-mono text-[10px] text-slate-400 dark:text-slate-500">
                      <span className={beat.sfxType ? 'font-bold text-blue-600 dark:text-blue-400' : 'opacity-35'}>
                        T
                      </span>
                      <span className={beat.sfxWhoosh ? 'font-bold text-slate-700 dark:text-slate-300' : 'opacity-35'}>
                        W
                      </span>
                      <span className={beat.sfxThud ? 'font-bold text-rose-600 dark:text-rose-400' : 'opacity-35'}>
                        B
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Live Typewriter Title Ticker & Cue Audition Strip */}
            {focusedBeat && (
              <div
                data-testid="typewriter-audition-bar"
                className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#0a0f1d] px-4 py-2.5 text-slate-100"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-blue-400 tabular-nums">
                    BEAT {focusedBeat.index} · {focusedBeat.t_start.toFixed(1)}s–{focusedBeat.t_end.toFixed(1)}s
                  </span>
                  <span
                    data-testid="typewriter-title-readout"
                    className="truncate font-mono text-xs font-bold tracking-wide text-white"
                  >
                    {activeTitleDisplay}
                    <span className="ml-0.5 text-blue-400">_</span>
                  </span>
                  {!soundEnabled && (
                    <span className="hidden font-mono text-[11px] text-amber-300 sm:inline">
                      (SFX muted in top bar)
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => triggerAudition(focusedBeat, false)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {auditioningBeatId === focusedBeat.id ? 'Typing Title…' : 'Audition Beat SFX'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bulk Director Controls + Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-60">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                aria-label="Filter beats by tag, recipe, or spoken line"
                placeholder="Filter beats…"
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={allTypeOn}
                onClick={handleBulkToggleType}
                className={`whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-semibold ${
                  allTypeOn
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200'
                }`}
              >
                {allTypeOn ? 'Typewriter: All On' : 'All Typewriter On'}
              </button>
              <button
                type="button"
                onClick={handleTitlesTypeOnly}
                className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                Titles Only Typewriter
              </button>
              <button
                type="button"
                aria-pressed={allWhooshOn}
                onClick={handleBulkToggleWhoosh}
                className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                {allWhooshOn ? 'Mute All Whoosh' : 'All Whoosh On'}
              </button>
              <button
                type="button"
                onClick={handleSmartVariety}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Smart Recipes & Tags
              </button>
              <button
                type="button"
                onClick={handleEvenPacing}
                className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                Even Pacing
              </button>
            </div>
          </div>

          {/* High-Density 2-Line Editorial Beat Rows (Zero Clipped Inputs, Full Controls) */}
          {visibleBeats.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No beats match “{filterQuery}”.{' '}
              <button
                type="button"
                onClick={() => setFilterQuery('')}
                className="font-semibold text-blue-600 underline dark:text-blue-400"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div
              data-testid="beat-rows-list"
              className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800"
            >
              {visibleBeats.map((beat) => {
                const isFocused = focusedBeat?.id === beat.id;
                const isActiveRow = currentTime >= beat.t_start && currentTime <= beat.t_end;
                const durSec = beat.t_end - beat.t_start;
                const isFirst = beat.index === 1;
                const isLast = beat.index === project.beats.length;
                const isLongShot = durSec > 9.5;

                return (
                  <div
                    key={beat.id}
                    data-testid={`beat-row-${beat.index}`}
                    onClick={() => setFocusedBeatId(beat.id)}
                    className={`py-3.5 transition-colors ${
                      isFocused
                        ? 'bg-blue-50/50 dark:bg-blue-950/20'
                        : isActiveRow
                          ? 'bg-slate-50/80 dark:bg-[#131b2c]/60'
                          : ''
                    }`}
                  >
                    {/* Line 1: Index + Window + Full-Width On-Screen Tag + Recipe + Motion + Pacing + Row Structure Actions */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Play and audition beat ${beat.index}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerAudition(beat, true);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs font-bold text-slate-800 hover:border-blue-500 hover:text-blue-600 tabular-nums dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                      >
                        <Play className="h-2.5 w-2.5" aria-hidden="true" />
                        {beat.index}
                      </button>

                      <span className="w-[104px] shrink-0 font-mono text-xs font-semibold text-blue-600 tabular-nums dark:text-blue-400">
                        {beat.t_start.toFixed(1)}s – {beat.t_end.toFixed(1)}s
                      </span>

                      {/* Generous Unclipped On-Screen Tag Input + 1-click Smart Tag */}
                      <div className="flex min-w-[220px] flex-1 items-center gap-1">
                        <input
                          type="text"
                          aria-label={`On-screen tag for beat ${beat.index}`}
                          value={beat.label}
                          onChange={(e) => updateSingleBeat(beat.id, { label: e.target.value })}
                          placeholder="ON-SCREEN TITLE TAG"
                          className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                        />
                        <button
                          type="button"
                          title="Generate concise smart tag from spoken line"
                          aria-label={`Generate smart tag for beat ${beat.index}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            const smart = deriveBeatLabel(beat.note, beat.index);
                            updateSingleBeat(beat.id, { label: smart });
                            playTypewriterBurst(soundEnabled, Math.min(10, smart.length));
                          }}
                          className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-400"
                        >
                          <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      {/* Visual Recipe */}
                      <select
                        aria-label={`Visual recipe for beat ${beat.index}`}
                        value={beat.recipe}
                        onChange={(e) => {
                          const nextRec = e.target.value as BeatRecipe;
                          updateSingleBeat(beat.id, {
                            recipe: nextRec,
                            sfxThud: nextRec === 'STAMP' ? true : beat.sfxThud,
                            sfxType: nextRec === 'TITLE_GLITCH' || nextRec === 'YEAR_CARD' ? true : beat.sfxType,
                          });
                          if (nextRec === 'TITLE_GLITCH' || nextRec === 'YEAR_CARD') {
                            playTypewriterBurst(soundEnabled, 8, { withBell: true });
                          } else if (nextRec === 'STAMP') {
                            playStampThud(soundEnabled);
                          }
                        }}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                      >
                        {BEAT_RECIPES.map((rec) => (
                          <option key={rec.id} value={rec.id}>
                            {rec.label}
                          </option>
                        ))}
                      </select>

                      {/* Camera Motion */}
                      <select
                        aria-label={`Camera motion for beat ${beat.index}`}
                        value={beat.motion || 'zoom_in'}
                        onChange={(e) => updateSingleBeat(beat.id, { motion: e.target.value as BeatMotion })}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                      >
                        {BEAT_MOTIONS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>

                      {/* Pacing Weight Controls */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Shorten beat ${beat.index}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            updateSingleBeat(beat.id, { weight: Math.max(2, Math.round(beat.weight * 0.85)) }, true);
                          }}
                          className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs text-slate-700 hover:border-blue-500 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300"
                        >
                          −
                        </button>
                        <span
                          className={`w-11 text-center font-mono text-xs font-semibold tabular-nums ${
                            isLongShot ? 'text-amber-600 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'
                          }`}
                          title={isLongShot ? 'Long shot (>9.5s) — consider splitting for tighter pacing' : 'Beat duration'}
                        >
                          {durSec.toFixed(1)}s
                        </span>
                        <button
                          type="button"
                          aria-label={`Extend beat ${beat.index}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            updateSingleBeat(beat.id, { weight: Math.round(beat.weight * 1.18) + 1 }, true);
                          }}
                          className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs text-slate-700 hover:border-blue-500 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300"
                        >
                          +
                        </button>
                      </div>

                      {/* Structural Row Actions: Up, Down, Split, Merge, Duplicate, Delete */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isFirst}
                          title="Move beat up"
                          aria-label={`Move beat ${beat.index} up`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateBeats(moveBeat(project.beats, beat.id, -1, totalDuration));
                          }}
                          className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:border-blue-500 hover:text-blue-600 disabled:opacity-35 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          title="Move beat down"
                          aria-label={`Move beat ${beat.index} down`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateBeats(moveBeat(project.beats, beat.id, 1, totalDuration));
                          }}
                          className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:border-blue-500 hover:text-blue-600 disabled:opacity-35 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          title="Split beat into two timed cuts"
                          aria-label={`Split beat ${beat.index}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateBeats(splitBeatAt(project.beats, beat.id, totalDuration));
                          }}
                          className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300"
                        >
                          <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          title="Merge with next beat"
                          aria-label={`Merge beat ${beat.index} with next`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateBeats(mergeBeatWithNext(project.beats, beat.id, totalDuration));
                          }}
                          className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:border-blue-500 hover:text-blue-600 disabled:opacity-35 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300"
                        >
                          <Merge className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          title="Duplicate beat"
                          aria-label={`Duplicate beat ${beat.index}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateBeats(duplicateBeat(project.beats, beat.id, totalDuration));
                          }}
                          className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={project.beats.length <= 1}
                          title="Delete beat"
                          aria-label={`Delete beat ${beat.index}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateBeats(deleteBeat(project.beats, beat.id, totalDuration));
                          }}
                          className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:border-red-500 hover:text-red-600 disabled:opacity-35 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {/* Line 2: Editable Spoken Line + Explicit SFX Checkboxes (Typewriter, Whoosh, Thud) + Hear Cue */}
                    <div className="mt-2.5 flex flex-wrap items-start gap-3 pl-0 sm:pl-11">
                      <textarea
                        rows={2}
                        aria-label={`Spoken line for beat ${beat.index}`}
                        value={beat.note}
                        onChange={(e) => updateSingleBeat(beat.id, { note: e.target.value })}
                        className="min-w-[240px] flex-1 resize-y rounded-md border border-transparent bg-slate-50 px-2.5 py-1.5 text-xs leading-relaxed text-slate-700 hover:border-slate-200 focus:border-blue-600 focus:bg-white focus:outline-none dark:bg-[#131b2c] dark:text-slate-200 dark:hover:border-slate-700 dark:focus:bg-[#090e1a]"
                      />

                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-600 dark:text-slate-300">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap font-medium">
                          <input
                            type="checkbox"
                            checked={beat.sfxType}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              updateSingleBeat(beat.id, { sfxType: checked });
                              if (checked) {
                                playTypewriterBurst(soundEnabled, Math.min(10, beat.label.length || 8), {
                                  withBell: beat.recipe === 'TITLE_GLITCH' || beat.recipe === 'YEAR_CARD',
                                });
                              }
                            }}
                            className="accent-blue-600"
                          />
                          Typewriter
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={beat.sfxWhoosh}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              updateSingleBeat(beat.id, { sfxWhoosh: checked });
                              if (checked) playPaperWhoosh(soundEnabled);
                            }}
                            className="accent-blue-600"
                          />
                          Whoosh
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={beat.sfxThud}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              updateSingleBeat(beat.id, { sfxThud: checked });
                              if (checked) playStampThud(soundEnabled);
                            }}
                            className="accent-blue-600"
                          />
                          Thud
                        </label>
                        <button
                          type="button"
                          title={`Audition SFX cues for beat ${beat.index}`}
                          aria-label={`Audition SFX for beat ${beat.index}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerAudition(beat, false);
                          }}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-200"
                        >
                          <Volume2 className="h-3 w-3" aria-hidden="true" />
                          Hear
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {hasAudio && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tip: Clicking any beat block or Play button jumps your voiceover player to that exact timestamp while auditioning its SFX cues.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
