import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileUp,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { CATEGORY_LABELS, FORMAT_CONFIG, SURFACE_CONFIG } from '../data/curatedTopics';
import type {
  CategoryId,
  DocumentaryProject,
  GroundingSource,
  StudioMode,
  TopicCategory,
  TopicOption,
} from '../types/studio';
import {
  buildTopicsBridgePrompt,
  countWords,
  evaluatePacing,
  parseTopicPackPayload,
} from '../utils/documentary';

interface Step2TopicProps {
  project: DocumentaryProject;
  studioMode: StudioMode;
  topics: TopicOption[];
  topicsSource: 'curated' | 'imported' | 'live';
  sources: GroundingSource[];
  onUpdateProject: (patch: Partial<DocumentaryProject>, rebuildBeats?: boolean) => void;
  onSelectTopic: (topic: TopicOption, replaceScript: boolean) => void;
  onImportTopicsPack: (topics: TopicOption[], source: 'imported' | 'live', sources?: GroundingSource[]) => void;
  onResetTopicsLibrary: () => void;
  onCopyText: (text: string, message: string) => void;
  onGotoFormat: () => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

const CATEGORY_BADGE_CLASS: Record<TopicCategory, string> = {
  recent_news: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  malaysian_historical: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  biological_animal: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  historical: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  ufo: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300',
};

const SAMPLE_6_TOPICS_JSON = JSON.stringify(
  {
    topics: [
      {
        id: 'subsea-cables-2026',
        title: 'The Baltic Anchor Trail: How Two Subsea Cables Went Dark',
        subtitle: 'BENEATH THE WAVES',
        category: 'recent_news',
        surface: 'map_board',
        premise: 'Maritime transponder logs trace a sudden speed drop right over a critical fiber corridor.',
        voScript:
          'Ninety-five percent of global internet traffic travels along fiber-optic cables resting quietly on the ocean floor. When two strategic Baltic links failed within twenty-four hours, maritime analysts pulled automated vessel tracks from the corridor. One bulk carrier had slowed abruptly directly above the cable trench while dragging heavy anchor steel across the seabed. Repair ships battled winter swells to splice hair-thin glass strands hundreds of meters below the surface. Follow the public transponder data, and a routine shipping lane turns into an infrastructure flashpoint.',
      },
      {
        id: 'gpu-shell-route',
        title: 'The Ghost Warehouses Moving Restricted AI Chips',
        subtitle: 'SILICON DETOUR',
        category: 'recent_news',
        surface: 'paper_press',
        premise: 'Customs manifests reveal how high-density compute racks crossed borders via shell firms.',
        voScript:
          'When export restrictions tighten around advanced processors, global demand rarely disappears; it splinters into smaller shipments. Trade registries show newly incorporated logistics firms with zero warehouse footprint clearing high-density server components through secondary transit ports. Investigators cross-referenced serial batches with cloud cluster telemetry and found identical boards running thousands of miles from their listed buyers. Every invoice looked ordinary on paper until customs timestamps collided. Trace the freight manifests, and a single pallet tells the story of modern compute geopolitics.',
      },
      {
        id: 'grid-battery-boom',
        title: 'Inside the 48-Hour Grid Blackout Near-Miss',
        subtitle: 'FREQUENCY DROP',
        category: 'recent_news',
        surface: 'digital_coda',
        premise: 'Utility telemetry reveals how giant grid-scale batteries stabilized a sudden frequency collapse.',
        voScript:
          'Modern power grids operate on a razor-thin frequency margin where a fraction of a hertz separates normal service from cascading blackouts. During a late-afternoon heatwave, two major transmission lines tripped offline within four seconds of each other. Before gas turbines could even spin up, automated battery banks injected hundreds of megawatts in under two hundred milliseconds. Dispatch logs show the grid steadying before most households noticed a single flicker. Beneath ordinary wall outlets lies a split-second software battle keeping entire cities lit.',
      },
      {
        id: 'deep-sea-mining-claim',
        title: 'The Abyssal Rush: Mapping Seabed Mineral Concessions',
        subtitle: 'FOUR KILOMETERS DOWN',
        category: 'biological_animal',
        surface: 'map_board',
        premise: 'Satellite vessel tracking exposes competing survey ships over Pacific polymetallic nodule fields.',
        voScript:
          'Four thousand meters beneath the central Pacific, potato-sized mineral nodules sit undisturbed on the abyssal plain, rich with cobalt, nickel, and manganese. Over the past year, research vessels equipped with deep-tow sonar have mapped vast stretches of international seabed. Environmental telemetry warns that sediment plumes stirred at those depths could drift for decades in near-freezing currents. Meanwhile, battery manufacturers argue terrestrial mines cannot meet surging mineral demand alone. Out beyond national borders, the next resource frontier is already being surveyed.',
      },
      {
        id: 'orbital-debris-corridor',
        title: 'The Kessler Warning: Crowded Low-Earth Orbit Lanes',
        subtitle: 'ORBITAL TRAFFIC',
        category: 'recent_news',
        surface: 'digital_coda',
        premise: 'Conjunction alerts show record collision-avoidance maneuvers across commercial satellite shells.',
        voScript:
          'Every ninety minutes, thousands of commercial satellites cross the same narrow altitude bands at seventeen thousand miles per hour. Radar tracking catalogs show automated collision-avoidance burns doubling in less than two years as mega-constellations expand. At orbital velocity, even a millimeter fleck of paint carries the kinetic punch of a rifle round. Operators now rely on automated conjunction warnings sent hours before potential passes. Look up at a clear night sky, and the quiet vacuum above Earth is becoming the busiest highway ever engineered.',
      },
      {
        id: 'central-bank-vault-shift',
        title: 'Why Central Banks Are Flying Physical Gold Home',
        subtitle: 'VAULT CUSTODY',
        category: 'recent_news',
        surface: 'scrapbook_dossier',
        premise: 'Audit disclosures reveal a multi-year repatriation wave of sovereign bullion bars.',
        voScript:
          'For half a century, storing national gold reserves inside foreign financial vaults was treated as routine convenience. Then sovereign asset freezes demonstrated how quickly overseas custody can turn into geopolitical leverage. Central bank disclosures show hundreds of metric tons of physical bullion steadily audited, crated, and flown back to domestic vaults. Public balance sheets looked unchanged on the surface, yet physical custody maps shifted dramatically. In an age of instant digital settlement, sovereign treasuries quietly rediscovered the weight of physical possession.',
      },
    ],
  },
  null,
  2,
);

export function Step2Topic({
  project,
  studioMode,
  topics,
  topicsSource,
  sources,
  onUpdateProject,
  onSelectTopic,
  onImportTopicsPack,
  onResetTopicsLibrary,
  onCopyText,
  onGotoFormat,
  onPrevStep,
  onNextStep,
}: Step2TopicProps) {
  const packFileInputRef = useRef<HTMLInputElement | null>(null);
  const packTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<CategoryId>('mixed');
  const [focusKeyword, setFocusKeyword] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [promptPreviewOpen, setPromptPreviewOpen] = useState(false);

  const [packText, setPackText] = useState('');
  const [packError, setPackError] = useState('');
  const [packStatus, setPackStatus] = useState('');

  const [loadingTopics, setLoadingTopics] = useState(false);
  const [apiError, setApiError] = useState('');
  const [pendingTopic, setPendingTopic] = useState<TopicOption | null>(null);

  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const surf = SURFACE_CONFIG[project.surface] || SURFACE_CONFIG.map_board;
  const wordCount = countWords(project.voScript);
  const pacing = useMemo(
    () => evaluatePacing(wordCount, project.duration, project.wpm),
    [wordCount, project.duration, project.wpm],
  );
  const generatedPrompt = useMemo(
    () => buildTopicsBridgePrompt(project, categoryFilter, focusKeyword),
    [project, categoryFilter, focusKeyword],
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

  const handleCopyPrompt = () => {
    onCopyText(
      generatedPrompt,
      `Copied 6-Topic Autonomous Prompt (${project.aspect} · ${project.duration}s · ~${pacing.targetWords}w).`,
    );
    setPackStatus(
      `Prompt copied! Paste into Gemini Chat, copy the JSON response, and click "Paste from Clipboard & Import" below.`,
    );
  };

  const handleImportRawPack = (raw: string) => {
    setPackError('');
    try {
      const result = parseTopicPackPayload(raw, project.surface);
      onImportTopicsPack(result.topics, 'imported');
      setCategoryFilter('mixed');
      setSearchQuery('');
      setPackStatus(
        `Imported ${result.importedCount} topic${result.importedCount === 1 ? '' : 's'} into Local Topic Selection below. Click any story card to load its clean script into Page 3!`,
      );
    } catch (err) {
      setPackStatus('');
      setPackError(err instanceof Error ? err.message : 'Could not parse JSON topic pack.');
    }
  };

  const handlePasteAndImport = async () => {
    setPackError('');
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      packTextareaRef.current?.focus();
      setPackError('Clipboard read is unavailable here — paste your JSON into the box below and click Import.');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        packTextareaRef.current?.focus();
        setPackError('Your clipboard is empty. Copy the JSON response from Gemini first.');
        return;
      }
      setPackText(text);
      handleImportRawPack(text);
    } catch {
      packTextareaRef.current?.focus();
      setPackError('Browser blocked clipboard read — press Ctrl+V into the box below and click Import.');
    }
  };

  const handleFetchLiveTopics = async () => {
    setLoadingTopics(true);
    setApiError('');
    setPackStatus('Searching live stories and generating 6 topics with clean VO scripts…');
    try {
      const res = await fetch('/api/topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: categoryFilter,
          focus: focusKeyword,
          durationSeconds: project.duration,
          wpm: project.wpm,
          surface: project.surface,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      if (!Array.isArray(data.topics) || !data.topics.length) {
        throw new Error('No topics returned from server.');
      }
      onImportTopicsPack(data.topics, 'live', Array.isArray(data.sources) ? data.sources : []);
      setPackStatus(`Loaded ${data.topics.length} live topics with clean VO scripts via ${data.model || 'Gemini'}.`);
    } catch (err) {
      setPackStatus('');
      setApiError(
        err instanceof Error
          ? `${err.message} — use "Copy Autonomous 6-Topic Prompt" instead.`
          : 'Could not reach live topic service.',
      );
    } finally {
      setLoadingTopics(false);
    }
  };

  const handleTopicCardClick = (topic: TopicOption) => {
    if (project.scriptManuallyEdited && project.voScript.trim() && topic.title !== project.title) {
      setPendingTopic(topic);
      return;
    }
    onSelectTopic(topic, true);
  };

  const sourceBadgeLabel =
    topicsSource === 'imported'
      ? `Imported AI Pack (${topics.length})`
      : topicsSource === 'live'
        ? `Live API Topics (${topics.length})`
        : `Curated Library (${topics.length})`;

  return (
    <div className="space-y-6">
      {/* Compact Page 1 Format Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-xs dark:border-slate-800 dark:bg-[#0e1422]">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-500 dark:text-slate-400">Page 1 Format:</span>
          <span
            className={`rounded px-2 py-0.5 font-mono text-[11px] font-bold ${
              project.productionEngine === 'master_cinema'
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                : 'bg-slate-100 text-slate-700 dark:bg-[#131b2c] dark:text-slate-300'
            }`}
          >
            {project.productionEngine === 'master_cinema' ? 'Master Cinema' : 'Quick Board'}
          </span>
          <span className="rounded bg-blue-50 px-2 py-0.5 font-mono font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
            {fmt.label} ({project.aspect})
          </span>
          <span className="font-mono text-slate-700 tabular-nums dark:text-slate-300">
            {project.duration}s · ~{pacing.targetWords}w @ {project.wpm} WPM
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-slate-700 dark:text-slate-300">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border border-black/20"
              style={{ backgroundColor: surf.hex }}
              aria-hidden="true"
            />
            {surf.name}
          </span>
        </div>
        <button
          type="button"
          onClick={onGotoFormat}
          className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          ← Change Format
        </button>
      </div>

      {/* Section 1: 3-Step Autonomous 6-Topic AI Pack & Importer */}
      <section className="studio-card rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              02. Autonomous 6-Topic AI Pack &amp; Topic Selection
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              {studioMode === 'simple'
                ? 'Pick a built-in story below right away, OR follow the 3-step AI Pack flow to pull 6 fresh topics with scripts.'
                : 'Generate 6 recent topics with calibrated clean voiceover scripts via Gemini Chat or API, then import and select below.'}
            </p>
          </div>
        </div>

        {/* Visual 3-Step AI Pack Strip */}
        <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131b2c]">
            <span className="font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400">STEP A · COPY</span>
            <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">Copy Autonomous 6-Topic Prompt</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131b2c]">
            <span className="font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-400">STEP B · GEMINI</span>
            <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">Paste in Gemini &amp; Copy JSON</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131b2c]">
            <span className="font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400">STEP C · IMPORT</span>
            <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">1-Click Paste Back Below</div>
          </div>
        </div>

        <div className={`grid grid-cols-1 gap-4 ${studioMode === 'advanced' ? 'md:grid-cols-2' : ''}`}>
          <div>
            <label
              htmlFor="selCategory"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Topic Category Track (Filters Cards &amp; AI Prompt)
            </label>
            <select
              id="selCategory"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as CategoryId)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
            >
              <option value="mixed">All Tracks (News · Malaysian History · Bio · World · UFO)</option>
              <option value="recent_news">Recent News Investigations</option>
              <option value="malaysian_historical">Malaysian Historical Documentaries</option>
              <option value="biological_animal">Biological &amp; Animal Documentaries</option>
              <option value="historical">World Historical Documentaries</option>
              <option value="ufo">UFO / UAP Archives</option>
            </select>
          </div>

          {studioMode === 'advanced' && (
            <div>
              <label
                htmlFor="inpFocus"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Optional Focus / Niche Angle
              </label>
              <input
                id="inpFocus"
                type="text"
                value={focusKeyword}
                onChange={(e) => setFocusKeyword(e.target.value)}
                placeholder="e.g. AI chips, subsea cables, maritime mystery"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
              />
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:from-blue-700 hover:to-indigo-700"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Autonomous 6-Topic Prompt
          </button>

          <a
            href="https://gemini.google.com/app"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
          >
            Open Gemini Chat
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          {studioMode === 'advanced' && (
            <>
              <button
                type="button"
                onClick={handleFetchLiveTopics}
                disabled={loadingTopics}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400 disabled:opacity-50 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                {loadingTopics ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {loadingTopics ? 'Generating 6 Topics…' : 'Fetch 6 Live Topics (API)'}
              </button>

              <button
                type="button"
                onClick={() => setPromptPreviewOpen((o) => !o)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
              >
                {promptPreviewOpen ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {promptPreviewOpen ? 'Hide Prompt' : 'Preview Prompt'}
              </button>
            </>
          )}
        </div>

        {promptPreviewOpen && studioMode === 'advanced' && (
          <pre
            data-testid="prompt-preview-box"
            className="mt-3 max-h-56 overflow-auto rounded-lg bg-[#0a0f1d] p-3.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-slate-200"
          >
            {generatedPrompt}
          </pre>
        )}

        {/* JSON Pack Importer */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-[#131b2c]/70">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Import 6-Topic JSON Pack from AI Chat
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Paste the JSON returned by Gemini to populate 6 selectable topic cards below with clean scripts.
              </p>
            </div>
            <button
              type="button"
              onClick={handlePasteAndImport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
            >
              <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
              Paste from Clipboard &amp; Import
            </button>
          </div>

          <label htmlFor="inpTopicPackJson" className="sr-only">
            Paste 6-topic JSON pack
          </label>
          <textarea
            ref={packTextareaRef}
            id="inpTopicPackJson"
            rows={studioMode === 'simple' ? 2 : 4}
            value={packText}
            onChange={(e) => setPackText(e.target.value)}
            placeholder='Paste {"topics": [...]} JSON from Gemini or AI Chat here…'
            className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
          />

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <input
              ref={packFileInputRef}
              type="file"
              accept=".json,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  const str = String(reader.result || '');
                  setPackText(str);
                  handleImportRawPack(str);
                };
                reader.readAsText(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => handleImportRawPack(packText)}
              className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700"
            >
              Import 6-Topic JSON
            </button>
            {studioMode === 'advanced' && (
              <>
                <button
                  type="button"
                  onClick={() => packFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#0e1422] dark:text-slate-200"
                >
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload .json
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPackText(SAMPLE_6_TOPICS_JSON);
                    handleImportRawPack(SAMPLE_6_TOPICS_JSON);
                  }}
                  className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Load Sample 6-Topic Pack
                </button>
              </>
            )}
          </div>

          {packStatus && (
            <p
              role="status"
              data-testid="pack-import-status"
              className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
            >
              {packStatus}
            </p>
          )}
          {packError && (
            <p
              role="alert"
              className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
            >
              {packError}
            </p>
          )}
          {apiError && (
            <p
              role="alert"
              className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
            >
              {apiError}
            </p>
          )}

          {sources.length > 0 && (
            <div className="mt-3 border-t border-slate-200 pt-2.5 dark:border-slate-800">
              <div className="mb-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Verified Search Grounding Sources
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="max-w-[240px] truncate text-xs text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {src.title} ↗
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Editorial Topic Selection Cards */}
      <section className="studio-card rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Local Topic Selection
              </h2>
              <span
                data-testid="topics-source-badge"
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                  topicsSource === 'curated'
                    ? 'bg-slate-100 text-slate-700 dark:bg-[#131b2c] dark:text-slate-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                }`}
              >
                {sourceBadgeLabel}
              </span>
              {topicsSource !== 'curated' && (
                <button
                  type="button"
                  onClick={onResetTopicsLibrary}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600 dark:text-slate-400"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset to Built-in Library
                </button>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Showing {filteredTopics.length} of {topics.length} stories · Click any story card to load its title &amp; clean voiceover script into Page 3.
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
              placeholder="Filter topics…"
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
            />
          </div>
        </div>

        {/* Manual Episode Title & Premise only in Advanced mode */}
        {studioMode === 'advanced' && (
          <div className="mb-5 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-2 dark:border-slate-800 dark:bg-[#131b2c]/70">
            <div>
              <label
                htmlFor="inpTitle"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Custom Episode Title
              </label>
              <input
                id="inpTitle"
                type="text"
                value={project.title}
                onChange={(e) => onUpdateProject({ title: e.target.value })}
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
                onChange={(e) => onUpdateProject({ premise: e.target.value })}
                placeholder="Core mystery or angle driving the episode…"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
              />
            </div>
          </div>
        )}

        {pendingTopic && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200"
          >
            <div>
              <strong>Switch to “{pendingTopic.title}”?</strong> You have custom edits in your narration script. Choose whether to replace the script with this topic’s clean voiceover or keep yours.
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
                Load New Topic &amp; Script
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
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2" data-testid="topic-grid">
            {filteredTopics.map((topic, idx) => {
              const selected = project.title === topic.title;
              const scriptWords = countWords(topic.starterScript || '');
              const estSeconds = scriptWords > 0 ? Math.round((scriptWords / Math.max(90, project.wpm)) * 60) : 0;
              return (
                <div
                  key={topic.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${
                    selected
                      ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 shadow-sm dark:border-blue-500 dark:bg-blue-950/30 dark:ring-blue-500'
                      : 'border-slate-200 bg-slate-50/60 hover:-translate-y-0.5 hover:border-blue-400 hover:bg-white hover:shadow-sm dark:border-slate-800 dark:bg-[#131b2c]/70 dark:hover:border-blue-500/70 dark:hover:bg-[#162036]'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleTopicCardClick(topic)}
                    className="w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <div className="mb-2 flex w-full items-center justify-between gap-2 text-xs">
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          CATEGORY_BADGE_CLASS[topic.category]
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')} · {CATEGORY_LABELS[topic.category]}
                      </span>
                      <span className="truncate font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {topic.subtitle}
                      </span>
                    </div>
                    <div className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      {topic.title}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {topic.premise}
                    </p>
                  </button>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-700/60">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {scriptWords > 0 ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          <span>
                            ~{scriptWords}w (~{estSeconds}s) clean script
                          </span>
                        </>
                      ) : (
                        'Premise only'
                      )}
                    </span>

                    {selected ? (
                      <button
                        type="button"
                        onClick={onNextStep}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
                      >
                        Continue to Voice &amp; Stage
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="font-mono text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                        Select Story →
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#0e1422] dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back: Format Setup
        </button>

        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:from-blue-700 hover:to-indigo-700"
        >
          Next: Voice &amp; Stage
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
