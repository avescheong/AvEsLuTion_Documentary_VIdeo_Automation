import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileUp,
  Gauge,
  Loader2,
  Mic,
  Pencil,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { FORMAT_CONFIG, SURFACE_CONFIG, TTS_STYLES, TTS_VOICES, VOICE_REPO_URL } from '../data/curatedTopics';
import type { BeatImageAsset, BeatItem, DocumentaryProject, StudioMode, TtsVoiceName } from '../types/studio';
import {
  cleanVoScript,
  countWords,
  evaluatePacing,
  lintVoScript,
  unpackVoPayload,
} from '../utils/documentary';
import { analyzeAudioPauses } from '../utils/audioAlign';
import { playBeatSfxSequence } from '../utils/sfx';
import { BeatSheetStudio } from './BeatSheetStudio';
import { LiveBoardPreview } from './LiveBoardPreview';

interface Step3VoiceBeatsProps {
  project: DocumentaryProject;
  studioMode: StudioMode;
  soundEnabled: boolean;
  audioUrl: string | null;
  hasAudio: boolean;
  beatImages: Record<number, BeatImageAsset>;
  onUpdateProject: (patch: Partial<DocumentaryProject>, rebuildBeats?: boolean) => void;
  onAudioLoaded: (
    bytes: Uint8Array,
    filename: string,
    url: string,
    durationSec?: number,
    pauseEnds?: number[],
  ) => void;
  onAttachBeatImage: (beatIndex: number, file: File) => void;
  onRemoveBeatImage: (beatIndex: number) => void;
  onUpdateBeats: (beats: BeatItem[]) => void;
  onResetBeats: () => void;
  onUnpackVo: (patch: Partial<DocumentaryProject>, message: string) => void;
  onCopyText: (text: string, message: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

export function Step3VoiceBeats({
  project,
  studioMode,
  soundEnabled,
  audioUrl,
  hasAudio,
  beatImages,
  onUpdateProject,
  onAudioLoaded,
  onAttachBeatImage,
  onRemoveBeatImage,
  onUpdateBeats,
  onResetBeats,
  onUnpackVo,
  onCopyText,
  onPrevStep,
  onNextStep,
}: Step3VoiceBeatsProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const packInputRef = useRef<HTMLInputElement | null>(null);
  const lastPlayedBeatIdRef = useRef<string>('');

  const [currentTime, setCurrentTime] = useState(0);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Built-in Gemini TTS controls (Advanced mode)
  const [voiceName, setVoiceName] = useState<TtsVoiceName>('Charon');
  const [styleId, setStyleId] = useState(TTS_STYLES[0].id);
  const [synthesizing, setSynthesizing] = useState(false);
  const [ttsError, setTtsError] = useState('');
  const [ttsStatus, setTtsStatus] = useState('');

  // Optional single-VO import in Advanced mode
  const [importDrawerOpen, setImportDrawerOpen] = useState(false);
  const [packText, setPackText] = useState('');
  const [packError, setPackError] = useState('');

  // Simple mode read-only vs edit toggle
  const [simpleEditScript, setSimpleEditScript] = useState(false);
  const [generatingScript, setGeneratingScript] = useState(false);

  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const surf = SURFACE_CONFIG[project.surface] || SURFACE_CONFIG.map_board;
  const wordCount = countWords(project.voScript);
  const pacing = useMemo(
    () => evaluatePacing(wordCount, project.duration, project.wpm),
    [wordCount, project.duration, project.wpm],
  );
  const lintIssues = useMemo(() => lintVoScript(project.voScript), [project.voScript]);

  const pacingPct = pacing.targetWords > 0 ? Math.min(130, Math.round((wordCount / pacing.targetWords) * 100)) : 0;
  const pacingBadgeStyle =
    pacing.status === 'optimal'
      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
      : pacing.status === 'short'
        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
        : pacing.status === 'long'
          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  const pacingBarColor =
    pacing.status === 'optimal'
      ? 'bg-emerald-500'
      : pacing.status === 'short'
        ? 'bg-amber-500'
        : pacing.status === 'long'
          ? 'bg-rose-500'
          : 'bg-slate-400';

  const handleGenerateScript = async () => {
    if (!project.title.trim()) {
      setTtsError('Select or enter a documentary title in Step 2 before generating a script.');
      return;
    }
    setGeneratingScript(true);
    setTtsError('');
    setTtsStatus(`Drafting ~${pacing.targetWords}-word clean narration via Gemini…`);
    try {
      const res = await fetch('/api/script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: project.title,
          premise: project.premise,
          durationSeconds: project.duration,
          wpm: project.wpm,
          aspect: project.aspect,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      const cleaned = cleanVoScript(data.voScript || '');
      onUpdateProject(
        {
          subtitle: data.subtitle || project.subtitle,
          premise: data.premise || project.premise,
          voScript: cleaned,
          scriptManuallyEdited: true,
        },
        true,
      );
      setTtsStatus(`Generated ${countWords(cleaned)} clean narration words via ${data.model || 'Gemini'}.`);
    } catch (err) {
      setTtsStatus('');
      setTtsError(err instanceof Error ? err.message : 'Script generation failed.');
    } finally {
      setGeneratingScript(false);
    }
  };

  const handleAudioFile = (file: File) => {
    setTtsError('');
    const objectUrl = URL.createObjectURL(file);
    file
      .arrayBuffer()
      .then(async (buf) => {
        const bytes = new Uint8Array(buf);
        const analysis = await analyzeAudioPauses(bytes);
        if (analysis && analysis.duration > 1) {
          onAudioLoaded(bytes, file.name, objectUrl, analysis.duration, analysis.pauseEnds);
          setTtsStatus(
            `Synced ${file.name} (${analysis.duration}s${analysis.pauseEnds.length ? ` · ${analysis.pauseEnds.length} speech pauses snapped` : ''}) and packed for Step 4 ZIP.`,
          );
          return;
        }
        const probe = new Audio(objectUrl);
        probe.onloadedmetadata = () => {
          const exactDur =
            Number.isFinite(probe.duration) && probe.duration > 1 ? Number(probe.duration.toFixed(2)) : undefined;
          onAudioLoaded(bytes, file.name, objectUrl, exactDur);
          setTtsStatus(`Synced ${file.name}${exactDur ? ` (${exactDur}s)` : ''} and packed for Step 4 ZIP.`);
        };
        probe.onerror = () => {
          onAudioLoaded(bytes, file.name, objectUrl);
          setTtsStatus(`Attached ${file.name} to bundle.`);
        };
      })
      .catch(() => {
        setTtsError('Could not read audio file.');
      });
  };

  const handleSynthesizeTts = async () => {
    const narration = cleanVoScript(project.voScript);
    if (!narration) {
      setTtsError('Select a topic with a script in Step 2 or enter narration above first.');
      return;
    }
    setSynthesizing(true);
    setTtsError('');
    setTtsStatus(`Synthesizing ${voiceName} documentary voiceover via Gemini TTS…`);
    try {
      const styleObj = TTS_STYLES.find((s) => s.id === styleId) || TTS_STYLES[0];
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: narration,
          voiceName,
          style: styleObj.prompt,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `TTS request failed (${res.status})`);
      }
      const binStr = atob(data.audioBase64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const filename = data.filename || 'vo.wav';
      const analysis = await analyzeAudioPauses(bytes);
      if (analysis && analysis.duration > 1) {
        onAudioLoaded(bytes, filename, url, analysis.duration, analysis.pauseEnds);
        setTtsStatus(
          `Synthesized ${filename} (${voiceName} · ${analysis.duration}s${analysis.pauseEnds.length ? ` · ${analysis.pauseEnds.length} pauses aligned` : ''}) and synced all ${project.beats.length} beats.`,
        );
      } else {
        const probe = new Audio(url);
        probe.onloadedmetadata = () => {
          const exactDur =
            Number.isFinite(probe.duration) && probe.duration > 1 ? Number(probe.duration.toFixed(2)) : undefined;
          onAudioLoaded(bytes, filename, url, exactDur);
          setTtsStatus(
            `Synthesized ${filename} (${voiceName}${exactDur ? ` · ${exactDur}s` : ''}) and synced all ${project.beats.length} beats.`,
          );
        };
        probe.onerror = () => {
          onAudioLoaded(bytes, filename, url);
          setTtsStatus(`Synthesized ${filename} (${voiceName}) and packed into bundle.`);
        };
      }
    } catch (err) {
      setTtsStatus('');
      setTtsError(
        err instanceof Error
          ? `${err.message} — you can still drop an MP3/WAV below or use AvEsLution_Voice.`
          : 'Voice synthesis failed.',
      );
    } finally {
      setSynthesizing(false);
    }
  };

  const handleUnpackText = (raw: string) => {
    setPackError('');
    try {
      const result = unpackVoPayload(raw);
      onUnpackVo(
        result.patch,
        result.mode === 'json'
          ? `Unpacked JSON pack (${result.wordCount} narration words).`
          : `Imported plain-text script (${result.wordCount} words).`,
      );
    } catch (err) {
      setPackError(err instanceof Error ? err.message : 'Could not parse input.');
    }
  };

  const handleJumpToTime = (t: number) => {
    setCurrentTime(t);
    if (hasAudio && audioRef.current) {
      audioRef.current.currentTime = t;
      void audioRef.current.play().catch(() => {});
    }
  };

  const handleToggleAudioPlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const showEditableTextarea = studioMode === 'advanced' || simpleEditScript || !project.voScript.trim();

  return (
    <div className="space-y-6">
      {/* Section 1: Selected Episode & Clean Voiceover Script */}
      <section className="studio-card rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
                Step 3 of 4
              </span>
              <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400">
                {fmt.label} · {project.duration}s · {surf.name}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                  project.productionEngine === 'master_cinema'
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-[#131b2c] dark:text-slate-300'
                }`}
              >
                {project.productionEngine === 'master_cinema'
                  ? 'Master Cinema · 14-File Skill Pack'
                  : 'Quick Board · 7-File'}
              </span>
            </div>
            <h1 className="mt-1.5 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {project.title || 'Untitled Documentary Episode'}
            </h1>
            {project.premise && (
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{project.premise}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCopyText(project.voScript || '', 'Copied clean script ready for voice generation.')}
              disabled={!project.voScript.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-all hover:border-blue-500 hover:text-blue-600 disabled:opacity-45 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200 dark:hover:border-blue-500 dark:hover:text-blue-400"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Clean Script
            </button>
            <a
              href={VOICE_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (project.voScript.trim()) {
                  onCopyText(project.voScript, 'Copied script & opened AvEsLution_Voice web app.');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:from-blue-700 hover:to-indigo-700"
            >
              Copy &amp; Open AvEsLution_Voice
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Script Pacing Bar (full visual gauge in Advanced mode, compact summary in Basic mode) */}
        {studioMode === 'advanced' ? (
          <div
            data-testid="script-pacing-meter"
            className="mb-3 rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-800 dark:bg-[#131b2c]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Gauge className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {wordCount} words
                </span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  / ~{pacing.targetWords} target @ {project.wpm} WPM ({pacing.estimatedSeconds}s est.)
                </span>
                <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${pacingBadgeStyle}`}>
                  {pacing.status}
                </span>
              </div>

              <button
                type="button"
                onClick={handleGenerateScript}
                disabled={generatingScript}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 disabled:opacity-50 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-200"
              >
                {generatingScript ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                )}
                {generatingScript ? 'Writing…' : 'Rewrite via Gemini API'}
              </button>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${pacingBarColor}`}
                style={{ width: `${Math.min(100, Math.max(4, pacingPct))}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-800 tabular-nums dark:bg-[#131b2c] dark:text-slate-200">
                {wordCount} words · ~{pacing.estimatedSeconds}s narration
              </span>
              {lintIssues.length === 0 && wordCount > 0 && (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clean narration ready for voiceover
                </span>
              )}
            </div>

            {project.voScript.trim() && (
              <button
                type="button"
                onClick={() => setSimpleEditScript((e) => !e)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                {simpleEditScript ? 'Done Editing' : 'Edit Script'}
              </button>
            )}
          </div>
        )}

        {/* Linter warning */}
        {lintIssues.length > 0 && (
          <div
            role="alert"
            data-testid="script-lint-warning"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>
                <strong>Linter:</strong> {lintIssues.map((i) => `${i.label} (${i.matches.join(', ')})`).join(' · ')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const cleaned = cleanVoScript(project.voScript);
                onUpdateProject({ voScript: cleaned, scriptManuallyEdited: true }, true);
                setTtsStatus('Cleaned timestamps, beat tags, and stage cues from narration script.');
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
            >
              <Wand2 className="h-3 w-3" aria-hidden="true" />
              Clean Automatically
            </button>
          </div>
        )}

        {studioMode === 'advanced' && lintIssues.length === 0 && wordCount > 0 && (
          <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clean spoken narration verified — zero timestamps, beat tags, or stage cues.</span>
          </div>
        )}

        {/* Clean Script Display or Editor */}
        {showEditableTextarea ? (
          <div>
            <label htmlFor="inpVoScript" className="sr-only">
              Clean Voiceover Script
            </label>
            <textarea
              id="inpVoScript"
              rows={6}
              value={project.voScript}
              onChange={(e) =>
                onUpdateProject({ voScript: e.target.value, scriptManuallyEdited: true }, true)
              }
              placeholder="Select a topic in Step 2 or paste clean spoken narration here…"
              className="w-full rounded-xl border border-slate-300 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
            />
          </div>
        ) : (
          <div
            data-testid="clean-script-display"
            className="rounded-xl border border-slate-200 bg-slate-50/90 p-4 font-sans text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-[#131b2c]/80 dark:text-slate-200"
          >
            {project.voScript}
          </div>
        )}

        {/* Optional Single-VO JSON Import in Advanced Mode */}
        {studioMode === 'advanced' && (
          <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              aria-expanded={importDrawerOpen}
              onClick={() => setImportDrawerOpen((o) => !o)}
              className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              <span>Import Single VO JSON Pack (Optional Override)</span>
              <span className="font-mono text-blue-600 dark:text-blue-400">
                {importDrawerOpen ? 'Hide' : 'Open'}
              </span>
            </button>
            {importDrawerOpen && (
              <div className="mt-2.5 space-y-2">
                <textarea
                  rows={3}
                  value={packText}
                  onChange={(e) => setPackText(e.target.value)}
                  placeholder="Paste single-episode JSON or plain narration text…"
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                />
                {packError && <p className="text-xs font-medium text-red-600 dark:text-red-400">{packError}</p>}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={packInputRef}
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
                        handleUnpackText(str);
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleUnpackText(packText)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Unpack &amp; Auto-Fill Project
                  </button>
                  <button
                    type="button"
                    onClick={() => packInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
                  >
                    <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Upload .json / .txt
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Voiceover Audio Track Dropzone (+ Gemini TTS in Advanced Mode) */}
      <section className="studio-card rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Voiceover Audio Track
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {studioMode === 'simple'
                ? 'Generate voiceover in AvEsLution_Voice above, then drop your saved vo.mp3 or vo.wav file here.'
                : 'Drop your local vo.mp3 / vo.wav below, or synthesize via built-in Gemini TTS when running the API server.'}
            </p>
          </div>
          {hasAudio && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 font-mono text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Audio Synced · {project.duration.toFixed(1)}s
            </span>
          )}
        </div>

        {/* Full Gemini TTS Controls in Advanced Mode */}
        {studioMode === 'advanced' && (
          <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-[#131b2c]">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label
                  htmlFor="selTtsVoice"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Narrator Voice
                </label>
                <select
                  id="selTtsVoice"
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value as TtsVoiceName)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                >
                  {TTS_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} — {v.tone}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="selTtsStyle"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Delivery Direction
                </label>
                <select
                  id="selTtsStyle"
                  value={styleId}
                  onChange={(e) => setStyleId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                >
                  {TTS_STYLES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleSynthesizeTts}
                  disabled={synthesizing || !project.voScript.trim()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                >
                  {synthesizing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {synthesizing ? 'Synthesizing Voiceover…' : 'Generate Built-In Voiceover'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Accessible Audio Upload Dropzone */}
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleAudioFile(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleAudioFile(f);
          }}
          className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-all ${
            dragActive
              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
              : hasAudio
                ? 'border-emerald-400 bg-emerald-50/60 hover:border-emerald-500 dark:border-emerald-700/80 dark:bg-emerald-950/20'
                : 'border-slate-300 bg-slate-50 hover:border-blue-500 hover:bg-blue-50/30 dark:border-slate-700 dark:bg-[#131b2c] dark:hover:border-blue-500'
          }`}
        >
          <span
            className={`mb-2 inline-flex h-10 w-10 items-center justify-center rounded-full ${
              hasAudio
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300'
                : 'bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400'
            }`}
          >
            {hasAudio ? (
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Upload className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {hasAudio
              ? `Synced Audio: ${project.voFilename} (${project.duration.toFixed(1)}s)`
              : 'Drop vo.mp3 / vo.wav here, or click to upload'}
          </span>
          <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Reads exact spoken duration, syncs timestamps, and packs audio into your Step 4 ZIP.
          </span>
        </button>

        {audioUrl && (
          <audio
            ref={audioRef}
            src={audioUrl}
            controls
            className="mt-3 w-full"
            onPlay={() => {
              lastPlayedBeatIdRef.current = '';
              setAudioPlaying(true);
            }}
            onPause={() => setAudioPlaying(false)}
            onEnded={() => setAudioPlaying(false)}
            onTimeUpdate={(e) => {
              const t = Number(e.currentTarget.currentTime.toFixed(2));
              setCurrentTime(t);
              if (!e.currentTarget.paused && soundEnabled) {
                const hit = project.beats.find(
                  (b, i) => t >= b.t_start && (i === project.beats.length - 1 ? t <= b.t_end : t < b.t_end),
                );
                if (hit && hit.id !== lastPlayedBeatIdRef.current) {
                  lastPlayedBeatIdRef.current = hit.id;
                  playBeatSfxSequence(true, hit);
                }
              }
            }}
          />
        )}

        {ttsStatus && (
          <p
            role="status"
            className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-300"
          >
            {ttsStatus}
          </p>
        )}
        {ttsError && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
          >
            {ttsError}
          </p>
        )}
      </section>

      {/* Section 3: Live Evidence-Board Animatic Preview & Per-Beat Asset Compositor */}
      <LiveBoardPreview
        project={project}
        mode="animatic"
        currentTime={currentTime}
        audioPlaying={audioPlaying}
        hasAudio={hasAudio}
        soundEnabled={soundEnabled}
        beatImages={beatImages}
        onSeekTime={handleJumpToTime}
        onToggleAudioPlay={handleToggleAudioPlay}
        onSelectSurface={(surface) => onUpdateProject({ surface })}
        onSelectEngine={studioMode === 'advanced' ? (productionEngine) => onUpdateProject({ productionEngine }) : undefined}
        onAttachBeatImage={onAttachBeatImage}
        onRemoveBeatImage={onRemoveBeatImage}
      />

      {/* Section 4: Autonomous Gemini Beat Direction Checkbox + Conditional BeatSheetStudio */}
      <section className="studio-card rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#0e1422]">
        <label
          htmlFor="chkAutoBeatsForGemini"
          className="flex cursor-pointer items-start gap-3"
        >
          <input
            id="chkAutoBeatsForGemini"
            type="checkbox"
            checked={project.autoBeatsForGemini}
            onChange={(e) => onUpdateProject({ autoBeatsForGemini: e.target.checked })}
            className="mt-0.5 h-4 w-4 rounded accent-blue-600"
          />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Bot className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                {studioMode === 'simple'
                  ? 'Let Gemini autonomously direct beats, visuals & timing (Recommended)'
                  : 'Let Gemini autonomously direct beats, visuals & timing'}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                  project.autoBeatsForGemini
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {project.autoBeatsForGemini ? 'Autonomous Director' : 'Manual Beat Sheet'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {project.autoBeatsForGemini
                ? `Autonomous Director Active — Gemini plans beat transitions, visual recipes, and SFX from your voiceover (${project.beats.length} auto-timed fallback beats included). Uncheck to edit beats manually.`
                : 'Manual Beat & Timing Sheet unlocked below. Edit beat durations, on-screen tags, visual recipes, camera motion, and SFX cues directly.'}
            </p>
          </div>
        </label>
      </section>

      {!project.autoBeatsForGemini && (
        <BeatSheetStudio
          project={project}
          currentTime={currentTime}
          hasAudio={hasAudio}
          soundEnabled={soundEnabled}
          onJumpToTime={handleJumpToTime}
          onUpdateBeats={onUpdateBeats}
          onResetBeats={onResetBeats}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#0e1422] dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back: Topic &amp; AI Pack
        </button>
        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-blue-700 hover:to-indigo-700"
        >
          Next: Export Bundle
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
