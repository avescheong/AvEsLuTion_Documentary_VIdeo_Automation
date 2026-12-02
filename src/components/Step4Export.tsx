import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  Rocket,
} from 'lucide-react';
import { FORMAT_CONFIG, SURFACE_CONFIG } from '../data/curatedTopics';
import type {
  BeatImageAsset,
  BundleFileEntry,
  DocumentaryProject,
  ProductionEngine,
  StepId,
  StudioMode,
  SurfaceId,
} from '../types/studio';
import { buildReadinessChecks, DEFAULT_VIDEO_SETTINGS } from '../utils/documentary';
import { LiveBoardPreview } from './LiveBoardPreview';

interface Step4ExportProps {
  project: DocumentaryProject;
  studioMode: StudioMode;
  manifest: BundleFileEntry[];
  hasAudio: boolean;
  soundEnabled: boolean;
  beatImages: Record<number, BeatImageAsset>;
  onUpdateSurface: (surface: SurfaceId) => void;
  onUpdateEngine: (engine: ProductionEngine) => void;
  onAttachBeatImage: (beatIndex: number, file: File) => void;
  onRemoveBeatImage: (beatIndex: number) => void;
  onDownloadZip: () => void;
  onDownloadAndCopyPrompt: () => void;
  onDownloadJsonOnly: () => void;
  onCopyText: (text: string, message: string) => void;
  onGotoStep: (step: StepId) => void;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

export function Step4Export({
  project,
  studioMode,
  manifest,
  hasAudio,
  soundEnabled,
  beatImages,
  onUpdateSurface,
  onUpdateEngine,
  onAttachBeatImage,
  onRemoveBeatImage,
  onDownloadZip,
  onDownloadAndCopyPrompt,
  onDownloadJsonOnly,
  onCopyText,
  onGotoStep,
}: Step4ExportProps) {
  const textFiles = useMemo(() => manifest.filter((m) => !m.isBinary), [manifest]);
  const [selectedFileName, setSelectedFileName] = useState<string>(() => textFiles[2]?.name || textFiles[0]?.name || '');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const beatImageCount = Object.keys(beatImages).length;
  const vs = project.videoSettings || DEFAULT_VIDEO_SETTINGS;
  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const surface = SURFACE_CONFIG[project.surface] || SURFACE_CONFIG.map_board;
  const checks = useMemo(() => buildReadinessChecks(project, hasAudio), [project, hasAudio]);
  const hasBlockingError = checks.some((c) => c.status === 'error');
  const totalBytes = useMemo(() => manifest.reduce((sum, f) => sum + f.sizeBytes, 0), [manifest]);

  const okCount = checks.filter((c) => c.status === 'ok').length;
  const readinessPct = checks.length > 0 ? Math.round((okCount / checks.length) * 100) : 100;
  const ringRadius = 22;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - readinessPct / 100);

  const inspectedFile = textFiles.find((f) => f.name === selectedFileName) || textFiles[0];
  const promptFile = manifest.find((f) => f.name === 'gemini_webchat_prompt.txt');
  const showTechnicalDetails = studioMode === 'advanced' || inspectorOpen;

  return (
    <div className="min-w-0 space-y-6">
      {/* Primary Export Launchpad */}
      <section className="studio-card min-w-0 rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
        <div className="flex flex-col gap-5 border-b border-slate-200 pb-5 lg:flex-row lg:items-start lg:justify-between dark:border-slate-800">
          <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
            {/* SVG Production Readiness Score Ring */}
            <div className="flex items-center gap-3 sm:block">
              <div
                data-testid="readiness-score-ring"
                className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-50 dark:bg-[#131b2c]"
                title={`${okCount} of ${checks.length} pre-flight checks ready`}
              >
                <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                  <circle
                    cx="28"
                    cy="28"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    className="text-slate-200 dark:text-slate-800"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className={
                      hasBlockingError
                        ? 'text-rose-500 transition-all duration-300'
                        : readinessPct === 100
                          ? 'text-emerald-500 transition-all duration-300'
                          : 'text-blue-500 transition-all duration-300'
                    }
                  />
                </svg>
                <span className="absolute font-mono text-xs font-extrabold text-slate-900 tabular-nums dark:text-slate-100">
                  {readinessPct}%
                </span>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-600 sm:hidden dark:text-slate-400">
                Production Readiness ({okCount}/{checks.length})
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                  Step 4 of 4 · {manifest.length} Files · {formatBytes(totalBytes)}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                    project.productionEngine === 'master_cinema'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-[#131b2c] dark:text-slate-300'
                  }`}
                >
                  {project.productionEngine === 'master_cinema'
                    ? 'Master Cinema · Original Skill Pack'
                    : 'Quick Board'}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                    project.autoBeatsForGemini
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-[#131b2c] dark:text-slate-300'
                  }`}
                >
                  {project.autoBeatsForGemini
                    ? 'Autonomous Gemini Direction'
                    : `Manual Beat Sheet (${project.beats.length} beats)`}
                </span>
                {beatImageCount > 0 && (
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                    +{beatImageCount} Beat Visual{beatImageCount === 1 ? '' : 's'}
                  </span>
                )}
              </div>
              <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {project.title || 'Untitled Documentary'}
              </h1>
              <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                {fmt.label} ({fmt.shortLabel}) · {project.duration.toFixed(1)}s (
                {Math.round(project.duration * vs.fps).toLocaleString()} frames @ {vs.fps}fps) · {surface.name} ·{' '}
                {vs.loudnessLufs} LUFS
              </p>
            </div>
          </div>

          {/* Primary Action Bar */}
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
            <button
              type="button"
              onClick={onDownloadAndCopyPrompt}
              disabled={hasBlockingError}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-blue-700 hover:to-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/75 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
            >
              <Rocket className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Download ZIP &amp; Copy Gemini Prompt</span>
            </button>

            {studioMode === 'advanced' && (
              <button
                type="button"
                onClick={onDownloadZip}
                disabled={hasBlockingError}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/75 disabled:opacity-45 sm:w-auto dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                ZIP Only ({manifest.length})
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onCopyText(
                  typeof promptFile?.data === 'string' ? promptFile.data : '',
                  'Copied Gemini Task / Web Chat prompt.',
                )
              }
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/75 sm:w-auto dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Gemini Prompt
            </button>

            <button
              type="button"
              onClick={() => setPreviewOpen((o) => !o)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/75 sm:w-auto dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
            >
              {previewOpen ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {previewOpen ? 'Hide Animatic' : 'Preview Final Animatic'}
            </button>
          </div>
        </div>

        {/* Simple Launch Guide Strip in Basic Mode */}
        {studioMode === 'simple' && (
          <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-blue-200/80 bg-blue-50/70 p-4 sm:grid-cols-3 dark:border-blue-900/50 dark:bg-blue-950/25">
            <div className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 font-mono text-[11px] font-bold text-white">
                1
              </span>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                Click <strong>Download ZIP &amp; Copy Gemini Prompt</strong> above to save your production bundle.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 font-mono text-[11px] font-bold text-white">
                2
              </span>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                Upload the <code className="font-mono font-semibold">.zip</code> file into{' '}
                <strong>Gemini Task / Agent Mode</strong>.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 font-mono text-[11px] font-bold text-white">
                3
              </span>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                Press <strong>Ctrl+V</strong> to paste the prompt — Gemini renders and delivers your finished MP4.
              </p>
            </div>
          </div>
        )}

        {/* Pre-Flight Readiness Checks */}
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Pre-Flight Readiness Checks
            </h2>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {okCount}/{checks.length} Checks Verified
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {checks.map((chk) => {
              const targetStep: StepId = chk.id === 'title' ? 'step2' : 'step3';
              return (
                <div
                  key={chk.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-[#131b2c]/70"
                >
                  <div className="flex items-start gap-2.5">
                    {chk.status === 'ok' && (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    )}
                    {chk.status === 'warn' && (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    )}
                    {chk.status === 'error' && (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                    )}
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{chk.label}</div>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{chk.detail}</p>
                    </div>
                  </div>
                  {chk.status !== 'ok' && (
                    <button
                      type="button"
                      onClick={() => onGotoStep(targetStep)}
                      className="shrink-0 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Fix →
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Toggle for Technical Manifest & Inspector in Basic mode */}
        {studioMode === 'simple' && (
          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              aria-expanded={inspectorOpen}
              onClick={() => setInspectorOpen((o) => !o)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
            >
              <FileCode2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              {inspectorOpen
                ? 'Hide Technical Manifest & Bundle Code'
                : `Inspect Bundle Contents (${manifest.length} files)`}
              {inspectorOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </section>

      {/* Optional Final Animatic Preview */}
      {previewOpen && (
        <LiveBoardPreview
          project={project}
          mode="animatic"
          hasAudio={hasAudio}
          soundEnabled={soundEnabled}
          beatImages={beatImages}
          onSelectSurface={onUpdateSurface}
          onSelectEngine={studioMode === 'advanced' ? onUpdateEngine : undefined}
          onAttachBeatImage={onAttachBeatImage}
          onRemoveBeatImage={onRemoveBeatImage}
        />
      )}

      {/* Technical Manifest Table + Tabbed Bundle File Inspector */}
      {showTechnicalDetails && (
        <>
          <section className="studio-card min-w-0 rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Complete Bundle Manifest ({manifest.length} Files Packed in ZIP)
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                Total uncompressed: {formatBytes(totalBytes)}
              </span>
            </div>

            <div className="w-full max-w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-xs" data-testid="bundle-manifest-table">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-400">
                    <th className="whitespace-nowrap px-3 py-2">#</th>
                    <th className="px-3 py-2">Filename</th>
                    <th className="px-3 py-2">Purpose</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right">Size</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {manifest.map((entry, idx) => (
                    <tr key={entry.name} className="hover:bg-slate-50/70 dark:hover:bg-[#131b2c]/50">
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-slate-500 tabular-nums dark:text-slate-400">
                        {idx + 1} / {manifest.length}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {entry.name}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">{entry.role}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-slate-600 tabular-nums dark:text-slate-300">
                        {formatBytes(entry.sizeBytes)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold">
                        {entry.status === 'ready' ? (
                          <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Ready
                          </span>
                        ) : (
                          <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            Script only
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {project.productionEngine === 'master_cinema' ? (
                <>
                  <strong>How to render with Master Cinema (Original Skill Pack):</strong> Upload the downloaded{' '}
                  <code className="font-mono">.zip</code> to <strong>Gemini Task / Agent Mode</strong> and paste{' '}
                  <code className="font-mono">gemini_webchat_prompt.txt</code>. It will follow{' '}
                  <code className="font-mono">aveslution-documentary/SKILL.md</code> to customize{' '}
                  <code className="font-mono">board_engine.py</code> &amp;{' '}
                  <code className="font-mono">vintage_engine.py</code>, run stills QC, splice the vintage insert, and mix
                  via <code className="font-mono">sound_bed.py</code> + <code className="font-mono">mix_and_mux.sh</code>. On
                  Windows, right-click the <code className="font-mono">.zip</code> → <em>Properties</em> → check{' '}
                  <strong>Unblock</strong> before extracting.
                </>
              ) : (
                <>
                  <strong>How to render your 1080p MP4:</strong> Upload the downloaded{' '}
                  <code className="font-mono">.zip</code> to <strong>Gemini Task / Agent Mode</strong> and paste the
                  prompt, or unzip locally and run <code className="font-mono">python3 render_all.py</code> (drop
                  optional archival images into <code className="font-mono">assets/beat_01.png</code>). On Windows,
                  right-click the <code className="font-mono">.zip</code> → <em>Properties</em> → check{' '}
                  <strong>Unblock</strong> before extracting.
                </>
              )}
            </p>
          </section>

          <section className="studio-card min-w-0 rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCode2 className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Inspect Bundle Files
                </h2>
              </div>
              {inspectedFile && typeof inspectedFile.data === 'string' && (
                <button
                  type="button"
                  onClick={() => onCopyText(inspectedFile.data as string, `Copied ${inspectedFile.name}.`)}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
                >
                  <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Copy {inspectedFile.name}</span>
                </button>
              )}
            </div>

            <div
              role="tablist"
              aria-label="Bundle file inspector tabs"
              className="mb-3 flex max-w-full flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#131b2c]"
            >
              {textFiles.map((file) => {
                const active = inspectedFile?.name === file.name;
                return (
                  <button
                    key={file.name}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedFileName(file.name)}
                    className={`max-w-full truncate rounded-lg px-2.5 py-1.5 font-mono text-xs font-medium transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {file.name}
                  </button>
                );
              })}
            </div>

            <pre
              data-testid="file-inspector-code"
              className="max-h-[360px] w-full max-w-full overflow-auto rounded-xl bg-[#0a0f1d] p-4 font-mono text-xs leading-relaxed text-slate-200"
            >
              {typeof inspectedFile?.data === 'string' ? inspectedFile.data : ''}
            </pre>
          </section>
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={() => onGotoStep('step3')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#0e1422] dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back: Voice &amp; Beats
        </button>

        <button
          type="button"
          onClick={onDownloadJsonOnly}
          className="text-xs font-semibold text-slate-600 underline-offset-4 hover:text-blue-600 hover:underline dark:text-slate-400 dark:hover:text-blue-400"
        >
          Fallback: Download single brief .json only
        </button>
      </div>
    </div>
  );
}
