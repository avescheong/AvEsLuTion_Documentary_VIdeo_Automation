import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { CURATED_TOPICS } from './data/curatedTopics';
import { ProjectsDrawer } from './components/ProjectsDrawer';
import { Step1Format } from './components/Step1Format';
import { Step2Topic } from './components/Step2Topic';
import { Step3VoiceBeats } from './components/Step3VoiceBeats';
import { Step4Export } from './components/Step4Export';
import { TopBar } from './components/TopBar';
import { UtilityBar } from './components/UtilityBar';
import type {
  BeatImageAsset,
  BeatItem,
  DocumentaryProject,
  GroundingSource,
  StepId,
  StudioMode,
  TopicOption,
} from './types/studio';
import {
  alignBeatsToPauseTimestamps,
  buildBrief,
  buildBundleManifest,
  createInitialProject,
  DEFAULT_VIDEO_SETTINGS,
  rebuildBeatsFromScript,
  recalculateBeatTimings,
  slugify,
} from './utils/documentary';
import { playPaperWhoosh, playTypeClick, playTypewriterBurst } from './utils/sfx';
import { buildZipBlob } from './utils/zip';

const PROJECTS_STORAGE_KEY = 'aveslution_studio_v6_projects';
const ACTIVE_ID_STORAGE_KEY = 'aveslution_studio_v6_active_id';
const PREFS_STORAGE_KEY = 'aveslution_studio_v6_prefs';
const TOPICS_STORAGE_KEY = 'aveslution_studio_v6_topics';

function loadSavedProjects(): DocumentaryProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((proj: DocumentaryProject) => ({
          ...proj,
          autoBeatsForGemini: typeof proj.autoBeatsForGemini === 'boolean' ? proj.autoBeatsForGemini : true,
          productionEngine: proj.productionEngine === 'quick_board' ? 'quick_board' : 'master_cinema',
          includeVintageInsert: typeof proj.includeVintageInsert === 'boolean' ? proj.includeVintageInsert : true,
          videoSettings: { ...DEFAULT_VIDEO_SETTINGS, ...(proj.videoSettings || {}) },
        }));
      }
    }
  } catch {
    // Ignore corrupt storage
  }
  return [createInitialProject()];
}

function loadPrefs(): { studioMode: StudioMode; darkTheme: boolean; soundEnabled: boolean } {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        studioMode: parsed.studioMode === 'advanced' ? 'advanced' : 'simple',
        darkTheme: typeof parsed.darkTheme === 'boolean' ? parsed.darkTheme : false,
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      };
    }
  } catch {
    // Default preferences
  }
  return { studioMode: 'simple', darkTheme: false, soundEnabled: true };
}

function loadSavedTopics(): { topics: TopicOption[]; source: 'curated' | 'imported' | 'live' } {
  try {
    const raw = localStorage.getItem(TOPICS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.topics) && parsed.topics.length > 0) {
        const source =
          parsed.source === 'imported' || parsed.source === 'live' ? parsed.source : 'curated';
        return { topics: parsed.topics, source };
      }
    }
  } catch {
    // Ignore corrupt storage
  }
  return { topics: CURATED_TOPICS, source: 'curated' };
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function App() {
  const initialPrefs = useMemo(loadPrefs, []);
  const initialTopics = useMemo(loadSavedTopics, []);

  const [projects, setProjects] = useState<DocumentaryProject[]>(loadSavedProjects);
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_ID_STORAGE_KEY);
      if (saved) return saved;
    } catch {
      // Ignore
    }
    return '';
  });

  const [activeStep, setActiveStep] = useState<StepId>('step1');
  const [visitedSteps, setVisitedSteps] = useState<StepId[]>(['step1']);
  const [studioMode, setStudioMode] = useState<StudioMode>(initialPrefs.studioMode);
  const [darkTheme, setDarkTheme] = useState<boolean>(initialPrefs.darkTheme);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initialPrefs.soundEnabled);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [topics, setTopics] = useState<TopicOption[]>(initialTopics.topics);
  const [topicsSource, setTopicsSource] = useState<'curated' | 'imported' | 'live'>(initialTopics.source);
  const [groundingSources, setGroundingSources] = useState<GroundingSource[]>([]);

  // Per-project in-memory audio buffers & beat image assets (binary data isn't stored in localStorage)
  const [audioMap, setAudioMap] = useState<Record<string, { bytes: Uint8Array; url: string }>>({});
  const [beatImagesMap, setBeatImagesMap] = useState<Record<string, Record<number, BeatImageAsset>>>({});
  const [toastMsg, setToastMsg] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);

  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) || projects[0];
  }, [projects, activeProjectId]);

  const activeAudio = audioMap[activeProject.id] || null;
  const loadedAudioBytes = activeAudio?.bytes ?? null;
  const activeBeatImages = beatImagesMap[activeProject.id] || {};

  const manifest = useMemo(
    () => buildBundleManifest(activeProject, loadedAudioBytes, activeBeatImages),
    [activeProject, loadedAudioBytes, activeBeatImages],
  );

  const canExport = Boolean(activeProject.title.trim() && activeProject.voScript.trim() && activeProject.beats.length > 0);

  const completedSteps = useMemo<Partial<Record<StepId, boolean>>>(
    () => ({
      step1: visitedSteps.includes('step2') || activeStep !== 'step1',
      step2: visitedSteps.includes('step2') && activeStep !== 'step2' && Boolean(activeProject.title.trim()),
      step3: visitedSteps.includes('step3') && activeStep !== 'step3' && Boolean(activeProject.voScript.trim()),
      step4: visitedSteps.includes('step4') && canExport,
    }),
    [activeProject.title, activeProject.voScript, activeStep, canExport, visitedSteps],
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 2800);
  }, []);

  // Sync dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkTheme);
  }, [darkTheme]);

  // Persist projects & preferences
  useEffect(() => {
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
      localStorage.setItem(ACTIVE_ID_STORAGE_KEY, activeProject.id);
    } catch {
      // Quota exceeded or disabled storage
    }
  }, [projects, activeProject.id]);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ studioMode, darkTheme, soundEnabled }),
      );
    } catch {
      // Ignore
    }
  }, [studioMode, darkTheme, soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(
        TOPICS_STORAGE_KEY,
        JSON.stringify({ topics, source: topicsSource }),
      );
    } catch {
      // Ignore
    }
  }, [topics, topicsSource]);

  // Subtle typewriter sound on text inputs
  useEffect(() => {
    let lastTs = 0;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!soundEnabled) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if ((target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') && e.key.length === 1) {
        const now = performance.now();
        if (now - lastTs > 32) {
          playTypeClick(true, 0.08);
          lastTs = now;
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [soundEnabled]);

  const updateActiveProject = useCallback(
    (patch: Partial<DocumentaryProject>, shouldRebuildBeats = false) => {
      setProjects((prev) =>
        prev.map((proj) => {
          if (proj.id !== activeProject.id) return proj;
          const next: DocumentaryProject = {
            ...proj,
            ...patch,
            updatedAt: new Date().toISOString(),
          };
          if (shouldRebuildBeats) {
            next.beats = rebuildBeatsFromScript(next.voScript, next.title, next.duration, proj.beats);
          } else if (patch.duration !== undefined && patch.beats === undefined) {
            next.beats = recalculateBeatTimings(next.beats, next.duration);
          }
          return next;
        }),
      );
    },
    [activeProject.id],
  );

  // Enforce Master Cinema (14-file skill pack) whenever Basic mode is active
  useEffect(() => {
    if (studioMode === 'simple' && activeProject.productionEngine !== 'master_cinema') {
      updateActiveProject({ productionEngine: 'master_cinema' });
    }
  }, [studioMode, activeProject.id, activeProject.productionEngine, updateActiveProject]);

  const handleSelectStep = useCallback(
    (step: StepId) => {
      setActiveStep(step);
      setVisitedSteps((prev) => (prev.includes(step) ? prev : [...prev, step]));
      playPaperWhoosh(soundEnabled);
    },
    [soundEnabled],
  );

  const handleSelectTopic = useCallback(
    (topic: TopicOption, replaceScript: boolean) => {
      const nextScript = replaceScript
        ? topic.starterScript || `${topic.title}. ${topic.premise}`
        : activeProject.voScript;
      updateActiveProject(
        {
          title: topic.title,
          subtitle: topic.subtitle,
          category: topic.category,
          premise: topic.premise,
          voScript: nextScript,
          scriptManuallyEdited: replaceScript ? false : activeProject.scriptManuallyEdited,
        },
        true,
      );
      playTypewriterBurst(soundEnabled, Math.min(12, topic.title.length), { withBell: true });
      showToast(`Selected: ${topic.title.slice(0, 40)}`);
    },
    [activeProject.scriptManuallyEdited, activeProject.voScript, soundEnabled, showToast, updateActiveProject],
  );

  const handleAttachBeatImage = useCallback(
    (beatIndex: number, file: File) => {
      const extMatch = file.name.toLowerCase().match(/\.(png|jpe?g|webp)$/);
      const ext = extMatch ? extMatch[1].replace('jpeg', 'jpg') : 'png';
      const url = URL.createObjectURL(file);
      file
        .arrayBuffer()
        .then((buf) => {
          const bytes = new Uint8Array(buf);
          setBeatImagesMap((prev) => {
            const projMap = prev[activeProject.id] || {};
            const old = projMap[beatIndex];
            if (old?.url) URL.revokeObjectURL(old.url);
            return {
              ...prev,
              [activeProject.id]: {
                ...projMap,
                [beatIndex]: { beatIndex, filename: file.name, ext, bytes, url },
              },
            };
          });
          showToast(`Pinned ${file.name} to Beat #${beatIndex} (included in Export ZIP).`);
        })
        .catch(() => {
          URL.revokeObjectURL(url);
          showToast('Could not read image file.');
        });
    },
    [activeProject.id, showToast],
  );

  const handleRemoveBeatImage = useCallback(
    (beatIndex: number) => {
      setBeatImagesMap((prev) => {
        const projMap = prev[activeProject.id];
        if (!projMap || !projMap[beatIndex]) return prev;
        URL.revokeObjectURL(projMap[beatIndex].url);
        const nextProjMap = { ...projMap };
        delete nextProjMap[beatIndex];
        return { ...prev, [activeProject.id]: nextProjMap };
      });
      showToast(`Removed pinned image from Beat #${beatIndex}.`);
    },
    [activeProject.id, showToast],
  );

  const handleCopyText = useCallback(
    (text: string, message: string) => {
      const fallbackCopy = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          showToast(message);
        } catch {
          showToast('Could not access clipboard.');
        }
        document.body.removeChild(ta);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(message)).catch(fallbackCopy);
      } else {
        fallbackCopy();
      }
    },
    [showToast],
  );

  const handleDownloadZip = useCallback(() => {
    if (!canExport) {
      showToast('Select a topic and narration script before downloading.');
      return;
    }
    const slug = slugify(activeProject.title);
    const blob = buildZipBlob(manifest.map((m) => ({ name: m.name, data: m.data })));
    downloadBlob(blob, `aveslution_${slug}_bundle.zip`);
    playPaperWhoosh(soundEnabled);
    showToast(`Downloaded ${manifest.length}-file render bundle (.zip).`);
  }, [activeProject.title, canExport, manifest, showToast, soundEnabled]);

  const handleDownloadAndCopyPrompt = useCallback(() => {
    if (!canExport) {
      showToast('Select a topic and narration script before exporting.');
      return;
    }
    const slug = slugify(activeProject.title);
    const blob = buildZipBlob(manifest.map((m) => ({ name: m.name, data: m.data })));
    downloadBlob(blob, `aveslution_${slug}_bundle.zip`);
    playPaperWhoosh(soundEnabled);

    const promptEntry = manifest.find((m) => m.name === 'gemini_webchat_prompt.txt');
    const promptText = typeof promptEntry?.data === 'string' ? promptEntry.data : '';
    if (promptText && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(promptText).catch(() => {});
    }
    showToast(`Downloaded ${manifest.length}-file ZIP & copied Gemini prompt.`);
  }, [activeProject.title, canExport, manifest, showToast, soundEnabled]);

  const handleDownloadJsonOnly = useCallback(() => {
    const slug = slugify(activeProject.title);
    const blob = new Blob([JSON.stringify(buildBrief(activeProject), null, 2)], {
      type: 'application/json',
    });
    downloadBlob(blob, `aveslution_${slug}_brief.json`);
    showToast('Downloaded single brief .json.');
  }, [activeProject, showToast]);

  const handleCreateNewProject = () => {
    const id = `proj-${Date.now()}`;
    const blank: DocumentaryProject = {
      id,
      updatedAt: new Date().toISOString(),
      title: 'Untitled Documentary Episode',
      subtitle: 'NEW INVESTIGATION',
      category: 'recent_news',
      aspect: '16:9',
      duration: 90,
      wpm: 140,
      surface: 'paper_press',
      premise: '',
      voFilename: 'vo.mp3',
      voScript: '',
      beats: [],
      scriptManuallyEdited: false,
      autoBeatsForGemini: true,
      productionEngine: 'master_cinema',
      includeVintageInsert: true,
      videoSettings: { ...DEFAULT_VIDEO_SETTINGS },
    };
    setProjects((prev) => [blank, ...prev]);
    setActiveProjectId(id);
    setActiveStep('step1');
    setDrawerOpen(false);
    showToast('Created new episode draft.');
  };

  const handleDuplicateProject = (id: string) => {
    const src = projects.find((p) => p.id === id);
    if (!src) return;
    const copyId = `proj-${Date.now()}`;
    const dup: DocumentaryProject = {
      ...src,
      id: copyId,
      title: `${src.title} (Copy)`,
      updatedAt: new Date().toISOString(),
      beats: src.beats.map((b, idx) => ({ ...b, id: `${copyId}-b-${idx + 1}` })),
    };
    setProjects((prev) => [dup, ...prev]);
    setActiveProjectId(copyId);
    showToast('Duplicated episode draft.');
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) return;
    setAudioMap((prev) => {
      const entry = prev[id];
      if (entry?.url) URL.revokeObjectURL(entry.url);
      if (!entry) return prev;
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    setBeatImagesMap((prev) => {
      const projAssets = prev[id];
      if (!projAssets) return prev;
      for (const asset of Object.values(projAssets)) {
        if (asset.url) URL.revokeObjectURL(asset.url);
      }
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    if (activeProject.id === id) {
      setActiveProjectId(remaining[0].id);
    }
    showToast('Deleted episode draft.');
  };

  return (
    <div className="min-h-screen studio-backdrop text-slate-900 dark:text-slate-100">
      <TopBar
        activeStep={activeStep}
        onSelectStep={handleSelectStep}
        onDownloadZip={handleDownloadZip}
        canExport={canExport}
        completedSteps={completedSteps}
      />

      <main className="mx-auto max-w-6xl px-4 pt-5 pb-16 sm:px-6">
        <UtilityBar
          activeStep={activeStep}
          onSelectStep={handleSelectStep}
          studioMode={studioMode}
          onSetStudioMode={(mode) => {
            setStudioMode(mode);
            playPaperWhoosh(soundEnabled);
            showToast(
              mode === 'simple'
                ? 'Switched to Basic Mode (Master Cinema 14-file active).'
                : 'Switched to Advanced Director Mode.',
            );
          }}
          darkTheme={darkTheme}
          onSetDarkTheme={(v) => {
            setDarkTheme(v);
            playTypeClick(soundEnabled, 0.08);
          }}
          soundEnabled={soundEnabled}
          onToggleSound={() => {
            const next = !soundEnabled;
            setSoundEnabled(next);
            if (next) playTypeClick(true, 0.12);
          }}
          projectCount={projects.length}
          onToggleProjects={() => setDrawerOpen((o) => !o)}
          onCreateNewProject={handleCreateNewProject}
        />

        <ProjectsDrawer
          open={drawerOpen}
          projects={projects}
          activeProjectId={activeProject.id}
          onClose={() => setDrawerOpen(false)}
          onSelectProject={(id) => {
            setActiveProjectId(id);
            showToast('Switched active episode draft.');
          }}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
        />

        {activeStep === 'step1' && (
          <Step1Format
            project={activeProject}
            studioMode={studioMode}
            hasAudio={Boolean(loadedAudioBytes)}
            onUpdateProject={updateActiveProject}
            onNextStep={() => handleSelectStep('step2')}
          />
        )}

        {activeStep === 'step2' && (
          <Step2Topic
            project={activeProject}
            studioMode={studioMode}
            topics={topics}
            topicsSource={topicsSource}
            sources={groundingSources}
            onUpdateProject={updateActiveProject}
            onSelectTopic={handleSelectTopic}
            onImportTopicsPack={(nextTopics, source, nextSources) => {
              setTopics(nextTopics);
              setTopicsSource(source);
              setGroundingSources(nextSources || []);
              showToast(`Loaded ${nextTopics.length} topics into Local Topic Selection.`);
            }}
            onResetTopicsLibrary={() => {
              setTopics(CURATED_TOPICS);
              setTopicsSource('curated');
              setGroundingSources([]);
              showToast('Restored built-in curated topic library.');
            }}
            onCopyText={handleCopyText}
            onGotoFormat={() => handleSelectStep('step1')}
            onPrevStep={() => handleSelectStep('step1')}
            onNextStep={() => handleSelectStep('step3')}
          />
        )}

        {activeStep === 'step3' && (
          <Step3VoiceBeats
            project={activeProject}
            studioMode={studioMode}
            soundEnabled={soundEnabled}
            audioUrl={activeAudio?.url ?? null}
            hasAudio={Boolean(loadedAudioBytes)}
            beatImages={activeBeatImages}
            onUpdateProject={updateActiveProject}
            onAudioLoaded={(bytes, filename, url, durationSec, pauseEnds) => {
              setAudioMap((prev) => {
                const old = prev[activeProject.id];
                if (old?.url && old.url !== url) URL.revokeObjectURL(old.url);
                return {
                  ...prev,
                  [activeProject.id]: { bytes, url },
                };
              });
              const alignedBeats =
                durationSec && activeProject.beats.length > 0
                  ? alignBeatsToPauseTimestamps(activeProject.beats, pauseEnds || [], durationSec)
                  : undefined;
              updateActiveProject(
                {
                  voFilename: filename,
                  ...(durationSec ? { duration: durationSec } : {}),
                  ...(alignedBeats ? { beats: alignedBeats } : {}),
                },
                false,
              );
              showToast(
                pauseEnds && pauseEnds.length > 0
                  ? `Audio synced & snapped to ${pauseEnds.length} speech pauses: ${filename}`
                  : `Audio synced: ${filename}`,
              );
            }}
            onAttachBeatImage={handleAttachBeatImage}
            onRemoveBeatImage={handleRemoveBeatImage}
            onUpdateBeats={(beats: BeatItem[]) => updateActiveProject({ beats }, false)}
            onResetBeats={() => {
              const fresh = rebuildBeatsFromScript(
                activeProject.voScript,
                activeProject.title,
                activeProject.duration,
              );
              updateActiveProject({ beats: fresh }, false);
              showToast('Reset beats to syllable-weighted auto-timing.');
            }}
            onUnpackVo={(patch, msg) => {
              const hasImportedBeats = Boolean(patch.beats && patch.beats.length > 0);
              updateActiveProject(patch, !hasImportedBeats);
              if (patch.title) {
                playTypewriterBurst(soundEnabled, Math.min(12, patch.title.length), { withBell: true });
              }
              showToast(msg);
            }}
            onCopyText={handleCopyText}
            onPrevStep={() => handleSelectStep('step2')}
            onNextStep={() => handleSelectStep('step4')}
          />
        )}

        {activeStep === 'step4' && (
          <Step4Export
            project={activeProject}
            studioMode={studioMode}
            manifest={manifest}
            hasAudio={Boolean(loadedAudioBytes)}
            soundEnabled={soundEnabled}
            beatImages={activeBeatImages}
            onUpdateSurface={(surface) => updateActiveProject({ surface })}
            onUpdateEngine={(productionEngine) => updateActiveProject({ productionEngine })}
            onAttachBeatImage={handleAttachBeatImage}
            onRemoveBeatImage={handleRemoveBeatImage}
            onDownloadZip={handleDownloadZip}
            onDownloadAndCopyPrompt={handleDownloadAndCopyPrompt}
            onDownloadJsonOnly={handleDownloadJsonOnly}
            onCopyText={handleCopyText}
            onGotoStep={handleSelectStep}
          />
        )}
      </main>

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
        >
          <div className="flex max-w-md items-center gap-2 rounded-full border border-slate-700/90 bg-slate-900/95 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md dark:border-blue-500/40 dark:bg-[#0f172a]/95">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span className="truncate">{toastMsg}</span>
          </div>
        </div>
      )}
    </div>
  );
}
