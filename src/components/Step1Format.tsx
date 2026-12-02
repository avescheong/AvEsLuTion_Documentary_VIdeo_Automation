import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clapperboard, Film, Sparkles, Zap } from 'lucide-react';
import { DURATION_PRESETS, FORMAT_CONFIG, SURFACE_CONFIG } from '../data/curatedTopics';
import type { AspectRatio, DocumentaryProject, ProductionEngine, StudioMode, SurfaceId } from '../types/studio';
import { countWords, evaluatePacing, fmtMMSS } from '../utils/documentary';
import { LiveBoardPreview } from './LiveBoardPreview';

interface Step1FormatProps {
  project: DocumentaryProject;
  studioMode: StudioMode;
  onUpdateProject: (patch: Partial<DocumentaryProject>, rebuildBeats?: boolean) => void;
  onNextStep: () => void;
}

const QUICK_PRESETS: Array<{
  id: string;
  label: string;
  detail: string;
  aspect: AspectRatio;
  duration: number;
  wpm: number;
  surface: SurfaceId;
}> = [
  {
    id: 'yt-doc',
    label: 'YouTube Doc',
    detail: '16:9 · 90s · Map Board',
    aspect: '16:9',
    duration: 90,
    wpm: 140,
    surface: 'map_board',
  },
  {
    id: 'viral-shorts',
    label: 'Viral Shorts',
    detail: '9:16 · 60s · Paper Press',
    aspect: '9:16',
    duration: 60,
    wpm: 160,
    surface: 'paper_press',
  },
  {
    id: 'deep-dive',
    label: 'Deep Dive',
    detail: '16:9 · 3 min · Chalk Board',
    aspect: '16:9',
    duration: 180,
    wpm: 135,
    surface: 'chalk_case_board',
  },
];

export function Step1Format({
  project,
  studioMode,
  onUpdateProject,
  onNextStep,
}: Step1FormatProps) {
  const [durationDraft, setDurationDraft] = useState(String(Math.round(project.duration)));

  useEffect(() => {
    setDurationDraft(String(Math.round(project.duration)));
  }, [project.duration]);

  const wordCount = countWords(project.voScript);
  const pacing = useMemo(
    () => evaluatePacing(wordCount, project.duration, project.wpm),
    [wordCount, project.duration, project.wpm],
  );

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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Format controls */}
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  01. Video Format Setup
                </h1>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                  Choose aspect ratio, runtime, and evidence-board theme. Page 2 will calibrate your 6-topic AI prompt to these exact settings.
                </p>
              </div>
              <div className="font-mono text-xs font-semibold text-blue-600 tabular-nums dark:text-blue-400">
                Target: ~{pacing.targetWords} words · {project.wpm} WPM
              </div>
            </div>

            {/* One-Click Quick Presets */}
            <div className="mb-6">
              <span className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                One-Click Quick Presets
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {QUICK_PRESETS.map((preset) => {
                  const active =
                    project.aspect === preset.aspect &&
                    Math.abs(project.duration - preset.duration) < 0.5 &&
                    project.surface === preset.surface;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateProject(
                          {
                            aspect: preset.aspect,
                            duration: preset.duration,
                            wpm: preset.wpm,
                            surface: preset.surface,
                          },
                          true,
                        )
                      }
                      className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-50/80 dark:border-blue-500 dark:bg-blue-950/40'
                          : 'border-slate-200 bg-slate-50/70 hover:border-blue-400 dark:border-slate-800 dark:bg-[#131b2c] dark:hover:border-blue-500'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{preset.label}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {preset.detail}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect Ratio */}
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
                          ? 'border-blue-600 bg-blue-600 text-white'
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

            {/* Runtime Presets + Exact Custom Seconds */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="inpCustomDuration"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Target Runtime
                </label>
                <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {fmtMMSS(project.duration)} ({Math.round(project.duration * 30).toLocaleString()} frames @ 30fps)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {DURATION_PRESETS.map((preset) => {
                  const active = Math.abs(project.duration - preset.seconds) < 0.5;
                  return (
                    <button
                      key={preset.seconds}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateProject({ duration: preset.seconds }, true)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold tabular-nums ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-400 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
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
              </div>
            </div>

            {/* Main Featured Preset: AvEsLuTion Master Cinema (Original Skill Pack) + Quick Board Switch */}
            <div className="mt-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Production Engine & Main Preset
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

                  {/* Mini Cinema + Vintage 2D Visual Strip */}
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
                    '-14 LUFS Sound Bed',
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

            {/* Visual Evidence-Board Surface Picker with Live Mini-Board Thumbnails */}
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Visual Theme & Evidence-Board Surface
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Applies surface tone to Master Cinema & Quick Board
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
                      className={`group flex flex-col items-start rounded-lg border p-2.5 text-left transition-all ${
                        active
                          ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:border-blue-500 dark:bg-blue-950/30 dark:ring-blue-500'
                          : 'border-slate-200 bg-slate-50/60 hover:border-slate-400 dark:border-slate-800 dark:bg-[#131b2c]/70 dark:hover:border-slate-600'
                      }`}
                    >
                      {/* Mini-Board Visual Preview Thumbnail */}
                      <div
                        className="relative mb-2 h-14 w-full overflow-hidden rounded border border-black/15"
                        style={{
                          backgroundColor: s.hex,
                          backgroundImage: `linear-gradient(to right, ${s.gridHex} 1px, transparent 1px), linear-gradient(to bottom, ${s.gridHex} 1px, transparent 1px)`,
                          backgroundSize: '12px 12px',
                        }}
                        aria-hidden="true"
                      >
                        {s.pattern === 'corkboard' && (
                          <div
                            className="absolute inset-0 border-2"
                            style={{ borderColor: '#462d18' }}
                          />
                        )}
                        {s.pattern === 'broadsheet' && (
                          <div
                            className="absolute inset-x-2 top-1.5 h-px opacity-50"
                            style={{ backgroundColor: s.inkHex }}
                          />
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
                            <div
                              className="h-1.5 w-8 rounded-xs"
                              style={{ backgroundColor: s.accentHex }}
                            />
                            <div
                              className="h-1.5 w-14 rounded-xs opacity-60"
                              style={{ backgroundColor: s.inkHex }}
                            />
                          </div>
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: s.accentHex }}
                          />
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

            {/* Simple vs Advanced Pacing & Tagline Controls */}
            {studioMode === 'advanced' ? (
              <div className="mt-6 grid grid-cols-1 gap-5 border-t border-slate-200 pt-5 md:grid-cols-2 dark:border-slate-800">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="rngWpm" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Narrator Speaking Pace
                    </label>
                    <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-300">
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
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>110 · Deliberate</span>
                    <span>140 · Documentary</span>
                    <span>180 · Fast Shorts</span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="inpSubtitle"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Closing Title Tagline
                  </label>
                  <input
                    id="inpSubtitle"
                    type="text"
                    value={project.subtitle}
                    onChange={(e) => onUpdateProject({ subtitle: e.target.value })}
                    placeholder="e.g. THE SPARK"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                  />
                </div>
              </div>
            ) : (
              <div
                data-testid="simple-format-summary"
                className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-400"
              >
                Auto pace: <strong className="font-mono text-slate-800 dark:text-slate-200">{project.wpm} WPM</strong> · Switch to <strong>Advanced</strong> in the top bar for custom WPM & closing tagline controls.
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
              onSelectEngine={(productionEngine) => onUpdateProject({ productionEngine })}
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
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          Next: Topic & AI Pack
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
