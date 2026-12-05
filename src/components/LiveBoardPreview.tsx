import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Maximize2,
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
import {
  countWords,
  DEFAULT_VIDEO_SETTINGS,
  evaluatePacing,
  fmtMMSS,
  fmtTimecode,
  getActiveCaptionChunk,
} from '../utils/documentary';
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
  REVEAL_PHOTO: '#38bdf8',
  YEAR_CARD: '#fbbf24',
  NAME_TAG: '#818cf8',
  DOC_FOCUS: '#34d399',
  THESIS: '#a78bfa',
  STAMP: '#fb7185',
  CONNECT: '#22d3ee',
  NETWORK_REVEAL: '#2dd4bf',
  VINTAGE_2D_INSERT: '#fb923c',
  TITLE_GLITCH: '#fb7185',
};

const RECIPE_SHORT: Record<string, string> = {
  REVEAL_PHOTO: 'PHOTO',
  YEAR_CARD: 'YEAR',
  NAME_TAG: 'NAME',
  DOC_FOCUS: 'DOC',
  THESIS: 'THESIS',
  STAMP: 'STAMP',
  CONNECT: 'LINK',
  NETWORK_REVEAL: 'NET',
  VINTAGE_2D_INSERT: '2D FILM',
  TITLE_GLITCH: 'TITLE',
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
        <text x="20" y="318" fill={secondaryHex} fontSize="10" fontFamily="monospace" opacity="0.65">
          INVESTIGATIVE EVIDENCE BOARD · LIVE MONITOR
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
          <div className="h-2.5 w-4/5 rounded-xs" style={{ backgroundColor: `${accentHex}55` }} />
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
      <div className="font-mono text-[8px] text-slate-400">DROP PHOTO TO PIN ASSET</div>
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
            <div className="mt-1.5 font-mono text-[9px] text-[#e2d0ac]/70">{projectTitle}</div>
          </div>
        </div>
      ) : (
        <svg className="h-full w-full" viewBox="0 0 640 360" preserveAspectRatio="none" aria-hidden="true">
          {[60, 120, 180, 240, 300].map((y) => (
            <line key={y} x1="0" y1={y} x2="640" y2={y} stroke="#d6c39e" strokeWidth="1" />
          ))}
          <path d="M-10 262 Q 170 236 330 265 T 650 250" fill="none" stroke="#967c5c" strokeWidth="26" opacity="0.7" />
          <rect x="65" y="74" width="110" height="68" fill="#cdb892" stroke="#58422e" strokeWidth="2.5" />
          <rect x="210" y="74" width="115" height="68" fill="#cdb892" stroke="#58422e" strokeWidth="2.5" />
          <rect x="405" y="74" width="135" height="68" fill="#cdb892" stroke="#58422e" strokeWidth="2.5" />
          <line x1="0" y1="210" x2="640" y2="210" stroke="#34261a" strokeWidth="16" />
          <line x1="0" y1="210" x2="640" y2="210" stroke="#e2d0ac" strokeWidth="10" />
          <line x1="356" y1="210" x2="356" y2="48" stroke="#34261a" strokeWidth="14" />
          <line x1="356" y1="210" x2="356" y2="48" stroke="#e2d0ac" strokeWidth="8" />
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
          <line x1="142" y1="0" x2="144" y2="360" stroke="#58422e" strokeWidth="1" opacity="0.35" />
          <line x1="508" y1="0" x2="506" y2="360" stroke="#f5ebd6" strokeWidth="1" opacity="0.4" />
          <text x="26" y="42" fill="#34261a" fontSize="14" fontFamily="serif" fontWeight="bold">
            12 FPS SILENT-FILM INSERT · {beat.label.slice(0, 26)}
          </text>
        </svg>
      )}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ boxShadow: 'inset 0 0 60px rgba(34, 22, 12, 0.72)' }}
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
  const vs = project.videoSettings || DEFAULT_VIDEO_SETTINGS;
  const totalDuration = Math.max(5, Number(project.duration) || 90);
  const totalFrames = Math.round(totalDuration * vs.fps);
  const wordCount = countWords(project.voScript);
  const pacing = useMemo(
    () => evaluatePacing(wordCount, totalDuration, project.wpm),
    [wordCount, totalDuration, project.wpm],
  );

  const assetInputRef = useRef<HTMLInputElement | null>(null);
  const [stageDragOver, setStageDragOver] = useState(false);
  const [theaterOpen, setTheaterOpen] = useState(false);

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

  const activeBeatIndex = useMemo(() => {
    const idx = beats.findIndex(
      (b, i) =>
        effectiveTime >= b.t_start &&
        (i === beats.length - 1 ? effectiveTime <= b.t_end : effectiveTime < b.t_end),
    );
    return idx >= 0 ? idx : 0;
  }, [beats, effectiveTime]);

  const activeBeat = beats[activeBeatIndex];
  const beatSpan = Math.max(0.4, activeBeat.t_end - activeBeat.t_start);
  const beatProgress = Math.max(0, Math.min(1, (effectiveTime - activeBeat.t_start) / beatSpan));
  const activeBeatImage = beatImages?.[activeBeat.index];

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

  useEffect(() => {
    return () => {
      cancelSfxRef.current?.();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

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

  // Theater modal keyboard shortcuts (Escape, Space, Left/Right arrows)
  useEffect(() => {
    if (!theaterOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTheaterOpen(false);
      } else if (e.key === ' ') {
        e.preventDefault();
        handlePlayToggle();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevIdx = Math.max(0, activeBeatIndex - 1);
        handleJump(beats[prevIdx].t_start);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextIdx = Math.min(beats.length - 1, activeBeatIndex + 1);
        handleJump(beats[nextIdx].t_start);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const fullLabel = activeBeat.label || `BEAT ${activeBeat.index}`;
  const typedLabel = useMemo(() => {
    if (mode === 'setup' || !isPlaying) return fullLabel;
    const elapsedInBeat = Math.max(0, effectiveTime - activeBeat.t_start);
    const revealRatio = Math.min(1, elapsedInBeat / 1.15);
    const chars = Math.max(1, Math.round(fullLabel.length * revealRatio));
    return fullLabel.slice(0, chars);
  }, [mode, isPlaying, fullLabel, effectiveTime, activeBeat.t_start]);

  const isPortrait = project.aspect === '9:16';

  const captionChunk = useMemo(
    () => getActiveCaptionChunk(activeBeat.note || '', isPlaying ? beatProgress : 0, isPortrait),
    [activeBeat.note, isPlaying, beatProgress, isPortrait],
  );

  const motionScaleAmp = vs.motionIntensity === 'subtle' ? 0.03 : vs.motionIntensity === 'kinetic' ? 0.1 : 0.06;
  const motionPanAmp = vs.motionIntensity === 'subtle' ? 5 : vs.motionIntensity === 'kinetic' ? 14 : 8;

  const cameraTransform = useMemo(() => {
    const u = mode === 'setup' && !isPlaying ? 0.35 : beatProgress;
    switch (activeBeat.motion) {
      case 'zoom_in':
        return `scale(${(1 + u * motionScaleAmp).toFixed(3)})`;
      case 'zoom_out':
        return `scale(${(1 + motionScaleAmp - u * motionScaleAmp).toFixed(3)})`;
      case 'pan_left':
        return `translateX(${(motionPanAmp - u * motionPanAmp * 2).toFixed(1)}px)`;
      case 'pan_right':
        return `translateX(${(-motionPanAmp + u * motionPanAmp * 2).toFixed(1)}px)`;
      default:
        return 'none';
    }
  }, [activeBeat.motion, beatProgress, isPlaying, mode, motionPanAmp, motionScaleAmp]);

  const isGlitch = activeBeat.recipe === 'TITLE_GLITCH';
  const isStamp = activeBeat.recipe === 'STAMP';
  const isBroadsheet = surf.pattern === 'broadsheet';
  const isMasterCinema = project.productionEngine === 'master_cinema';
  const isVintageScene =
    isMasterCinema && project.includeVintageInsert && activeBeat.recipe === 'VINTAGE_2D_INSERT';
  const isNetworkReveal = isMasterCinema && activeBeat.recipe === 'NETWORK_REVEAL';
  const activeAccent = vs.accentOverride || (isMasterCinema ? '#d0312d' : surf.accentHex);

  const attachedCount = beatImages ? Object.keys(beatImages).length : 0;
  const totalPct = Math.max(0, Math.min(100, (effectiveTime / totalDuration) * 100));

  const vignetteShadow =
    vs.vignette === 'off'
      ? 'none'
      : vs.vignette === 'deep'
        ? 'inset 0 0 90px rgba(3, 6, 14, 0.85)'
        : 'inset 0 0 60px rgba(5, 10, 18, 0.55)';

  const renderStageCanvas = (inTheater = false) => {
    const boxClass = inTheater
      ? project.aspect === '9:16'
        ? 'aspect-[9/16] h-[68vh] max-h-[620px] w-auto mx-auto'
        : project.aspect === '1:1'
          ? 'aspect-square h-[65vh] max-h-[560px] w-auto mx-auto'
          : 'aspect-video w-full max-w-4xl mx-auto'
      : project.aspect === '9:16'
        ? 'aspect-[9/16] w-full max-w-[235px] mx-auto'
        : project.aspect === '1:1'
          ? 'aspect-square w-full max-w-[320px] mx-auto'
          : 'aspect-video w-full';

    return (
      <div
        className={`relative overflow-hidden rounded-md shadow-inner transition-all duration-300 ${boxClass}`}
        style={{
          backgroundColor: surf.hex,
          backgroundImage: `linear-gradient(to right, ${surf.gridHex} 1px, transparent 1px), linear-gradient(to bottom, ${surf.gridHex} 1px, transparent 1px)`,
          backgroundSize: isPortrait ? '24px 24px' : '32px 32px',
        }}
      >
        {isVintageScene ? (
          <VintageInsertStage
            beat={activeBeat}
            projectTitle={project.title}
            progress={beatProgress}
            isPortrait={isPortrait}
            isPlaying={isPlaying}
          />
        ) : (
          renderPatternBackdrop(surf.pattern, surf.gridHex, activeAccent, surf.secondaryAccentHex, surf.inkHex)
        )}

        {/* Film Grain Overlay from Advanced Settings */}
        {vs.filmGrain !== 'off' && (
          <div
            className={`pointer-events-none absolute inset-0 z-15 ${
              vs.filmGrain === 'heavy' ? 'film-grain-heavy' : 'film-grain-subtle'
            }`}
            aria-hidden="true"
          />
        )}

        {/* Vignette Overlay */}
        {vs.vignette !== 'off' && (
          <div
            className="pointer-events-none absolute inset-0 z-15"
            style={{ boxShadow: vignetteShadow }}
            aria-hidden="true"
          />
        )}

        {/* Master Cinema Continuous Evidence-Board Peripheral Cards + Zero-Drift Red Strings */}
        {isMasterCinema && !isVintageScene && !isGlitch && !isPortrait && (
          <div
            data-testid="master-cinema-world-layer"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
            aria-hidden="true"
          >
            <div
              className="absolute top-12 -left-6 h-24 w-28 rounded border-2 p-1.5 opacity-75 shadow-lg"
              style={{
                backgroundColor: surf.cardHex,
                borderColor: 'rgba(234,227,210,0.8)',
                color: surf.inkHex,
                transform: `rotate(-${Math.max(2, vs.cardTiltDeg + 2)}deg)`,
              }}
            >
              <div className="h-12 w-full rounded-xs bg-slate-800/80" />
              <div className="mt-1.5 h-1.5 w-3/4 rounded-xs bg-current opacity-55" />
              <span
                className="absolute -top-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full"
                style={{ backgroundColor: activeAccent }}
              />
            </div>

            <div
              className="absolute top-14 -right-6 h-28 w-28 rounded border-2 p-1.5 opacity-75 shadow-lg"
              style={{
                backgroundColor: surf.cardHex,
                borderColor: 'rgba(234,227,210,0.8)',
                color: surf.inkHex,
                transform: `rotate(${Math.max(2, vs.cardTiltDeg + 2)}deg)`,
              }}
            >
              <div className="space-y-1.5 pt-2">
                <div className="h-1.5 w-full rounded-xs bg-current opacity-25" />
                <div className="h-1.5 w-4/5 rounded-xs" style={{ backgroundColor: `${activeAccent}88` }} />
                <div className="h-1.5 w-3/4 rounded-xs bg-current opacity-25" />
              </div>
              <span
                className="absolute -top-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full"
                style={{ backgroundColor: activeAccent }}
              />
            </div>

            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 640 360" preserveAspectRatio="none">
              <path d="M 48 56 Q 150 90 320 82" fill="none" stroke={activeAccent} strokeWidth="2.2" opacity="0.82" />
              <path d="M 320 82 Q 480 110 594 62" fill="none" stroke={activeAccent} strokeWidth="2.2" opacity="0.82" />
              {isNetworkReveal && (
                <path
                  d="M 48 56 Q 320 265 594 62"
                  fill="none"
                  stroke={activeAccent}
                  strokeWidth="2"
                  strokeDasharray="6 4"
                  opacity="0.75"
                />
              )}
            </svg>
          </div>
        )}

        {/* Top HUD */}
        <div className="absolute top-2.5 right-2.5 left-2.5 z-20 flex items-center justify-between gap-2">
          <div
            className="max-w-[68%] truncate rounded px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider shadow-sm"
            style={{
              backgroundColor: isBroadsheet ? '#18181b' : 'rgba(10, 15, 29, 0.9)',
              color: '#f8fafc',
              borderLeft: `3px solid ${activeAccent}`,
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
              isBroadsheet ? 'top-11 bottom-14' : 'top-9 bottom-14'
            }`}
            style={{ transform: isNetworkReveal ? 'scale(0.91)' : undefined }}
          >
            {isGlitch ? (
              <div
                className="relative w-full max-w-[92%] rounded border-2 bg-[#0b101d]/95 p-4 text-left shadow-2xl transition-transform duration-150"
                style={{ borderColor: activeAccent, transform: cameraTransform }}
              >
                <div
                  className="font-mono text-[9px] font-bold tracking-[0.2em] uppercase"
                  style={{ color: activeAccent }}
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
                  <span className="h-1.5 w-8 rounded-full" style={{ backgroundColor: activeAccent }} />
                  <span>
                    {fmt.res} · {vs.fps}fps · {surf.name}
                  </span>
                </div>
              </div>
            ) : (
              <div className={`relative w-full ${isMasterCinema && !isPortrait ? 'max-w-[82%]' : 'max-w-[94%]'}`}>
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

                <div
                  className={`relative grid gap-2 rounded-md border-2 shadow-2xl transition-transform duration-150 ${
                    mode === 'setup' && !inTheater ? 'p-2' : 'p-2.5'
                  }`}
                  style={{
                    gridTemplateColumns: isPortrait ? '1fr' : '1.05fr 1.25fr',
                    backgroundColor: surf.cardHex,
                    borderColor: isStamp
                      ? activeAccent
                      : surf.cardDark
                        ? surf.secondaryAccentHex
                        : 'rgba(15, 23, 42, 0.25)',
                    color: surf.inkHex,
                    transform:
                      isMasterCinema && !isPortrait && vs.cardTiltDeg > 0
                        ? `${cameraTransform} rotate(-${(vs.cardTiltDeg * 0.45).toFixed(1)}deg)`
                        : cameraTransform,
                  }}
                >
                  <span
                    className="absolute -top-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full border border-white/70 shadow"
                    style={{ backgroundColor: activeAccent }}
                    aria-hidden="true"
                  />

                  <div
                    className={`relative overflow-hidden rounded ${
                      isPortrait
                        ? 'h-22'
                        : mode === 'setup' && !inTheater
                          ? 'h-24'
                          : 'h-28 sm:h-32'
                    }`}
                  >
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
                        accentHex={activeAccent}
                        secondaryHex={surf.secondaryAccentHex}
                        inkHex={surf.inkHex}
                        cardDark={surf.cardDark}
                      />
                    )}
                  </div>

                  <div className="flex min-w-0 flex-col justify-between py-0.5">
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className="truncate font-mono text-[9px] font-bold tracking-wider uppercase"
                          style={{ color: activeAccent }}
                        >
                          {activeBeat.recipe.replace(/_/g, ' ')}
                        </span>
                        <span className="shrink-0 font-mono text-[9px] opacity-70 tabular-nums">
                          {activeBeat.t_start.toFixed(1)}s–{activeBeat.t_end.toFixed(1)}s
                        </span>
                      </div>

                      {isMasterCinema && activeBeat.recipe === 'THESIS' ? (
                        <div className="mt-1 space-y-0.5">
                          <div
                            className="font-mono text-[9px] line-through opacity-60"
                            style={{ textDecorationColor: activeAccent }}
                          >
                            CONVENTIONAL NARRATIVE
                          </div>
                          <div className={`font-serif font-bold leading-tight ${isPortrait ? 'text-xs' : 'text-sm'}`}>
                            {activeBeat.label}
                            <span style={{ color: activeAccent }}>.</span>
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
                          style={{ color: activeAccent }}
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

        {/* Bottom Zero-Truncation Timed Broadcast Subtitles + Progress Strip */}
        <div className="absolute inset-x-0 bottom-0 z-20 bg-[#080d1a]/92 px-3 py-1.5 text-slate-100">
          <div className="flex items-start justify-between gap-2">
            <p className={`min-w-0 flex-1 leading-snug ${isPortrait ? 'text-[10px]' : 'text-[11px] sm:text-xs'}`}>
              {captionChunk.words.map((w, idx) => (
                <span
                  key={`${captionChunk.chunkIndex}-${idx}-${w}`}
                  className={
                    isPlaying && idx < captionChunk.highlightedCount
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
            {captionChunk.totalChunks > 1 && (
              <span className="mt-0.5 shrink-0 rounded bg-white/10 px-1 py-0.5 font-mono text-[8px] font-semibold text-slate-300 tabular-nums">
                {captionChunk.chunkIndex + 1}/{captionChunk.totalChunks}
              </span>
            )}
          </div>
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full transition-all duration-100"
              style={{ width: `${totalPct}%`, backgroundColor: activeAccent }}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="live-board-preview"
      className="studio-card rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0e1422]"
    >
      {/* Header + Inline 5-Theme Quick Switcher + Theater Button */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MonitorPlay className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span className="font-display text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {mode === 'setup' ? 'Live Framing & Surface Monitor' : 'Live Evidence-Board Stage'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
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
            {project.aspect} · {vs.fps}fps
          </span>

          {mode === 'animatic' && (
            <button
              type="button"
              onClick={() => setTheaterOpen(true)}
              aria-label="Open Fullscreen Cinema Theater"
              title="Fullscreen Cinema Theater (Esc to close)"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
            >
              <Maximize2 className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Theater</span>
            </button>
          )}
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
        {renderStageCanvas(false)}
      </div>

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

      {/* Telemetry or Animatic Playback & Storyboard Filmstrip */}
      {mode === 'setup' ? (
        <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-[#131b2c]">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">Runtime</div>
            <div className="mt-0.5 font-bold text-slate-900 dark:text-slate-100">{fmtMMSS(totalDuration)}</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-[#131b2c]">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">Script Target</div>
            <div className="mt-0.5 font-bold text-blue-600 dark:text-blue-400">~{pacing.targetWords}w</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-[#131b2c]">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">Frames ({vs.fps}fps)</div>
            <div className="mt-0.5 font-bold text-slate-900 dark:text-slate-100">{totalFrames.toLocaleString()}</div>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handlePlayToggle}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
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
                className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {!hasAudio && (
                <>
                  <button
                    type="button"
                    onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:border-blue-500 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
                  >
                    {speed}x
                  </button>
                  <button
                    type="button"
                    aria-pressed={narrateEnabled}
                    onClick={() => setNarrateEnabled((n) => !n)}
                    title="Speak beat lines aloud during preview using browser Speech Synthesis"
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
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
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:bg-[#131b2c] dark:text-slate-200"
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

          {/* Bold Visual Storyboard Filmstrip */}
          <div
            data-testid="storyboard-filmstrip"
            className="flex gap-1.5 overflow-x-auto pb-1"
            role="list"
            aria-label="Animatic beat scrub bar"
          >
            {beats.map((b) => {
              const span = Math.max(0.4, b.t_end - b.t_start);
              const isActive = activeBeat.id === b.id;
              const hasImg = Boolean(beatImages?.[b.index]);
              const isVintageBeat = isMasterCinema && project.includeVintageInsert && b.recipe === 'VINTAGE_2D_INSERT';
              const accent = RECIPE_ACCENT_DOT[b.recipe] || '#3b82f6';

              return (
                <button
                  key={b.id}
                  type="button"
                  role="listitem"
                  onClick={() => handleJump(b.t_start)}
                  style={{ flexGrow: Math.round(span * 10) }}
                  title={`Beat ${b.index}: ${b.label} (${span.toFixed(1)}s)`}
                  className={`group relative flex min-w-[72px] flex-col items-start overflow-hidden rounded-lg border p-1.5 text-left transition-all ${
                    isActive
                      ? 'border-blue-600 bg-blue-50/90 ring-1 ring-blue-600 dark:border-blue-400 dark:bg-blue-950/50 dark:ring-blue-400'
                      : isVintageBeat
                        ? 'border-amber-300 bg-amber-50/60 hover:border-amber-500 dark:border-amber-800/60 dark:bg-amber-950/20'
                        : 'border-slate-200 bg-slate-50/80 hover:border-blue-400 dark:border-slate-800 dark:bg-[#131b2c] dark:hover:border-blue-500'
                  }`}
                >
                  <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: accent }} aria-hidden="true" />
                  <div className="mt-0.5 flex w-full items-center justify-between gap-1 font-mono text-[10px] tabular-nums">
                    <span className="font-bold text-slate-900 dark:text-slate-100">#{b.index}</span>
                    <span className="text-slate-500 dark:text-slate-400">{span.toFixed(1)}s</span>
                  </div>
                  <div className="mt-0.5 flex w-full items-center justify-between gap-1">
                    <span
                      className="truncate rounded px-1 py-0.5 font-mono text-[9px] font-bold"
                      style={{
                        color: isVintageBeat ? '#f59e0b' : accent,
                        backgroundColor: 'rgba(15, 23, 42, 0.08)',
                      }}
                    >
                      {RECIPE_SHORT[b.recipe] || 'BEAT'}
                    </span>
                    {hasImg && (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                        title="Custom photo pinned"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Fullscreen Cinema Theater Lightbox Modal */}
      {theaterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cinema Theater Preview"
          data-testid="cinema-theater-modal"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-black/92 p-4 backdrop-blur-md sm:p-6"
        >
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-white">
              <span className="rounded bg-rose-600 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase">
                {isMasterCinema ? 'Master Cinema' : 'Quick Board'}
              </span>
              <span className="truncate font-display text-sm font-bold sm:text-base">
                {project.title || 'Untitled Documentary'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setTheaterOpen(false)}
              aria-label="Close Theater Preview"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Close (Esc)
            </button>
          </div>

          <div className="my-auto flex w-full items-center justify-center py-3">
            {renderStageCanvas(true)}
          </div>

          <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3 text-slate-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous beat"
                disabled={activeBeatIndex === 0}
                onClick={() => handleJump(beats[Math.max(0, activeBeatIndex - 1)].t_start)}
                className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:border-slate-500 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handlePlayToggle}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Play
                  </>
                )}
              </button>

              <button
                type="button"
                aria-label="Next beat"
                disabled={activeBeatIndex >= beats.length - 1}
                onClick={() => handleJump(beats[Math.min(beats.length - 1, activeBeatIndex + 1)].t_start)}
                className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-200 hover:border-slate-500 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              {/* Animated audio signal meter bars */}
              <div className="hidden items-end gap-0.5 sm:flex" aria-hidden="true">
                {[10, 16, 12, 18, 8].map((h, i) => (
                  <span
                    key={i}
                    className={`w-1 rounded-full transition-all ${
                      isPlaying ? 'animate-pulse bg-blue-400' : 'bg-slate-600'
                    }`}
                    style={{ height: isPlaying ? `${h}px` : '4px' }}
                  />
                ))}
              </div>
              <span className="font-mono text-xs font-semibold text-slate-300 tabular-nums">
                Beat #{activeBeat.index}/{beats.length} · {fmtTimecode(effectiveTime)} / {fmtTimecode(totalDuration)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
