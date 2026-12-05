import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clapperboard,
  Film,
  Music2,
  RotateCcw,
  Sliders,
  Sparkles,
  Video,
  Zap,
} from 'lucide-react';
import { DURATION_PRESETS, FORMAT_CONFIG, SURFACE_CONFIG } from '../data/curatedTopics';
import type {
  AdvancedVideoSettings,
  AspectRatio,
  DocumentaryProject,
  ExportQuality,
  FilmGrainLevel,
  FpsOption,
  LoudnessTarget,
  MotionIntensity,
  MusicMood,
  ProductionEngine,
  StudioMode,
  SurfaceId,
  VignetteLevel,
} from '../types/studio';
import { countWords, DEFAULT_VIDEO_SETTINGS, evaluatePacing, fmtMMSS } from '../utils/documentary';
import { LiveBoardPreview } from './LiveBoardPreview';

interface Step1FormatProps {
  project: DocumentaryProject;
  studioMode: StudioMode;
  hasAudio?: boolean;
  onUpdateProject: (patch: Partial<DocumentaryProject>, rebuildBeats?: boolean) => void;
  onNextStep: () => void;
}

const QUICK_PRESETS: Array<{
  id: string;
  label: string;
  subtitle: string;
  detail: string;
  aspect: AspectRatio;
  duration: number;
  wpm: number;
  surface: SurfaceId;
}> = [
  {
    id: 'yt-doc',
    label: 'YouTube Documentary',
    subtitle: 'Widescreen Cinema',
    detail: '16:9 · 90s · Map Board',
    aspect: '16:9',
    duration: 90,
    wpm: 140,
    surface: 'map_board',
  },
  {
    id: 'viral-shorts',
    label: 'Viral Shorts / Reels',
    subtitle: 'Vertical Fast-Cut',
    detail: '9:16 · 60s · Paper Press',
    aspect: '9:16',
    duration: 60,
    wpm: 160,
    surface: 'paper_press',
  },
  {
    id: 'deep-dive',
    label: 'Deep Investigation',
    subtitle: 'Long-Form Essay',
    detail: '16:9 · 3 min · Chalk Board',
    aspect: '16:9',
    duration: 180,
    wpm: 135,
    surface: 'chalk_case_board',
  },
];

const ACCENT_SWATCHES = [
  { label: 'Theme Default', hex: '' },
  { label: 'AvEsLuTion Red', hex: '#d0312d' },
  { label: 'Amber Gold', hex: '#f59e0b' },
  { label: 'Signal Cyan', hex: '#06b6d4' },
  { label: 'Emerald', hex: '#10b981' },
];

export function Step1Format({
  project,
  studioMode,
  hasAudio = false,
  onUpdateProject,
  onNextStep,
}: Step1FormatProps) {
  const [durationDraft, setDurationDraft] = useState(String(Math.round(project.duration)));

  useEffect(() => {
    setDurationDraft(String(Math.round(project.duration)));
  }, [project.duration]);

  const vs = project.videoSettings || DEFAULT_VIDEO_SETTINGS;
  const wordCount = countWords(project.voScript);
  const pacing = useMemo(
    () => evaluatePacing(wordCount, project.duration, project.wpm),
    [wordCount, project.duration, project.wpm],
  );

  const patchVideo = (patch: Partial<AdvancedVideoSettings>) => {
    onUpdateProject({ videoSettings: { ...vs, ...patch } });
  };

  const commitDurationDraft = (raw: string) => {
    const val = Number(raw);
    if (Number.isFinite(val) && val >= 15 && val <= 1800) {
      const rounded = Math.round(val);
      setDurationDraft(String(rounded));
      onUpdateProject({ duration: rounded }, true);
    } else {
      setDurationDraft(String(Math.round(project.duration)));
    }
  };

  const simpleDurations = DURATION_PRESETS.slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Basic vs Advanced Controls */}
        <div className="space-y-6 lg:col-span-7">
          <section className="studio-card rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
            {studioMode === 'simple' ? (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-2.5 dark:border-blue-900/50 dark:bg-blue-950/30">
                <div className="flex items-center gap-2 text-xs font-medium text-blue-950 dark:text-blue-200">
                  <Zap className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>
                    <strong>Basic Autopilot:</strong> Pick a preset &amp; board look, then click Next — pacing &amp; render settings are automatic.
                  </span>
                </div>
              </div>
            ) : null}

            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  01. Video Format Setup
                </h1>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                  {studioMode === 'simple'
                    ? 'Choose your format and visual board. Page 2 calibrates your 6-topic AI pack automatically.'
                    : 'Configure resolution, runtime, production engine, camera dynamics, grading, and audio mastering.'}
                </p>
              </div>
              <div className="rounded-full bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700 tabular-nums dark:bg-blue-950/50 dark:text-blue-300">
                ~{pacing.targetWords}w · {project.wpm} WPM
              </div>
            </div>

            {/* One-Click Quick Format Presets (Hero Cards in Basic Mode) */}
            <div className="mb-6">
              <span className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                One-Click Format Presets
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {QUICK_PRESETS.map((preset) => {
                  const active =
                    project.aspect === preset.aspect &&
                    project.surface === preset.surface &&
                    (hasAudio || Math.abs(project.duration - preset.duration) < 0.5);
                  const isVertical = preset.aspect === '9:16';
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateProject(
                          {
                            aspect: preset.aspect,
                            ...(hasAudio ? {} : { duration: preset.duration }),
                            wpm: preset.wpm,
                            surface: preset.surface,
                          },
                          !hasAudio,
                        )
                      }
                      className={`group flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                        active
                          ? 'border-blue-600 bg-blue-50/80 ring-1 ring-blue-600 dark:border-blue-500 dark:bg-blue-950/40 dark:ring-blue-500'
                          : 'border-slate-200 bg-slate-50/70 hover:border-blue-400 hover:bg-white dark:border-slate-800 dark:bg-[#131b2c] dark:hover:border-blue-500'
                      }`}
                    >
                      <div className="mb-2 flex w-full items-center justify-between">
                        <span
                          className={`inline-flex items-center justify-center rounded border ${
                            isVertical ? 'h-5 w-3.5' : 'h-4 w-6'
                          } ${
                            active
                              ? 'border-blue-600 bg-blue-600/15'
                              : 'border-slate-400/60 bg-slate-200/60 dark:border-slate-600 dark:bg-slate-800'
                          }`}
                          aria-hidden="true"
                        />
                        {active && (
                          <span className="font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400">
                            Selected
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{preset.label}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{preset.subtitle}</div>
                      <div className="mt-1.5 font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                        {preset.detail}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect Ratio (shown in Advanced; Basic users use Presets or toggle cleanly) */}
            {studioMode === 'advanced' && (
              <div>
                <span className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Aspect Ratio
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(FORMAT_CONFIG) as AspectRatio[]).map((fmtKey) => {
                    const item = FORMAT_CONFIG[fmtKey];
                    const active = project.aspect === fmtKey;
                    return (
                      <button
                        key={fmtKey}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateProject({ aspect: fmtKey })}
                        className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-200'
                        }`}
                      >
                        <div className="text-xs font-bold whitespace-nowrap">{item.label}</div>
                        <div
                          className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                            active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {item.shortLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Runtime Presets (+ Custom Seconds in Advanced) */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor={studioMode === 'advanced' ? 'inpCustomDuration' : undefined}
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Target Video Length
                </label>
                <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {hasAudio ? 'Synced to audio · ' : ''}
                  {fmtMMSS(project.duration)} ({Math.round(project.duration * vs.fps).toLocaleString()} frames @ {vs.fps}fps)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(studioMode === 'simple' ? simpleDurations : DURATION_PRESETS).map((preset) => {
                  const active = Math.abs(project.duration - preset.seconds) < 0.5;
                  return (
                    <button
                      key={preset.seconds}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateProject({ duration: preset.seconds }, true)}
                      className={`rounded-lg border px-3.5 py-2 text-xs font-semibold tabular-nums transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                {studioMode === 'advanced' && (
                  <div className="flex items-center gap-1.5">
                    <input
                      id="inpCustomDuration"
                      type="number"
                      min={15}
                      max={1800}
                      step={1}
                      value={durationDraft}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setDurationDraft(raw);
                        const val = Number(raw);
                        if (raw.trim() !== '' && Number.isFinite(val) && val >= 15 && val <= 1800) {
                          onUpdateProject({ duration: Math.round(val) }, true);
                        }
                      }}
                      onBlur={() => commitDurationDraft(durationDraft)}
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                    />
                    <span className="text-xs text-slate-500 dark:text-slate-400">sec</span>
                  </div>
                )}
              </div>
            </div>

            {/* Main Featured Preset: AvEsLuTion Master Cinema (Advanced Mode Switcher) */}
            {studioMode === 'advanced' && (
              <div className="mt-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Production Engine &amp; Main Preset
                  </span>
                  <div
                    role="group"
                    aria-label="Production engine mode"
                    className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-[#131b2c]"
                  >
                    {(
                      [
                        { id: 'master_cinema' as ProductionEngine, label: 'Master Cinema (14-file)' },
                        { id: 'quick_board' as ProductionEngine, label: 'Quick Board (7-file)' },
                      ] as const
                    ).map((eng) => {
                      const active = project.productionEngine === eng.id;
                      return (
                        <button
                          key={eng.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onUpdateProject({ productionEngine: eng.id })}
                          className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                        >
                          {eng.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

              <button
                type="button"
                data-testid="master-cinema-preset-card"
                aria-pressed={project.productionEngine === 'master_cinema'}
                onClick={() => onUpdateProject({ productionEngine: 'master_cinema', includeVintageInsert: true })}
                className={`w-full rounded-xl border p-4 text-left transition-all ${
                  project.productionEngine === 'master_cinema'
                    ? 'border-rose-500 bg-gradient-to-br from-slate-900 via-[#10232b] to-[#1f1318] text-white ring-1 ring-rose-500 shadow-md'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-rose-400 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white uppercase">
                        <Clapperboard className="h-3 w-3" aria-hidden="true" />
                        Main Preset · Original Skill Pack
                      </span>
                      <span
                        className={`font-mono text-[10px] font-semibold ${
                          project.productionEngine === 'master_cinema'
                            ? 'text-emerald-300'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {project.productionEngine === 'master_cinema' ? '● Active Engine' : 'Click to Activate'}
                      </span>
                    </div>
                    <h2
                      className={`mt-2 font-display text-sm font-bold sm:text-base ${
                        project.productionEngine === 'master_cinema' ? 'text-white' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      AvEsLuTion Master Cinema (board_engine + vintage_engine)
                    </h2>
                    <p
                      className={`mt-0.5 text-xs leading-relaxed ${
                        project.productionEngine === 'master_cinema'
                          ? 'text-slate-300'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Continuous 5000×4100 camera world, rotated pinned cards, zero-drift red strings, sepia 12fps Vintage 2D Silent-Film insert, and -14 LUFS full sound bed.
                    </p>
                  </div>

                  <div
                    className="hidden shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-black/35 p-2 sm:flex"
                    aria-hidden="true"
                  >
                    <div className="relative h-12 w-16 overflow-hidden rounded border border-white/20 bg-[#0e2a3b]">
                      <div className="absolute top-2 left-2 h-6 w-8 -rotate-6 rounded-xs bg-[#eae3d2]" />
                      <div className="absolute right-2 bottom-2 h-6 w-8 rotate-6 rounded-xs bg-[#eae3d2]" />
                      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 64 48">
                        <line x1="18" y1="16" x2="46" y2="30" stroke="#d0312d" strokeWidth="2" />
                      </svg>
                    </div>
                    <div className="flex h-12 w-14 flex-col items-center justify-center rounded border border-[#58422e] bg-[#e2d0ac] text-[#34261a]">
                      <Film className="h-3.5 w-3.5 text-[#b22820]" />
                      <span className="mt-0.5 font-mono text-[8px] font-bold">12FPS 2D</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[10px]">
                  {[
                    '5000×4100 Camera',
                    'Zero-Drift Red Strings',
                    'Vintage 2D Silent-Film',
                    `${vs.loudnessLufs} LUFS Sound Bed`,
                  ].map((pill) => (
                    <span
                      key={pill}
                      className={`rounded px-2 py-0.5 ${
                        project.productionEngine === 'master_cinema'
                          ? 'bg-white/10 text-slate-200'
                          : 'bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {pill}
                    </span>
                  ))}
                </div>
              </button>

              {project.productionEngine === 'quick_board' && (
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-300">
                  <Zap className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  <span>
                    <strong>Quick Board (7-file)</strong> active — lightweight single-script <code className="font-mono">render_all.py</code> bundle using the theme selected below.
                  </span>
                </div>
              )}

              {project.productionEngine === 'master_cinema' && studioMode === 'advanced' && (
                <label
                  htmlFor="chkVintageInsert"
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-800 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-200"
                >
                  <input
                    id="chkVintageInsert"
                    type="checkbox"
                    checked={project.includeVintageInsert}
                    onChange={(e) => onUpdateProject({ includeVintageInsert: e.target.checked })}
                    className="h-4 w-4 accent-rose-600"
                  />
                  <span>
                    Include <strong>Vintage 2D Silent-Film Insert</strong> (<code className="font-mono">vintage_engine.py</code> sepia boiling-ink cutaway + intertitle)
                  </span>
                </label>
              )}
              </div>
            )}

            {/* Visual Evidence-Board Surface Picker */}
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {studioMode === 'simple' ? 'Choose Board Look' : 'Visual Theme & Evidence-Board Surface'}
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Applies surface tone to live stage &amp; export
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3" data-testid="surface-theme-grid">
                {(Object.keys(SURFACE_CONFIG) as SurfaceId[]).map((surfKey) => {
                  const s = SURFACE_CONFIG[surfKey];
                  const active = project.surface === surfKey;
                  return (
                    <button
                      key={surfKey}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateProject({ surface: surfKey })}
                      className={`group flex flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                        active
                          ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:border-blue-500 dark:bg-blue-950/30 dark:ring-blue-500'
                          : 'border-slate-200 bg-slate-50/60 hover:border-slate-400 dark:border-slate-800 dark:bg-[#131b2c]/70 dark:hover:border-slate-600'
                      }`}
                    >
                      <div
                        className="relative mb-2 h-14 w-full overflow-hidden rounded-lg border border-black/15"
                        style={{
                          backgroundColor: s.hex,
                          backgroundImage: `linear-gradient(to right, ${s.gridHex} 1px, transparent 1px), linear-gradient(to bottom, ${s.gridHex} 1px, transparent 1px)`,
                          backgroundSize: '12px 12px',
                        }}
                        aria-hidden="true"
                      >
                        {s.pattern === 'corkboard' && (
                          <div className="absolute inset-0 border-2" style={{ borderColor: '#462d18' }} />
                        )}
                        {s.pattern === 'broadsheet' && (
                          <div className="absolute inset-x-2 top-1.5 h-px opacity-50" style={{ backgroundColor: s.inkHex }} />
                        )}
                        {s.pattern === 'cartography' && (
                          <div
                            className="absolute -top-3 -right-3 h-10 w-10 rounded-full border opacity-55"
                            style={{ borderColor: s.secondaryAccentHex }}
                          />
                        )}
                        {s.pattern === 'cyber_hud' && (
                          <div
                            className="absolute top-1.5 right-1.5 h-3 w-3 rounded-full border"
                            style={{ borderColor: s.accentHex }}
                          />
                        )}
                        <div
                          className="absolute inset-x-3 top-3 bottom-2 flex items-center justify-between rounded-xs border px-2 shadow-xs"
                          style={{
                            backgroundColor: s.cardHex,
                            borderColor: s.cardDark ? s.secondaryAccentHex : 'rgba(15,23,42,0.2)',
                          }}
                        >
                          <div className="space-y-1">
                            <div className="h-1.5 w-8 rounded-xs" style={{ backgroundColor: s.accentHex }} />
                            <div className="h-1.5 w-14 rounded-xs opacity-60" style={{ backgroundColor: s.inkHex }} />
                          </div>
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.accentHex }} />
                        </div>
                      </div>

                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{s.name}</span>
                        {active && (
                          <span className="font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        {s.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ADVANCED MODE ONLY: Pro Video & Cinema Engineering Deck */}
            {studioMode === 'advanced' && (
              <div
                data-testid="pro-video-controls"
                className="mt-6 space-y-5 border-t border-slate-200 pt-6 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      Pro Video &amp; Cinema Director Controls
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject({
                        wpm: 140,
                        videoSettings: { ...DEFAULT_VIDEO_SETTINGS },
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600 dark:text-slate-400"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset Video Defaults
                  </button>
                </div>

                {/* 1. Camera & Export Settings */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#131b2c]/70">
                  <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Video className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    Camera, Frame Rate &amp; Export Bitrate
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="selFps" className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Frame Rate (FPS)
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([24, 30, 60] as FpsOption[]).map((f) => (
                          <button
                            key={f}
                            type="button"
                            aria-pressed={vs.fps === f}
                            onClick={() => patchVideo({ fps: f })}
                            className={`rounded-md border py-1.5 font-mono text-xs font-semibold ${
                              vs.fps === f
                                ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                                : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300'
                            }`}
                          >
                            {f} fps
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="selQuality" className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        H.264 Export Quality (CRF)
                      </label>
                      <select
                        id="selQuality"
                        value={vs.quality}
                        onChange={(e) => patchVideo({ quality: e.target.value as ExportQuality })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                      >
                        <option value="master_crf18">Master Archival (CRF 18)</option>
                        <option value="balanced_crf24">Balanced Delivery (CRF 24)</option>
                        <option value="draft_crf28">Fast Draft Preview (CRF 28)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="selMotion" className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Camera Motion Intensity
                      </label>
                      <select
                        id="selMotion"
                        value={vs.motionIntensity}
                        onChange={(e) => patchVideo({ motionIntensity: e.target.value as MotionIntensity })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                      >
                        <option value="subtle">Subtle Drift (±3%)</option>
                        <option value="documentary">Documentary Standard (±6%)</option>
                        <option value="kinetic">Kinetic Dynamic (±10%)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="selTilt" className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Pinned Card Tilt Angle
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { deg: 0, label: '0° Flat' },
                          { deg: 4, label: '±4° Classic' },
                          { deg: 8, label: '±8° Bold' },
                        ].map((opt) => (
                          <button
                            key={opt.deg}
                            type="button"
                            aria-pressed={vs.cardTiltDeg === opt.deg}
                            onClick={() => patchVideo({ cardTiltDeg: opt.deg })}
                            className={`rounded-md border py-1.5 font-mono text-[11px] font-semibold ${
                              vs.cardTiltDeg === opt.deg
                                ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                                : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Film & Color Grading */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#131b2c]/70">
                  <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Film className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    Film Texture, Vignette &amp; Accent Color
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <span className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Film Grain Overlay
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['off', 'subtle', 'heavy'] as FilmGrainLevel[]).map((g) => (
                          <button
                            key={g}
                            type="button"
                            aria-pressed={vs.filmGrain === g}
                            onClick={() => patchVideo({ filmGrain: g })}
                            className={`rounded-md border py-1.5 text-xs font-semibold capitalize ${
                              vs.filmGrain === g
                                ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                                : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300'
                            }`}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Lens Vignette
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['off', 'cinema', 'deep'] as VignetteLevel[]).map((v) => (
                          <button
                            key={v}
                            type="button"
                            aria-pressed={vs.vignette === v}
                            onClick={() => patchVideo({ vignette: v })}
                            className={`rounded-md border py-1.5 text-xs font-semibold capitalize ${
                              vs.vignette === v
                                ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                                : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300'
                            }`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <span className="mb-1.5 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Accent String &amp; Pin Highlight Color
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {ACCENT_SWATCHES.map((sw) => {
                          const active = vs.accentOverride === sw.hex;
                          return (
                            <button
                              key={sw.label}
                              type="button"
                              aria-pressed={active}
                              onClick={() => patchVideo({ accentOverride: sw.hex })}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                                active
                                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-300'
                                  : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300'
                              }`}
                            >
                              <span
                                className="h-3 w-3 rounded-full border border-black/20"
                                style={{ backgroundColor: sw.hex || SURFACE_CONFIG[project.surface].accentHex }}
                                aria-hidden="true"
                              />
                              {sw.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Pacing, Tagline & Audio Mastering */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#131b2c]/70">
                  <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Music2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    Script Pacing, Sound Bed &amp; Loudness Mastering
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label htmlFor="rngWpm" className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                          Narrator Speaking Pace
                        </label>
                        <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums dark:text-slate-200">
                          {project.wpm} WPM
                        </span>
                      </div>
                      <input
                        id="rngWpm"
                        type="range"
                        min={110}
                        max={180}
                        step={5}
                        value={project.wpm}
                        onChange={(e) => onUpdateProject({ wpm: Number(e.target.value) })}
                        className="h-2 w-full accent-blue-600"
                      />
                      <div className="mt-1 flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                        <span>110 · Deliberate</span>
                        <span>140 · Documentary</span>
                        <span>180 · Shorts</span>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="inpSubtitle"
                        className="mb-1.5 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                      >
                        Closing Title Tagline
                      </label>
                      <input
                        id="inpSubtitle"
                        type="text"
                        value={project.subtitle}
                        onChange={(e) => onUpdateProject({ subtitle: e.target.value })}
                        placeholder="e.g. THE SPARK"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs uppercase text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label htmlFor="selMood" className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Procedural Sound Bed Mood
                      </label>
                      <select
                        id="selMood"
                        value={vs.musicMood}
                        onChange={(e) => patchVideo({ musicMood: e.target.value as MusicMood })}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                      >
                        <option value="dark_tension">Dark Tension Drone (Default)</option>
                        <option value="newsroom_pulse">Newsroom Investigation Pulse</option>
                        <option value="archival_minimal">Archival Minimal Pad</option>
                        <option value="silent">Silent (Voice + SFX Only)</option>
                      </select>
                    </div>

                    <div>
                      <span className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Audio Loudness Target
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {([-14, -16] as LoudnessTarget[]).map((lufs) => (
                          <button
                            key={lufs}
                            type="button"
                            aria-pressed={vs.loudnessLufs === lufs}
                            onClick={() => patchVideo({ loudnessLufs: lufs })}
                            className={`flex flex-col items-center justify-center rounded-lg border py-1.5 text-center transition-colors ${
                              vs.loudnessLufs === lufs
                                ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                                : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-300'
                            }`}
                          >
                            <span className="font-mono text-xs font-bold leading-tight">{lufs} LUFS</span>
                            <span
                              className={`text-[10px] leading-tight ${
                                vs.loudnessLufs === lufs
                                  ? 'text-blue-100'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {lufs === -14 ? 'YouTube' : 'Broadcast'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 pt-1 md:col-span-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={vs.enableHeartbeat}
                          onChange={(e) => patchVideo({ enableHeartbeat: e.target.checked })}
                          className="accent-blue-600"
                        />
                        48 Hz Tension Heartbeat Pulse
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={vs.enableProjectorSfx}
                          onChange={(e) => patchVideo({ enableProjectorSfx: e.target.checked })}
                          className="accent-blue-600"
                        />
                        24fps Vintage Projector Clatter SFX
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right column: Sticky Live Framing & Surface Monitor */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-20">
            <LiveBoardPreview
              project={project}
              mode="setup"
              onSelectSurface={(surface) => onUpdateProject({ surface })}
              onSelectEngine={studioMode === 'advanced' ? (productionEngine) => onUpdateProject({ productionEngine }) : undefined}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Changes auto-save locally to your active draft.
        </span>
        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-blue-700 hover:to-indigo-700"
        >
          Next: Topic &amp; AI Pack
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
