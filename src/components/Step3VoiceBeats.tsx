import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileUp,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { BEAT_RECIPES, TTS_STYLES, TTS_VOICES, VOICE_REPO_URL } from '../data/curatedTopics';
import type { BeatItem, BeatRecipe, DocumentaryProject, TtsVoiceName } from '../types/studio';
import {
  cleanVoScript,
  countWords,
  evaluatePacing,
  lintVoScript,
  recalculateBeatTimings,
  unpackVoPayload,
} from '../utils/documentary';

interface Step3VoiceBeatsProps {
  project: DocumentaryProject;
  onlineMode: boolean;
  audioUrl: string | null;
  hasAudio: boolean;
  importDrawerOpen: boolean;
  onToggleImportDrawer: (open: boolean) => void;
  onUpdateProject: (patch: Partial<DocumentaryProject>, rebuildBeats?: boolean) => void;
  onAudioLoaded: (bytes: Uint8Array, filename: string, url: string, durationSec?: number) => void;
  onUpdateBeats: (beats: BeatItem[]) => void;
  onResetBeats: () => void;
  onUnpackVo: (patch: Partial<DocumentaryProject>, message: string) => void;
  onCopyText: (text: string, message: string) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
}

export function Step3VoiceBeats({
  project,
  onlineMode,
  audioUrl,
  hasAudio,
  importDrawerOpen,
  onToggleImportDrawer,
  onUpdateProject,
  onAudioLoaded,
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

  const [currentTime, setCurrentTime] = useState(0);
  const [dragActive, setDragActive] = useState(false);

  // Built-in Gemini TTS controls
  const [voiceName, setVoiceName] = useState<TtsVoiceName>('Charon');
  const [styleId, setStyleId] = useState(TTS_STYLES[0].id);
  const [synthesizing, setSynthesizing] = useState(false);
  const [ttsError, setTtsError] = useState('');
  const [ttsStatus, setTtsStatus] = useState('');

  // Optional Gemini Web Chat JSON import drawer
  const [packText, setPackText] = useState('');
  const [packError, setPackError] = useState('');

  // Inline collapsible Clean Narration Script editor & linter
  const [scriptEditorOpen, setScriptEditorOpen] = useState(false);
  const [generatingScript, setGeneratingScript] = useState(false);

  const wordCount = countWords(project.voScript);
  const pacing = useMemo(
    () => evaluatePacing(wordCount, project.duration, project.wpm),
    [wordCount, project.duration, project.wpm],
  );
  const lintIssues = useMemo(() => lintVoScript(project.voScript), [project.voScript]);

  const handleGenerateScript = async () => {
    if (!project.title.trim()) {
      setTtsError('Enter a documentary title in Step 1 before generating a script.');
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
      setScriptEditorOpen(true);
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
      .then((buf) => {
        const bytes = new Uint8Array(buf);
        const probe = new Audio(objectUrl);
        probe.onloadedmetadata = () => {
          const exactDur = Number.isFinite(probe.duration) && probe.duration > 1 ? Number(probe.duration.toFixed(2)) : undefined;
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
      setTtsError('Import a VO JSON pack or enter narration in the script drawer above first.');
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
      const probe = new Audio(url);
      probe.onloadedmetadata = () => {
        const exactDur = Number.isFinite(probe.duration) && probe.duration > 1 ? Number(probe.duration.toFixed(2)) : undefined;
        onAudioLoaded(bytes, filename, url, exactDur);
        setTtsStatus(
          `Synthesized ${filename} (${voiceName}${exactDur ? ` · ${exactDur}s` : ''}) and synced all ${project.beats.length} beats.`,
        );
      };
      probe.onerror = () => {
        onAudioLoaded(bytes, filename, url);
        setTtsStatus(`Synthesized ${filename} (${voiceName}) and packed into bundle.`);
      };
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

  const updateSingleBeat = (beatId: string, patch: Partial<BeatItem>, recalcTiming = false) => {
    const updated = project.beats.map((b) => (b.id === beatId ? { ...b, ...patch } : b));
    onUpdateBeats(recalcTiming ? recalculateBeatTimings(updated, project.duration) : updated);
  };

  return (
    <div className="space-y-6">
      {/* Optional Gemini Web Chat Import Drawer */}
      <section className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-[#0e1422]">
        <button
          type="button"
          aria-expanded={importDrawerOpen}
          onClick={() => onToggleImportDrawer(!importDrawerOpen)}
          className="flex w-full items-center justify-between gap-2 text-left text-sm font-semibold text-slate-800 dark:text-slate-200"
        >
          <span>Import VO Pack from Gemini Web Chat (JSON or plain text)</span>
          <span className="font-mono text-xs font-normal text-blue-600 dark:text-blue-400">
            {importDrawerOpen ? 'Hide' : 'Open import box'}
          </span>
        </button>
        {importDrawerOpen && (
          <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3 dark:border-slate-800">
            <label htmlFor="inpPastePack" className="sr-only">
              Paste Gemini VO Pack JSON or plain narration script
            </label>
            <textarea
              id="inpPastePack"
              rows={4}
              value={packText}
              onChange={(e) => setPackText(e.target.value)}
              placeholder="Paste the JSON block (or plain narration script) returned by Gemini Web Chat…"
              className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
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
                className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Unpack & Auto-Fill Project
              </button>
              <button
                type="button"
                onClick={() => packInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                Upload .json / .txt
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Voiceover Studio: Built-in TTS + Dropzone + AvEsLution_Voice Handoff */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              02. Voiceover Track & Beat Editor
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Generate a documentary voiceover directly here, or drop your own <code className="font-mono text-xs">vo.mp3</code> / <code className="font-mono text-xs">vo.wav</code> from AvEsLution_Voice.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCopyText(project.voScript || '', 'Copied clean script for AvEsLution_Voice.')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Clean Script
            </button>
            <a
              href={VOICE_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
            >
              AvEsLution_Voice
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Built-in Gemini TTS Bar (Online Mode) */}
        {onlineMode && (
          <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#131b2c]">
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
                  disabled={synthesizing}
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
          className={`flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
            dragActive
              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
              : 'border-slate-300 bg-slate-50 hover:border-blue-500 dark:border-slate-700 dark:bg-[#131b2c]'
          }`}
        >
          <Upload className="mb-2 h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {hasAudio
              ? `Synced Audio: ${project.voFilename} (${project.duration.toFixed(1)}s)`
              : 'Drop vo.mp3 / vo.wav here, or click to upload'}
          </span>
          <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Reads exact spoken duration, recalculates every beat timestamp, and packs the audio directly into your Step 3 ZIP.
          </span>
        </button>

        {audioUrl && (
          <audio
            ref={audioRef}
            src={audioUrl}
            controls
            className="mt-3 w-full"
            onTimeUpdate={(e) => setCurrentTime(Number(e.currentTarget.currentTime.toFixed(2)))}
          />
        )}

        {/* Inline Collapsible Narration Script & Linter */}
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-[#131b2c]/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={scriptEditorOpen || lintIssues.length > 0}
              onClick={() => setScriptEditorOpen((o) => !o)}
              className="flex items-center gap-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              <span>Narration Script ({wordCount} words)</span>
              <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
                · {pacing.message}
              </span>
            </button>
            <div className="flex items-center gap-2">
              {onlineMode && (
                <button
                  type="button"
                  onClick={handleGenerateScript}
                  disabled={generatingScript}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-slate-400 disabled:opacity-50 dark:border-slate-700 dark:bg-[#0e1422] dark:text-slate-200"
                >
                  {generatingScript ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                  )}
                  {generatingScript ? 'Writing…' : 'Generate Clean Script'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setScriptEditorOpen((o) => !o)}
                className="font-mono text-xs text-blue-600 hover:underline dark:text-blue-400"
              >
                {scriptEditorOpen ? 'Hide script' : 'Edit script'}
              </button>
            </div>
          </div>

          {lintIssues.length > 0 && (
            <div
              role="alert"
              data-testid="script-lint-warning"
              className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200"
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
                className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
              >
                <Wand2 className="h-3 w-3" aria-hidden="true" />
                Clean Automatically
              </button>
            </div>
          )}

          {(scriptEditorOpen || lintIssues.length > 0) && (
            <div className="mt-2.5 space-y-2">
              {lintIssues.length === 0 && wordCount > 0 && (
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clean spoken narration verified — zero timestamps, beat tags, or stage cues.</span>
                </div>
              )}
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
                placeholder="Import VO JSON above, generate a script, or type continuous spoken narration here…"
                className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
              />
            </div>
          )}
        </div>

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

      {/* Interactive Editable Beat & Timing Sheet */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0e1422]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Editable Beat & Timing Sheet ({project.beats.length} Beats)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Customize visual recipes, on-screen callout tags, pacing weights, and SFX cues. Click play on any row to jump your voiceover audio to that beat.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetBeats}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Auto-Timing
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-3">#</th>
                <th className="py-2.5 pr-3">Window</th>
                <th className="py-2.5 pr-3">Visual Recipe</th>
                <th className="py-2.5 pr-3">On-Screen Tag</th>
                <th className="py-2.5 pr-3">Pacing</th>
                <th className="py-2.5 pr-3">SFX Cues</th>
                <th className="py-2.5">Spoken Line</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {project.beats.map((beat) => {
                const isActiveRow = currentTime >= beat.t_start && currentTime <= beat.t_end;
                return (
                  <tr
                    key={beat.id}
                    className={
                      isActiveRow
                        ? 'bg-blue-50/70 dark:bg-blue-950/25'
                        : 'hover:bg-slate-50/80 dark:hover:bg-[#131b2c]/60'
                    }
                  >
                    <td className="py-3 pr-3 align-top">
                      <button
                        type="button"
                        aria-label={`Jump audio to beat ${beat.index}`}
                        onClick={() => {
                          setCurrentTime(beat.t_start);
                          if (hasAudio && audioRef.current) {
                            audioRef.current.currentTime = beat.t_start;
                            void audioRef.current.play().catch(() => {});
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono font-semibold text-slate-800 hover:border-blue-500 hover:text-blue-600 tabular-nums dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-200"
                      >
                        <Play className="h-2.5 w-2.5" aria-hidden="true" />
                        {beat.index}
                      </button>
                    </td>

                    <td className="py-3 pr-3 align-top font-mono font-semibold whitespace-nowrap text-blue-600 tabular-nums dark:text-blue-400">
                      {beat.t_start.toFixed(1)}s – {beat.t_end.toFixed(1)}s
                    </td>

                    <td className="py-3 pr-3 align-top">
                      <select
                        aria-label={`Visual recipe for beat ${beat.index}`}
                        value={beat.recipe}
                        onChange={(e) => {
                          const nextRec = e.target.value as BeatRecipe;
                          updateSingleBeat(beat.id, {
                            recipe: nextRec,
                            sfxThud: nextRec === 'STAMP' ? true : beat.sfxThud,
                          });
                        }}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                      >
                        {BEAT_RECIPES.map((rec) => (
                          <option key={rec.id} value={rec.id}>
                            {rec.label}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3 pr-3 align-top">
                      <input
                        type="text"
                        aria-label={`On-screen tag for beat ${beat.index}`}
                        value={beat.label}
                        onChange={(e) => updateSingleBeat(beat.id, { label: e.target.value })}
                        className="w-40 rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#090e1a] dark:text-slate-100"
                      />
                    </td>

                    <td className="py-3 pr-3 align-top">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Shorten beat ${beat.index}`}
                          onClick={() => updateSingleBeat(beat.id, { weight: Math.max(2, Math.round(beat.weight * 0.85)) }, true)}
                          className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-slate-700 hover:border-blue-500 dark:border-slate-700 dark:text-slate-300"
                        >
                          −
                        </button>
                        <span className="w-10 text-center font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-400">
                          {(beat.t_end - beat.t_start).toFixed(1)}s
                        </span>
                        <button
                          type="button"
                          aria-label={`Extend beat ${beat.index}`}
                          onClick={() => updateSingleBeat(beat.id, { weight: Math.round(beat.weight * 1.18) + 1 }, true)}
                          className="rounded border border-slate-200 px-1.5 py-0.5 font-mono text-slate-700 hover:border-blue-500 dark:border-slate-700 dark:text-slate-300"
                        >
                          +
                        </button>
                      </div>
                    </td>

                    <td className="py-3 pr-3 align-top whitespace-nowrap">
                      <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={beat.sfxWhoosh}
                            onChange={(e) => updateSingleBeat(beat.id, { sfxWhoosh: e.target.checked })}
                            className="accent-blue-600"
                          />
                          Whoosh
                        </label>
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={beat.sfxThud}
                            onChange={(e) => updateSingleBeat(beat.id, { sfxThud: e.target.checked })}
                            className="accent-blue-600"
                          />
                          Thud
                        </label>
                      </div>
                    </td>

                    <td className="py-3 align-top leading-relaxed text-slate-700 dark:text-slate-300">
                      {beat.note}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onPrevStep}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#0e1422] dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back: Setup & Topic
        </button>
        <button
          type="button"
          onClick={onNextStep}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
        >
          Next: Export Render Bundle
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
