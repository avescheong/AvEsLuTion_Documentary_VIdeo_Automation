import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ImagePlus,
  MonitorPlay,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FORMAT_CONFIG, SURFACE_CONFIG, type SurfacePattern } from '../data/curatedTopics';
import type { BeatImageAsset, BeatItem, DocumentaryProject, ProductionEngine, SurfaceId } from '../types/studio';
import { countWords, evaluatePacing, fmtMMSS, fmtTimecode } from '../utils/documentary';
import { playBeatSfxSequence } from '../utils/sfx';

interface LiveBoardPreviewProps {
  project: DocumentaryProject;
  mode: 'setup' | 'animatic';
  currentTime?: number;
  audioPlaying?: boolean;
  hasAudio?: boolean;
  soundEnabled?: boolean;
  beatImages?: Record<number, BeatImageAsset>;
  onSeekTime?: (t: number) => void;
  onToggleAudioPlay?: () => void;
  onSelectSurface?: (surface: SurfaceId) => void;
  onSelectEngine?: (engine: ProductionEngine) => void;
  onAttachBeatImage?: (beatIndex: number, file: File) => void;
  onRemoveBeatImage?: (beatIndex: number) => void;
}

const RECIPE_ACCENT_DOT: Record<string, string> = {
  REVEAL_PHOTO: '#0ea5e9',
  YEAR_CARD: '#f59e0b',
  NAME_TAG: '#6366f1',
  DOC_FOCUS: '#10b981',
  THESIS: '#8b5cf6',
  STAMP: '#f43f5e',
  CONNECT: '#06b6d4',
  NETWORK_REVEAL: '#14b8a6',
  VINTAGE_2D_INSERT: '#f97316',
  TITLE_GLITCH: '#dc2626',
};

function renderPatternBackdrop(
  pattern: SurfacePattern,
  gridHex: string,
  accentHex: string,
  secondaryHex: string,
  inkHex: string,
) {
  if (pattern === 'cartography') {
    return (
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
        viewBox="0 0 640 360"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M-20 85 Q 160 35 320 115 T 660 80"
          fill="none"
          stroke={secondaryHex}
          strokeWidth="1.2"
          strokeDasharray="5 4"
        />
        <path
          d="M-20 240 Q 200 180 390 255 T 660 215"
          fill="none"
          stroke={gridHex}
          strokeWidth="1.5"
        />
        <circle cx="530" cy="82" r="46" fill="none" stroke={secondaryHex} strokeWidth="1" opacity="0.5" />
        <circle cx="530" cy="82" r="24" fill="none" stroke={secondaryHex} strokeWidth="1" opacity="0.5" />
        <line x1="530" y1="26" x2="530" y2="138" stroke={secondaryHex} strokeWidth="1" opacity="0.45" />
        <line x1="474" y1="82" x2="586" y2="82" stroke={secondaryHex} strokeWidth="1" opacity="0.45" />
        <text x="20" y="318" fill={secondaryHex} fontSize="10" fontFamily="monospace" opacity="0.7">
          43.85°N · 18.41°E · SECTOR ARCHIVE
        </text>
      </svg>
    );
  }

  if (pattern === 'broadsheet') {
    return (
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div
          className="absolute inset-x-4 top-8 flex items-center justify-between border-y py-0.5 font-mono text-[8px] font-bold tracking-[0.2em] uppercase opacity-55"
          style={{ borderColor: inkHex, color: inkHex }}
        >
          <span>INVESTIGATIVE DISPATCH</span>
          <span>SPECIAL ARCHIVE EDITION</span>
        </div>
        <div className="absolute inset-y-12 left-1/3 w-px opacity-25" style={{ backgroundColor: inkHex }} />
        <div className="absolute inset-y-12 left-2/3 w-px opacity-25" style={{ backgroundColor: inkHex }} />
      </div>
    );
  }

  if (pattern === 'corkboard') {
    return (
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 640 360"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="3"
          width="634"
          height="354"
          fill="none"
          stroke="#462d18"
          strokeWidth="8"
          opacity="0.7"
        />
        <line x1="65" y1="78" x2="290" y2="225" stroke={accentHex} strokeWidth="2" opacity="0.65" />
        <line x1="290" y1="225" x2="555" y2="95" stroke={accentHex} strokeWidth="2" opacity="0.65" />
        <circle cx="65" cy="78" r="5" fill={accentHex} opacity="0.85" />
        <circle cx="555" cy="95" r="5" fill={secondaryHex} opacity="0.85" />
      </svg>
    );
  }

  if (pattern === 'chalkboard') {
    return (
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-50"
        viewBox="0 0 640 360"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line x1="24" y1="48" x2="616" y2="48" stroke="#e2e8f0" strokeWidth="1.5" strokeDasharray="8 4" />
        <line x1="24" y1="53" x2="420" y2="53" stroke={accentHex} strokeWidth="1.5" opacity="0.7" />
        <path
          d="M490 95 L560 95 L560 155"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <circle cx="560" cy="155" r="4" fill={accentHex} />
      </svg>
    );
  }

  // cyber_hud
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 640 360"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <circle cx="520" cy="170" r="88" fill="none" stroke={accentHex} strokeWidth="1" opacity="0.28" />
      <circle
        cx="520"
        cy="170"
        r="54"
        fill="none"
        stroke={secondaryHex}
        strokeWidth="1"
        strokeDasharray="6 4"
        opacity="0.35"
      />
      <path d="M18 32 L18 18 L34 18" fill="none" stroke={accentHex} strokeWidth="2" opacity="0.75" />
      <path d="M622 32 L622 18 L606 18" fill="none" stroke={accentHex} strokeWidth="2" opacity="0.75" />
      <path d="M18 292 L18 306 L34 306" fill="none" stroke={accentHex} strokeWidth="2" opacity="0.75" />
      <path d="M622 292 L622 306 L606 306" fill="none" stroke={accentHex} strokeWidth="2" opacity="0.75" />
    </svg>
  );
}

function ProceduralRecipePlate({
  recipe,
  label,
  beatIndex,
  accentHex,
  secondaryHex,
  inkHex,
  cardDark,
}: {
  recipe: string;
  label: string;
  beatIndex: number;
  accentHex: string;
  secondaryHex: string;
  inkHex: string;
  cardDark?: boolean;
}) {
  const yearMatch = label.match(/\b(1[6-9]\d{2}|20[0-3]\d)\b/);
  const plateBg = cardDark ? '#081226' : '#111827';

  if (recipe === 'YEAR_CARD') {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center rounded border p-2 text-center"
        style={{ backgroundColor: plateBg, borderColor: accentHex }}
      >
        <div className="font-mono text-[9px] tracking-[0.22em] text-slate-400 uppercase">TIMELINE MARKER</div>
        <div className="mt-1 font-mono text-2xl font-black tracking-tight tabular-nums" style={{ color: accentHex }}>
          {yearMatch ? yearMatch[1] : `BEAT ${String(beatIndex).padStart(2, '0')}`}
        </div>
        <div className="mt-2 h-1.5 w-4/5 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full w-2/3 rounded-full" style={{ backgroundColor: secondaryHex }} />
        </div>
      </div>
    );
  }

  if (recipe === 'CONNECT' || recipe === 'NETWORK_REVEAL') {
    return (
      <div
        className="relative flex h-full w-full items-center justify-center rounded border p-2"
        style={{ backgroundColor: plateBg, borderColor: `${accentHex}88` }}
      >
        <svg className="h-full w-full" viewBox="0 0 180 110" fill="none" aria-hidden="true">
          <line x1="30" y1="26" x2="94" y2="54" stroke={accentHex} strokeWidth="2.2" strokeDasharray="4 2" />
          <line x1="94" y1="54" x2="152" y2="28" stroke={secondaryHex} strokeWidth="2" />
          <line x1="94" y1="54" x2="138" y2="86" stroke={accentHex} strokeWidth="2.2" />
          <line x1="30" y1="26" x2="48" y2="84" stroke={secondaryHex} strokeWidth="1.6" strokeDasharray="3 3" />
          <circle cx="30" cy="26" r="8" fill="#0f172a" stroke={accentHex} strokeWidth="2.5" />
          <circle cx="94" cy="54" r="11" fill={accentHex} />
          <circle cx="152" cy="28" r="8" fill="#0f172a" stroke={secondaryHex} strokeWidth="2.5" />
          <circle cx="138" cy="86" r="7" fill="#0f172a" stroke={accentHex} strokeWidth="2.5" />
          <circle cx="48" cy="84" r="6" fill="#0f172a" stroke={secondaryHex} strokeWidth="2" />
        </svg>
        <span className="absolute bottom-1.5 left-2 font-mono text-[8px] font-bold tracking-wider text-slate-300 uppercase">
          NODE LINK MAP
        </span>
      </div>
    );
  }

  if (recipe === 'VINTAGE_2D_INSERT') {
    return (
      <div
        className="relative flex h-full w-full flex-col justify-between rounded border-2 border-slate-700 p-2"
        style={{ backgroundColor: '#0c121e' }}
      >
        <div className="flex justify-between font-mono text-[8px] text-amber-400">
          <span>16MM ARCHIVE</span>
          <span>REC ●</span>
        </div>
        <svg className="my-auto h-12 w-full" viewBox="0 0 180 48" fill="none" aria-hidden="true">
          <path
            d="M4 24 L26 24 L36 10 L48 38 L60 16 L72 32 L86 24 L112 24 L124 8 L136 40 L148 20 L160 28 L176 24"
            stroke={accentHex}
            strokeWidth="2.2"
          />
        </svg>
        <div className="flex justify-between border-t border-slate-700 pt-1 font-mono text-[8px] text-slate-400">
          <span>FRAME #{beatIndex * 124}</span>
          <span>SIGNAL LOCK</span>
        </div>
      </div>
    );
  }

  if (recipe === 'NAME_TAG') {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center rounded border p-2"
        style={{ backgroundColor: plateBg, borderColor: secondaryHex }}
      >
        <div
          className="flex h-11 w-11 items-center justify-center rounded-full border-2"
          style={{ borderColor: accentHex, backgroundColor: '#1e293b' }}
        >
          <svg className="h-6 w-6 text-slate-200" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 20c0-3.8 3.6-6 8-6s8 2.2 8 6" />
          </svg>
        </div>
        <div className="mt-1.5 font-mono text-[8px] font-bold tracking-widest text-slate-300 uppercase">
          SUBJECT DOSSIER #{beatIndex}
        </div>
      </div>
    );
  }

  if (recipe === 'DOC_FOCUS' || recipe === 'STAMP' || recipe === 'THESIS') {
    return (
      <div
        className="relative flex h-full w-full flex-col justify-between rounded border p-2.5"
        style={{
          backgroundColor: cardDark ? '#0b162c' : '#faf6eb',
          borderColor: recipe === 'STAMP' ? accentHex : `${inkHex}33`,
          color: cardDark ? '#e2e8f0' : '#1e293b',
        }}
      >
        <div className="flex items-center justify-between font-mono text-[8px] font-bold opacity-65">
          <span>EXCERPT // DOC-{String(beatIndex).padStart(2, '0')}</span>
          <span>CLASSIFIED</span>
        </div>
        <div className="my-auto space-y-1.5">
          <div className="h-2 w-11/12 rounded-xs bg-current opacity-20" />
          <div
            className="h-2.5 w-4/5 rounded-xs"
            style={{ backgroundColor: `${accentHex}55` }}
          />
          <div className="h-2 w-10/12 rounded-xs bg-current opacity-20" />
          <div className="h-2 w-3/5 rounded-xs bg-current opacity-75" />
        </div>
        {recipe === 'STAMP' && (
          <div
            className="self-end -rotate-6 rounded border-2 px-1.5 py-0.5 font-mono text-[8px] font-black tracking-widest uppercase"
            style={{ borderColor: accentHex, color: accentHex }}
          >
            VERIFIED
          </div>
        )}
      </div>
    );
  }

  // Default REVEAL_PHOTO archival plate
  return (
    <div
      className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded border p-2"
      style={{ backgroundColor: plateBg, borderColor: `${secondaryHex}66` }}
    >
      <div className="flex items-center justify-between font-mono text-[8px] text-slate-300">
        <span>EXHIBIT {String(beatIndex).padStart(2, '0')}</span>
        <span style={{ color: accentHex }}>● ARCHIVE</span>
      </div>
      <svg className="my-auto h-14 w-full opacity-85" viewBox="0 0 180 70" fill="none" aria-hidden="true">
        <rect x="10" y="8" width="160" height="54" rx="3" stroke={secondaryHex} strokeWidth="1.2" strokeDasharray="3 3" />
        <path d="M22 52 L56 26 L84 44 L118 18 L158 52" stroke={accentHex} strokeWidth="2.2" />
        <circle cx="118" cy="18" r="4" fill={accentHex} />
        <circle cx="90" cy="35" r="14" stroke="#94a3b8" strokeWidth="1" opacity="0.6" />
      </svg>
      <div className="font-mono text-[8px] text-slate-400">
        DROP PHOTO TO PIN ASSET
      </div>
    </div>
  );
}

function VintageInsertStage({
  beat,
  projectTitle,
  progress,
  isPortrait,
  isPlaying,
}: {
  beat: BeatItem;
  projectTitle: string;
  progress: number;
  isPortrait: boolean;
  isPlaying: boolean;
}) {
  const showIntertitle = isPlaying && progress >= 0.65;
  const routePct = isPlaying ? Math.min(1, progress / 0.55) : 0.78;
  const dashOffset = Math.round((1 - routePct) * 240);

  return (
    <div
      data-testid="vintage-2d-stage"
      className="absolute inset-0 overflow-hidden"
      style={{
        backgroundColor: '#e2d0ac',
        color: '#34261a',
      }}
    >
      {showIntertitle ? (
        /* Classic Double-Bordered Black Silent-Film Intertitle Card */
        <div className="flex h-full w-full items-center justify-center bg-[#120e0b] p-4 pb-16">
          <div className="relative flex w-full max-w-[88%] flex-col items-center justify-center border-2 border-[#e2d0ac] p-4 text-center shadow-2xl">
            <div className="pointer-events-none absolute inset-1 border border-[#e2d0ac]/55" aria-hidden="true" />
            <span className="absolute top-2 left-2 h-2 w-2 rounded-full bg-[#b22820]" aria-hidden="true" />
            <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#b22820]" aria-hidden="true" />
            <span className="absolute bottom-2 left-2 h-2 w-2 rounded-full bg-[#b22820]" aria-hidden="true" />
            <span className="absolute right-2 bottom-2 h-2 w-2 rounded-full bg-[#b22820]" aria-hidden="true" />

            <div className="font-mono text-[9px] tracking-[0.22em] text-[#b22820] uppercase">
              INTERTITLE · VINTAGE_ENGINE.PY
            </div>
            <div
              className={`mt-2 font-serif font-bold leading-snug text-[#e2d0ac] ${
                isPortrait ? 'text-sm' : 'text-lg'
              }`}
            >
              “{beat.label}”
            </div>
            <div className="mt-1.5 font-mono text-[9px] text-[#e2d0ac]/70">
              {projectTitle}
            </div>
          </div>
        </div>
      ) : (
        /* Sepia Schematic Route Map + Boiling-Ink Silhouettes */
        <svg
          className="h-full w-full"
          viewBox="0 0 640 360"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Sepia grid */}
          {[60, 120, 180, 240, 300].map((y) => (
            <line key={y} x1="0" y1={y} x2="640" y2={y} stroke="#d6c39e" strokeWidth="1" />
          ))}
          {/* River curve */}
          <path
            d="M-10 262 Q 170 236 330 265 T 650 250"
            fill="none"
            stroke="#967c5c"
            strokeWidth="26"
            opacity="0.7"
          />
          {/* Boiling-ink schematic city blocks */}
          <rect x="65" y="74" width="110" height="68" fill="#cdb892" stroke="#58422e" strokeWidth="2.5" />
          <rect x="210" y="74" width="115" height="68" fill="#cdb892" stroke="#58422e" strokeWidth="2.5" />
          <rect x="405" y="74" width="135" height="68" fill="#cdb892" stroke="#58422e" strokeWidth="2.5" />
          {/* Roads */}
          <line x1="0" y1="210" x2="640" y2="210" stroke="#34261a" strokeWidth="16" />
          <line x1="0" y1="210" x2="640" y2="210" stroke="#e2d0ac" strokeWidth="10" />
          <line x1="356" y1="210" x2="356" y2="48" stroke="#34261a" strokeWidth="14" />
          <line x1="356" y1="210" x2="356" y2="48" stroke="#e2d0ac" strokeWidth="8" />
          {/* Red dashed route & target circle */}
          <path
            d="M540 210 L356 210 L345 180 L345 130"
            fill="none"
            stroke="#b22820"
            strokeWidth="4.5"
            strokeDasharray="10 7"
            strokeDashoffset={dashOffset}
          />
          <circle cx="345" cy="130" r="36" fill="none" stroke="#b22820" strokeWidth="3" strokeDasharray="180 40" />
          <rect x="332" y="122" width="26" height="16" rx="4" fill="#34261a" />
          {/* Vertical film scratch & archival label */}
          <line x1="142" y1="0" x2="144" y2="360" stroke="#58422e" strokeWidth="1" opacity="0.35" />
          <line x1="508" y1="0" x2="506" y2="360" stroke="#f5ebd6" strokeWidth="1" opacity="0.4" />
          <text x="26" y="42" fill="#34261a" fontSize="14" fontFamily="serif" fontWeight="bold">
            12 FPS SILENT-FILM INSERT · {beat.label.slice(0, 26)}
          </text>
        </svg>
      )}

      {/* Heavy Sepia Film Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          boxShadow: 'inset 0 0 60px rgba(34, 22, 12, 0.72)',
        }}
        aria-hidden="true"
      />
    </div>
  );
}

export function LiveBoardPreview({
  project,
  mode,
  currentTime,
  audioPlaying = false,
  hasAudio = false,
  soundEnabled = true,
  beatImages,
  onSeekTime,
  onToggleAudioPlay,
  onSelectSurface,
  onSelectEngine,
  onAttachBeatImage,
  onRemoveBeatImage,
}: LiveBoardPreviewProps) {
  const fmt = FORMAT_CONFIG[project.aspect] || FORMAT_CONFIG['16:9'];
  const surf = SURFACE_CONFIG[project.surface] || SURFACE_CONFIG.map_board;
  const totalDuration = Math.max(5, Number(project.duration) || 90);
  const totalFrames = Math.round(totalDuration * 30);
  const wordCount = countWords(project.voScript);
  const pacing = useMemo(
    () => evaluatePacing(wordCount, totalDuration, project.wpm),
    [wordCount, totalDuration, project.wpm],
  );

  const assetInputRef = useRef<HTMLInputElement | null>(null);
  const [stageDragOver, setStageDragOver] = useState(false);

  // Internal animatic clock when no audio file is driving playback
  const [simPlaying, setSimPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [simTime, setSimTime] = useState(0);
  const [narrateEnabled, setNarrateEnabled] = useState(false);

  const lastFrameTsRef = useRef<number | null>(null);
  const lastSfxBeatIdRef = useRef<string>('');
  const lastNarratedBeatIdRef = useRef<string>('');
  const cancelSfxRef = useRef<(() => void) | null>(null);

  const isPlaying = hasAudio ? audioPlaying : simPlaying;
  const effectiveTime = hasAudio && typeof currentTime === 'number' ? currentTime : simTime;

  const fallbackBeat: BeatItem = useMemo(
    () => ({
      id: 'preview-placeholder',
      index: 1,
      t_start: 0,
      t_end: totalDuration,
      recipe: 'REVEAL_PHOTO',
      motion: 'zoom_in',
      label: project.subtitle.trim() || 'EVIDENCE ARCHIVE',
      note:
        project.premise.trim() ||
        project.title.trim() ||
        'Configure your aspect ratio, runtime, and surface theme to lock your documentary framing.',
      weight: 10,
      sfxWhoosh: true,
      sfxType: true,
      sfxThud: false,
    }),
    [project.premise, project.subtitle, project.title, totalDuration],
  );

  const beats = project.beats.length > 0 ? project.beats : [fallbackBeat];

  const activeBeat = useMemo(() => {
    const hit = beats.find(
      (b, i) =>
        effectiveTime >= b.t_start &&
        (i === beats.length - 1 ? effectiveTime <= b.t_end : effectiveTime < b.t_end),
    );
    return hit || beats[0];
  }, [beats, effectiveTime]);

  const beatSpan = Math.max(0.4, activeBeat.t_end - activeBeat.t_start);
  const beatProgress = Math.max(0, Math.min(1, (effectiveTime - activeBeat.t_start) / beatSpan));
  const activeBeatImage = beatImages?.[activeBeat.index];

  // Reset clock when switching drafts
  useEffect(() => {
    setSimPlaying(false);
    setSimTime(0);
    lastSfxBeatIdRef.current = '';
    lastNarratedBeatIdRef.current = '';
    cancelSfxRef.current?.();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [project.id]);

  // Cleanup SFX & SpeechSynthesis on unmount
  useEffect(() => {
    return () => {
      cancelSfxRef.current?.();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Internal rAF loop when playing without attached audio
  useEffect(() => {
    if (hasAudio || !simPlaying) {
      lastFrameTsRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = now;
      }
      const dt = ((now - lastFrameTsRef.current) / 1000) * speed;
      lastFrameTsRef.current = now;

      setSimTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setSimPlaying(false);
          return 0;
        }
        return Number(next.toFixed(2));
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasAudio, simPlaying, speed, totalDuration]);

  // Trigger beat SFX & optional Web Speech narration on beat changes
  useEffect(() => {
    if (!isPlaying) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      lastNarratedBeatIdRef.current = '';
      return;
    }

    if (activeBeat.id !== lastSfxBeatIdRef.current) {
      lastSfxBeatIdRef.current = activeBeat.id;
      if (soundEnabled && !hasAudio) {
        cancelSfxRef.current?.();
        cancelSfxRef.current = playBeatSfxSequence(true, activeBeat);
      }
    }

    if (!hasAudio && narrateEnabled && activeBeat.id !== lastNarratedBeatIdRef.current) {
      lastNarratedBeatIdRef.current = activeBeat.id;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(activeBeat.note);
        utt.rate = speed === 2 ? 1.45 : 1.02;
        window.speechSynthesis.speak(utt);
      }
    }
  }, [isPlaying, activeBeat, soundEnabled, hasAudio, narrateEnabled, speed]);

  // Fix typewriter ticker: show FULL tag when paused/setup; animate smoothly during first ~1.2s when playing
  const fullLabel = activeBeat.label || `BEAT ${activeBeat.index}`;
  const typedLabel = useMemo(() => {
    if (mode === 'setup' || !isPlaying) return fullLabel;
    const elapsedInBeat = Math.max(0, effectiveTime - activeBeat.t_start);
    const revealRatio = Math.min(1, elapsedInBeat / 1.15);
    const chars = Math.max(1, Math.round(fullLabel.length * revealRatio));
    return fullLabel.slice(0, chars);
  }, [mode, isPlaying, fullLabel, effectiveTime, activeBeat.t_start]);

  // Progressive word highlight for bottom subtitle bar
  const subtitleWords = useMemo(() => {
    const words = (activeBeat.note || '').trim().split(/\s+/).filter(Boolean);
    const highlightedCount =
      isPlaying ? Math.max(1, Math.round(words.length * Math.min(1, beatProgress * 1.1))) : 0;
    return { words, highlightedCount };
  }, [activeBeat.note, isPlaying, beatProgress]);

  const cameraTransform = useMemo(() => {
    const u = mode === 'setup' && !isPlaying ? 0.35 : beatProgress;
    switch (activeBeat.motion) {
      case 'zoom_in':
        return `scale(${(1 + u * 0.06).toFixed(3)})`;
      case 'zoom_out':
        return `scale(${(1.07 - u * 0.06).toFixed(3)})`;
      case 'pan_left':
        return `translateX(${(8 - u * 16).toFixed(1)}px)`;
      case 'pan_right':
        return `translateX(${(-8 + u * 16).toFixed(1)}px)`;
      default:
        return 'none';
    }
  }, [activeBeat.motion, beatProgress, isPlaying, mode]);

  const stageBoxClass =
    project.aspect === '9:16'
      ? 'aspect-[9/16] w-full max-w-[235px] mx-auto'
      : project.aspect === '1:1'
        ? 'aspect-square w-full max-w-[320px] mx-auto'
        : 'aspect-video w-full';

  const isPortrait = project.aspect === '9:16';
  const isGlitch = activeBeat.recipe === 'TITLE_GLITCH';
  const isStamp = activeBeat.recipe === 'STAMP';
  const isBroadsheet = surf.pattern === 'broadsheet';
  const isMasterCinema = project.productionEngine === 'master_cinema';
  const isVintageScene =
    isMasterCinema && project.includeVintageInsert && activeBeat.recipe === 'VINTAGE_2D_INSERT';
  const isNetworkReveal = isMasterCinema && activeBeat.recipe === 'NETWORK_REVEAL';
  const masterRed = '#d0312d';

  const handleJump = (t: number) => {
    if (!hasAudio) setSimTime(t);
    onSeekTime?.(t);
  };

  const handlePlayToggle = () => {
    if (hasAudio && onToggleAudioPlay) {
      onToggleAudioPlay();
      return;
    }
    if (!simPlaying && simTime >= totalDuration - 0.1) {
      setSimTime(0);
    }
    setSimPlaying((p) => !p);
  };

  const attachedCount = beatImages ? Object.keys(beatImages).length : 0;
  const totalPct = Math.max(0, Math.min(100, (effectiveTime / totalDuration) * 100));

  return (
    <div
      data-testid="live-board-preview"
      className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0e1422]"
    >
      {/* Header + Inline 5-Theme Quick Switcher */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MonitorPlay className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span className="font-display text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {mode === 'setup' ? 'Live Framing & Surface Monitor' : 'Live Evidence-Board Stage'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSelectEngine ? (
            <button
              type="button"
              onClick={() => onSelectEngine(isMasterCinema ? 'quick_board' : 'master_cinema')}
              title="Toggle between Master Cinema (Original Skill Pack) and Quick Board preview"
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold transition-colors ${
                isMasterCinema
                  ? 'border-rose-500/50 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-300'
                  : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-300'
              }`}
            >
              {isMasterCinema ? 'MASTER CINEMA' : 'QUICK BOARD'}
            </button>
          ) : (
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                isMasterCinema
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                  : 'bg-slate-100 text-slate-700 dark:bg-[#131b2c] dark:text-slate-300'
              }`}
            >
              {isMasterCinema ? 'MASTER CINEMA' : 'QUICK BOARD'}
            </span>
          )}

          {onSelectSurface && (
            <div
              role="group"
              aria-label="Quick switch board theme"
              className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 dark:border-slate-700 dark:bg-[#131b2c]"
            >
              {(Object.keys(SURFACE_CONFIG) as SurfaceId[]).map((sid) => {
                const s = SURFACE_CONFIG[sid];
                const active = project.surface === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    aria-label={`Switch theme to ${s.name}`}
                    title={s.name}
                    aria-pressed={active}
                    onClick={() => onSelectSurface(sid)}
                    className={`h-3.5 w-3.5 rounded-full border transition-transform ${
                      active
                        ? 'scale-125 ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-[#131b2c]'
                        : 'border-black/20 opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: s.hex }}
                  />
                );
              })}
            </div>
          )}

          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 tabular-nums dark:bg-[#131b2c] dark:text-slate-300">
            {project.aspect} · {fmt.res}
          </span>
        </div>
      </div>

      {/* Stage Container with Drag-and-Drop Asset Pinning */}
      <div
        onDragOver={(e) => {
          if (!onAttachBeatImage) return;
          e.preventDefault();
          setStageDragOver(true);
        }}
        onDragLeave={() => setStageDragOver(false)}
        onDrop={(e) => {
          if (!onAttachBeatImage) return;
          e.preventDefault();
          setStageDragOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file && file.type.startsWith('image/')) {
            onAttachBeatImage(activeBeat.index, file);
          }
        }}
        className={`rounded-lg border p-2.5 transition-colors ${
          stageDragOver
            ? 'border-blue-500 bg-blue-950/60'
            : 'border-slate-200 bg-slate-950 dark:border-slate-800'
        }`}
      >
        <div
          className={`relative overflow-hidden rounded-md shadow-inner transition-all duration-300 ${stageBoxClass}`}
          style={{
            backgroundColor: surf.hex,
            backgroundImage: `linear-gradient(to right, ${surf.gridHex} 1px, transparent 1px), linear-gradient(to bottom, ${surf.gridHex} 1px, transparent 1px)`,
            backgroundSize: isPortrait ? '24px 24px' : '32px 32px',
          }}
        >
          {/* Theme-Specific Vector Pattern Layer (or Sepia Vintage 2D Silent-Film Layer) */}
          {isVintageScene ? (
            <VintageInsertStage
              beat={activeBeat}
              projectTitle={project.title}
              progress={beatProgress}
              isPortrait={isPortrait}
              isPlaying={isPlaying}
            />
          ) : (
            renderPatternBackdrop(
              surf.pattern,
              surf.gridHex,
              surf.accentHex,
              surf.secondaryAccentHex,
              surf.inkHex,
            )
          )}

          {/* Master Cinema Continuous Evidence-Board Peripheral Cards + Zero-Drift Red Strings */}
          {isMasterCinema && !isVintageScene && !isGlitch && !isPortrait && (
            <div
              data-testid="master-cinema-world-layer"
              className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
              aria-hidden="true"
            >
              {/* Soft board vignette */}
              <div
                className="absolute inset-0"
                style={{ boxShadow: 'inset 0 0 65px rgba(5, 10, 18, 0.55)' }}
              />
              {/* Left peripheral pinned card */}
              <div
                className="absolute top-12 -left-6 h-24 w-28 -rotate-6 rounded border-2 p-1.5 opacity-75 shadow-lg"
                style={{
                  backgroundColor: surf.cardHex,
                  borderColor: 'rgba(234,227,210,0.8)',
                  color: surf.inkHex,
                }}
              >
                <div className="h-12 w-full rounded-xs bg-slate-800/80" />
                <div className="mt-1.5 h-1.5 w-3/4 rounded-xs bg-current opacity-55" />
                <span
                  className="absolute -top-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full"
                  style={{ backgroundColor: masterRed }}
                />
              </div>

              {/* Right peripheral pinned card */}
              <div
                className="absolute top-14 -right-6 h-28 w-28 rotate-6 rounded border-2 p-1.5 opacity-75 shadow-lg"
                style={{
                  backgroundColor: surf.cardHex,
                  borderColor: 'rgba(234,227,210,0.8)',
                  color: surf.inkHex,
                }}
              >
                <div className="space-y-1.5 pt-2">
                  <div className="h-1.5 w-full rounded-xs bg-current opacity-25" />
                  <div className="h-1.5 w-4/5 rounded-xs" style={{ backgroundColor: `${masterRed}88` }} />
                  <div className="h-1.5 w-3/4 rounded-xs bg-current opacity-25" />
                </div>
                <span
                  className="absolute -top-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full"
                  style={{ backgroundColor: masterRed }}
                />
              </div>

              {/* Continuous Red Strings anchoring peripheral cards to center active card */}
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 640 360" preserveAspectRatio="none">
                <path
                  d="M 48 56 Q 150 90 320 82"
                  fill="none"
                  stroke={masterRed}
                  strokeWidth="2.2"
                  opacity="0.82"
                />
                <path
                  d="M 320 82 Q 480 110 594 62"
                  fill="none"
                  stroke={masterRed}
                  strokeWidth="2.2"
                  opacity="0.82"
                />
                {isNetworkReveal && (
                  <path
                    d="M 48 56 Q 320 265 594 62"
                    fill="none"
                    stroke={masterRed}
                    strokeWidth="2"
                    strokeDasharray="6 4"
                    opacity="0.75"
                  />
                )}
              </svg>
            </div>
          )}

          {/* Top HUD: Full Typewriter Tag + SFX Cue Chips + Theme/Beat Badge */}
          <div className="absolute top-2.5 right-2.5 left-2.5 z-20 flex items-center justify-between gap-2">
            <div
              className="max-w-[68%] truncate rounded px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider shadow-sm"
              style={{
                backgroundColor: isBroadsheet ? '#18181b' : 'rgba(10, 15, 29, 0.9)',
                color: '#f8fafc',
                borderLeft: `3px solid ${surf.accentHex}`,
              }}
            >
              {typedLabel}
              <span className="ml-0.5" style={{ color: surf.secondaryAccentHex }}>
                _
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {mode === 'animatic' && (
                <div className="hidden items-center gap-1 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[9px] font-bold sm:flex">
                  <span className={activeBeat.sfxWhoosh ? 'text-sky-300' : 'text-slate-500'}>W</span>
                  <span className={activeBeat.sfxType ? 'text-emerald-300' : 'text-slate-500'}>T</span>
                  <span className={activeBeat.sfxThud ? 'text-rose-400' : 'text-slate-500'}>B</span>
                </div>
              )}
              <span
                className="rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold tabular-nums"
                style={{
                  backgroundColor: isBroadsheet ? 'rgba(24,24,27,0.85)' : 'rgba(0,0,0,0.65)',
                  color: '#f1f5f9',
                }}
              >
                {mode === 'setup' ? surf.name.toUpperCase() : `#${activeBeat.index}/${beats.length}`}
              </span>
            </div>
          </div>

          {/* Center Multi-Layer Evidence Board Stage */}
          {!isVintageScene && (
            <div
              className={`absolute inset-x-3 z-10 flex items-center justify-center transition-transform duration-300 ${
                isBroadsheet ? 'top-13 bottom-16' : 'top-11 bottom-16'
              }`}
              style={{
                transform: isNetworkReveal ? 'scale(0.91)' : undefined,
              }}
            >
              {isGlitch ? (
                <div
                  className="relative w-full max-w-[92%] rounded border-2 bg-[#0b101d]/95 p-4 text-left shadow-2xl transition-transform duration-150"
                  style={{ borderColor: isMasterCinema ? masterRed : surf.accentHex, transform: cameraTransform }}
                >
                  <div
                    className="font-mono text-[9px] font-bold tracking-[0.2em] uppercase"
                    style={{ color: isMasterCinema ? masterRed : surf.accentHex }}
                  >
                    {project.subtitle || 'CLOSING LOCKUP'}
                  </div>
                  <div
                    className={`mt-1.5 font-display font-extrabold leading-tight text-white ${
                      isPortrait ? 'text-sm' : 'text-base sm:text-lg'
                    }`}
                  >
                    {project.title || 'Untitled Documentary'}
                  </div>
                  <div className="mt-2 flex items-center gap-2 font-mono text-[9px] text-slate-400">
                    <span className="h-1.5 w-8 rounded-full" style={{ backgroundColor: isMasterCinema ? masterRed : surf.secondaryAccentHex }} />
                    <span>{fmt.res} · {surf.name}</span>
                  </div>
                </div>
              ) : (
                <div className={`relative w-full ${isMasterCinema && !isPortrait ? 'max-w-[82%]' : 'max-w-[94%]'}`}>
                  {/* Secondary Redacted Sheet Underneath for Layered Depth */}
                  {!isPortrait && (
                    <div
                      className="pointer-events-none absolute -top-2 -right-1.5 h-full w-4/5 rotate-2 rounded border opacity-55 shadow-md"
                      style={{
                        backgroundColor: surf.cardHex,
                        borderColor: surf.cardDark ? surf.secondaryAccentHex : 'rgba(15,23,42,0.2)',
                      }}
                      aria-hidden="true"
                    />
                  )}

                  {/* Main 2-Pane Layered Evidence Card */}
                  <div
                    className="relative grid gap-2.5 rounded-md border-2 p-2.5 shadow-2xl transition-transform duration-150"
                    style={{
                      gridTemplateColumns: isPortrait ? '1fr' : '1.05fr 1.25fr',
                      backgroundColor: surf.cardHex,
                      borderColor: isStamp
                        ? isMasterCinema
                          ? masterRed
                          : surf.accentHex
                        : surf.cardDark
                          ? surf.secondaryAccentHex
                          : 'rgba(15, 23, 42, 0.25)',
                      color: surf.inkHex,
                      transform: isMasterCinema && !isPortrait ? `${cameraTransform} rotate(-1.5deg)` : cameraTransform,
                    }}
                  >
                    {/* Red Push-Pin */}
                    <span
                      className="absolute -top-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full border border-white/70 shadow"
                      style={{ backgroundColor: isMasterCinema ? masterRed : surf.accentHex }}
                      aria-hidden="true"
                    />

                    {/* Left/Top Visual Plate (Custom Image or Procedural SVG Documentary Plate) */}
                    <div className={`relative overflow-hidden rounded ${isPortrait ? 'h-24' : 'h-28 sm:h-32'}`}>
                      {activeBeatImage ? (
                        <>
                          <img
                            src={activeBeatImage.url}
                            alt={`Pinned visual for beat ${activeBeat.index}`}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[8px] font-semibold text-emerald-300">
                            assets/beat_{String(activeBeat.index).padStart(2, '0')}.{activeBeatImage.ext}
                          </span>
                          {onRemoveBeatImage && (
                            <button
                              type="button"
                              aria-label={`Remove image from beat ${activeBeat.index}`}
                              onClick={() => onRemoveBeatImage(activeBeat.index)}
                              className="absolute top-1 right-1 rounded-full bg-black/75 p-0.5 text-white hover:bg-red-600"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </>
                      ) : (
                        <ProceduralRecipePlate
                          recipe={activeBeat.recipe}
                          label={activeBeat.label}
                          beatIndex={activeBeat.index}
                          accentHex={isMasterCinema ? masterRed : surf.accentHex}
                          secondaryHex={surf.secondaryAccentHex}
                          inkHex={surf.inkHex}
                          cardDark={surf.cardDark}
                        />
                      )}
                    </div>

                    {/* Right/Bottom Editorial Dossier Metadata */}
                    <div className="flex min-w-0 flex-col justify-between py-0.5">
                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className="truncate font-mono text-[9px] font-bold tracking-wider uppercase"
                            style={{ color: isMasterCinema ? masterRed : surf.accentHex }}
                          >
                            {activeBeat.recipe.replace(/_/g, ' ')}
                          </span>
                          <span className="shrink-0 font-mono text-[9px] opacity-70 tabular-nums">
                            {activeBeat.t_start.toFixed(1)}s–{activeBeat.t_end.toFixed(1)}s
                          </span>
                        </div>

                        {isMasterCinema && activeBeat.recipe === 'THESIS' ? (
                          <div className="mt-1 space-y-0.5">
                            <div className="font-mono text-[9px] line-through opacity-60" style={{ textDecorationColor: masterRed }}>
                              CONVENTIONAL NARRATIVE
                            </div>
                            <div className={`font-serif font-bold leading-tight ${isPortrait ? 'text-xs' : 'text-sm'}`}>
                              {activeBeat.label}
                              <span style={{ color: masterRed }}>.</span>
                            </div>
                          </div>
                        ) : (
                          <div
                            className={`mt-1 font-display font-extrabold leading-tight ${
                              isPortrait ? 'text-xs' : 'text-sm'
                            }`}
                          >
                            {activeBeat.label}
                          </div>
                        )}

                        <p className="mt-1 line-clamp-2 text-[10px] leading-snug opacity-80">
                          {project.title || activeBeat.note}
                        </p>
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-current/15 pt-1 font-mono text-[8px] opacity-75">
                        <span>
                          {isMasterCinema
                            ? `WORLD CAM · ${(activeBeat.motion || 'zoom_in').replace('_', ' ').toUpperCase()}`
                            : `CAM: ${(activeBeat.motion || 'zoom_in').replace('_', ' ').toUpperCase()}`}
                        </span>
                        {onAttachBeatImage && (
                          <button
                            type="button"
                            onClick={() => assetInputRef.current?.click()}
                            className="font-bold underline hover:opacity-100"
                            style={{ color: isMasterCinema ? masterRed : surf.accentHex }}
                          >
                            {activeBeatImage ? 'Replace Photo' : '+ Pin Photo'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Bottom Word-Highlighted Broadcast Subtitles + Progress Strip */}
          <div className="absolute inset-x-0 bottom-0 z-20 bg-[#080d1a]/92 px-3 py-2 text-slate-100">
            <p className={`line-clamp-2 leading-snug ${isPortrait ? 'text-[10px]' : 'text-xs'}`}>
              {subtitleWords.words.map((w, idx) => (
                <span
                  key={`${idx}-${w}`}
                  className={
                    isPlaying && idx < subtitleWords.highlightedCount
                      ? 'font-semibold text-white'
                      : isPlaying
                        ? 'text-slate-400'
                        : 'text-slate-100'
                  }
                >
                  {w}{' '}
                </span>
              ))}
            </p>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full transition-all duration-100"
                style={{ width: `${totalPct}%`, backgroundColor: surf.accentHex }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Hidden Per-Beat Archival Image Input */}
      {onAttachBeatImage && (
        <input
          ref={assetInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onAttachBeatImage(activeBeat.index, file);
            e.target.value = '';
          }}
        />
      )}

      {/* Telemetry or Animatic Playback & Asset Controls */}
      {mode === 'setup' ? (
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] tabular-nums dark:border-slate-800 dark:bg-[#131b2c]">
          <div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">Runtime</div>
            <div className="font-bold text-slate-900 dark:text-slate-100">{fmtMMSS(totalDuration)}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">Script Target</div>
            <div className="font-bold text-blue-600 dark:text-blue-400">~{pacing.targetWords}w</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">Frames</div>
            <div className="font-bold text-slate-900 dark:text-slate-100">{totalFrames.toLocaleString()}</div>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handlePlayToggle}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    Pause Animatic
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Preview Animatic
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label="Restart animatic preview"
                onClick={() => {
                  if (!hasAudio) setSimPlaying(false);
                  handleJump(0);
                }}
                className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {!hasAudio && (
                <>
                  <button
                    type="button"
                    onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:border-blue-500 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
                  >
                    {speed}x
                  </button>
                  <button
                    type="button"
                    aria-pressed={narrateEnabled}
                    onClick={() => setNarrateEnabled((n) => !n)}
                    title="Speak beat lines aloud during preview using browser Speech Synthesis"
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                      narrateEnabled
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200'
                    }`}
                  >
                    {narrateEnabled ? (
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-3 w-3" aria-hidden="true" />
                    )}
                    Narrate
                  </button>
                </>
              )}
              {onAttachBeatImage && (
                <button
                  type="button"
                  onClick={() => assetInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Pin Beat #{activeBeat.index} Image
                  {attachedCount > 0 && (
                    <span className="rounded bg-emerald-100 px-1 font-mono text-[10px] text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {attachedCount}
                    </span>
                  )}
                </button>
              )}
            </div>
            <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
              {fmtTimecode(effectiveTime)} / {fmtTimecode(totalDuration)}
            </span>
          </div>

          {/* Clickable proportional beat scrub bar */}
          <div className="flex gap-1 overflow-x-auto pb-0.5" role="list" aria-label="Animatic beat scrub bar">
            {beats.map((b) => {
              const span = Math.max(0.4, b.t_end - b.t_start);
              const isActive = activeBeat.id === b.id;
              const hasImg = Boolean(beatImages?.[b.index]);
              return (
                <button
                  key={b.id}
                  type="button"
                  role="listitem"
                  onClick={() => handleJump(b.t_start)}
                  style={{ flexGrow: Math.round(span * 10) }}
                  title={`Beat ${b.index}: ${b.label}${hasImg ? ' (Custom image pinned)' : ''}`}
                  className={`relative h-5 min-w-[24px] overflow-hidden rounded border text-center font-mono text-[10px] font-bold transition-colors ${
                    isActive
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-slate-100 text-slate-600 hover:border-blue-400 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-400'
                  }`}
                >
                  <span
                    className="absolute inset-x-0 top-0 h-0.5"
                    style={{ backgroundColor: RECIPE_ACCENT_DOT[b.recipe] || '#3b82f6' }}
                    aria-hidden="true"
                  />
                  {b.index}
                  {hasImg && (
                    <span
                      className="absolute right-0.5 bottom-0.5 h-1.5 w-1.5 rounded-full bg-emerald-400"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
