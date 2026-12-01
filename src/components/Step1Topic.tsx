import { useMemo, useState } from 'react';
import { ArrowRight, Copy, ExternalLink, Loader2, Search, Sparkles } from 'lucide-react';
import {
  CATEGORY_LABELS,
  DURATION_PRESETS,
  FORMAT_CONFIG,
  SURFACE_CONFIG,
} from '../data/curatedTopics';
import type {
  AspectRatio,
  CategoryId,
  DocumentaryProject,
  GroundingSource,
  SurfaceId,
  TopicOption,
} from '../types/studio';
import {
  buildTopicsBridgePrompt,
  countWords,
  evaluatePacing,
  fmtMMSS,
} from '../utils/documentary';

interface Step1TopicProps {
  project: DocumentaryProject;
  topics: TopicOption[];
  sources: GroundingSource[];
  onlineMode: boolean;
  onUpdateProject: (patch: Partial<DocumentaryProject>, rebuildBeats?: boolean) => void;
  onSelectTopic: (topic: TopicOption, replaceScript: boolean) => void;
  onUpdateTitle: (title: string) => void;
  onUpdatePremise: (premise: string) => void;
  onLiveTopicsLoaded: (topics: TopicOption[], sources: GroundingSource[]) => void;
  onCopyText: (text: string, message: string) => void;
  onNextStep: () => void;
  onJumpToStep3Import: () => void;
}

export function Step1Topic({
  project,
  topics,
  sources,
  onlineMode,
  onUpdateProject,
  onSelectTopic,
  onUpdateTitle,
  onUpdatePremise,
  onLiveTopicsLoaded,
  onCopyText,
  onNextStep,
  onJumpToStep3Import,
}: Step1TopicProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryId>('mixed');
  const [focusKeyword, setFocusKeyword] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [apiStatus, setApiStatus] = useState<string>('');
  const [apiError, setApiError] = useState<string>('');
  const [pendingTopic, setPendingTopic] = useState<TopicOption | null>(null);

  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const surface = SURFACE_CONFIG[project.surface] || SURFACE_CONFIG.map_board;
  const wordCount = countWords(project.voScript);
  const pacing = useMemo(
    () => evaluatePacing(wordCount, project.duration, project.wpm),
    [wordCount, project.duration, project.wpm],
  );

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return topics.filter((t) => {
      const catOk = categoryFilter === 'mixed' || t.category === categoryFilter;
      if (!catOk) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.premise.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q)
      );
    });
  }, [topics, categoryFilter, searchQuery]);

  const handleGenerateLiveTopics = async () => {
    setLoadingTopics(true);
    setApiError('');
    setApiStatus('Searching live stories and generating 10 documentary pitches…');
    try {
      const res = await fetch('/api/topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: categoryFilter, focus: focusKeyword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      if (!Array.isArray(data.topics) || !data.topics.length) {
        throw new Error('No topics returned from server.');
      }
      onLiveTopicsLoaded(data.topics, Array.isArray(data.sources) ? data.sources : []);
      setApiStatus(
        `Loaded ${data.topics.length} live pitches via ${data.model || 'Gemini'}. Click any story below to select it.`,
      );
    } catch (err) {
      setApiStatus('');
      setApiError(
        err instanceof Error
          ? `${err.message} — use "Copy Gemini Web Chat Prompt" instead.`
          : 'Could not reach live topic service.',
      );
    } finally {
      setLoadingTopics(false);
    }
  };

  const handleCopyTopicsBridge = () => {
    const prompt = buildTopicsBridgePrompt(project, categoryFilter, focusKeyword);
    onCopyText(
      prompt,
      `Copied Gemini Web Chat prompt (${project.aspect} · ${project.duration}s · ~${pacing.targetWords}w · ${surface.name}).`,
    );
    setApiError('');
    setApiStatus(
      `Prompt copied with your settings (${project.aspect}, ${project.duration}s, ~${pacing.targetWords} words @ ${project.wpm} WPM, ${surface.name}). Paste in Gemini Chat, then jump straight to Step 2 to import the VO JSON.`,
    );
  };

  const handleTopicCardClick = (topic: TopicOption) => {
    if (topic.title === project.title) return;
    if (project.scriptManuallyEdited && project.voScript.trim()) {
      setPendingTopic(topic);
      return;
    }
    onSelectTopic(topic, true);
  };

  return (
    <div className="space-y-6">
      {/* 1. Format, Runtime & Evidence Board FIRST so all settings are captured before copying prompt */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              01. Format, Runtime & Evidence Board
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Configure resolution, custom duration, speaking pace, and visual backdrop first so your prompt and Step 2 import capture them automatically.
            </p>
          </div>
          <div className="font-mono text-xs font-semibold text-blue-600 tabular-nums dark:text-blue-400">
            Target: {pacing.targetWords} words · {project.wpm} WPM
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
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
                    className={`rounded-lg border px-3 py-2.5 text-left ${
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
          <div>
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
                  value={Math.round(project.duration)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isFinite(val) && val >= 15 && val <= 1800) {
                      onUpdateProject({ duration: val }, true);
                    }
                  }}
                  className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">sec</span>
              </div>
            </div>
          </div>
        </div>

        {/* Narrator WPM + Closing Tagline */}
        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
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

        {/* Visual Evidence-Board Surface Picker */}
        <div className="mt-6">
          <span className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Evidence-Board Surface Palette
          </span>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {(Object.keys(SURFACE_CONFIG) as SurfaceId[]).map((surfKey) => {
              const s = SURFACE_CONFIG[surfKey];
              const active = project.surface === surfKey;
              return (
                <button
                  key={surfKey}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateProject({ surface: surfKey })}
                  className={`flex flex-col items-start rounded-lg border p-3 text-left ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-800 dark:bg-[#131b2c]/70 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="mb-2 flex items-center gap-1.5">
                    <span
                      className="h-4 w-7 rounded border border-black/15"
                      style={{ backgroundColor: s.hex }}
                      aria-hidden="true"
                    />
                    <span
                      className="h-4 w-4 rounded border border-black/15"
                      style={{ backgroundColor: s.cardHex }}
                      aria-hidden="true"
                    />
                    <span
                      className="h-4 w-2 rounded"
                      style={{ backgroundColor: s.accentHex }}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{s.name}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {s.description}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Online Mode: Copy Gemini Web Chat Prompt (Primary Colored) + Generate 10 Live Topics (Neutral Secondary) */}
      {onlineMode && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Gemini Web Chat Prompt & Live Topic Discovery
              </h2>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                Copy your pre-configured prompt into Gemini Web Chat to pick a story and generate your clean VO JSON, then jump straight to Step 2 to import it.
              </p>
            </div>
            <div
              data-testid="prompt-captured-summary"
              className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400"
            >
              Captures: {project.aspect} ({fmt.shortLabel}) · {project.duration}s · ~{pacing.targetWords}w · {surface.name}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="selCategory"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Category Track (also filters topic cards below)
              </label>
              <select
                id="selCategory"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as CategoryId)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
              >
                <option value="mixed">All Tracks (News · Historical · UFO)</option>
                <option value="recent_news">Recent News Investigations</option>
                <option value="historical">Historical Documentaries</option>
                <option value="ufo">UFO / UAP Archives</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="inpFocus"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Optional Focus / Angle
              </label>
              <input
                id="inpFocus"
                type="text"
                value={focusKeyword}
                onChange={(e) => setFocusKeyword(e.target.value)}
                placeholder="e.g. AI chips, maritime cables, cold-case finance"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5" data-testid="online-topic-actions">
            {/* Primary Main Button (Front & Colored) */}
            <button
              type="button"
              onClick={handleCopyTopicsBridge}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Gemini Web Chat Prompt
            </button>

            {/* Secondary Uncolored Button (Swapped to Second Position) */}
            <button
              type="button"
              onClick={handleGenerateLiveTopics}
              disabled={loadingTopics}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200 dark:hover:border-slate-600"
            >
              {loadingTopics ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {loadingTopics ? 'Generating Live Pitches…' : 'Generate 10 Live Topics'}
            </button>

            {/* Direct Step 2 Import Jump */}
            <button
              type="button"
              onClick={onJumpToStep3Import}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
            >
              Jump to Step 2: Import VO JSON →
            </button>
          </div>

          {apiStatus && (
            <p
              role="status"
              className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-300"
            >
              {apiStatus}
            </p>
          )}

          {apiError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
            >
              {apiError}
            </p>
          )}

          {sources.length > 0 && (
            <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                Verified Search Grounding Sources
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <span className="max-w-[240px] truncate">{src.title}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. Active Episode & Curated Pitches */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {onlineMode ? 'Active Episode & Curated Pitches' : 'Local Topic Selection (Offline Mode)'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Showing {filteredTopics.length} of {topics.length} stories · Selecting a story loads its matching premise, board surface, and starter script.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Filter story cards"
              placeholder="Filter stories…"
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
            />
          </div>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="inpTitle"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Episode Title
            </label>
            <input
              id="inpTitle"
              type="text"
              value={project.title}
              onChange={(e) => onUpdateTitle(e.target.value)}
              placeholder="Enter any documentary title…"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="inpPremise"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Investigative Premise (1 sentence)
            </label>
            <input
              id="inpPremise"
              type="text"
              value={project.premise}
              onChange={(e) => onUpdatePremise(e.target.value)}
              placeholder="Core mystery or angle driving the episode…"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
            />
          </div>
        </div>

        {pendingTopic && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200"
          >
            <div>
              <strong>Switch to “{pendingTopic.title}”?</strong> You have custom edits in your narration script. Choose whether to replace the script with the new topic’s starter draft or keep your current script.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onSelectTopic(pendingTopic, true);
                  setPendingTopic(null);
                }}
                className="rounded-md bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
              >
                Load New Topic & Script
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectTopic(pendingTopic, false);
                  setPendingTopic(null);
                }}
                className="rounded-md border border-amber-400 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-600 dark:bg-transparent dark:text-amber-200"
              >
                Keep My Script
              </button>
              <button
                type="button"
                onClick={() => setPendingTopic(null)}
                className="px-2 py-1.5 font-medium underline"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {filteredTopics.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No stories match that filter.{' '}
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('mixed');
                setSearchQuery('');
              }}
              className="font-semibold text-blue-600 underline dark:text-blue-400"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2" data-testid="topic-grid">
            {filteredTopics.map((topic, idx) => {
              const selected = project.title === topic.title;
              return (
                <button
                  key={topic.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleTopicCardClick(topic)}
                  className={`flex flex-col items-start rounded-lg border p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    selected
                      ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-white dark:border-slate-800 dark:bg-[#131b2c]/70 dark:hover:border-blue-500/70 dark:hover:bg-[#162036]'
                  }`}
                >
                  <div className="mb-1 flex w-full items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-blue-600 tabular-nums dark:text-blue-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate font-medium">
                      {CATEGORY_LABELS[topic.category]} · {topic.subtitle}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {topic.title}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {topic.premise}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Changes auto-save locally to your active draft.
        </span>
        <div className="flex flex-wrap items-center gap-2.5">
          {onlineMode && (
            <button
              type="button"
              onClick={onJumpToStep3Import}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#0e1422] dark:text-slate-200"
            >
              Import VO JSON in Step 2
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onNextStep}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Next: Voice & Beats
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
