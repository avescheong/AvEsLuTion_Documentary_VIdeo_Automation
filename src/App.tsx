import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CURATED_TOPICS } from './data/curatedTopics';
import { ProjectsDrawer } from './components/ProjectsDrawer';
import { Step1Topic } from './components/Step1Topic';
import { Step3VoiceBeats } from './components/Step3VoiceBeats';
import { Step4Export } from './components/Step4Export';
import { TopBar } from './components/TopBar';
import { UtilityBar } from './components/UtilityBar';
import type {
  BeatItem,
  DocumentaryProject,
  GroundingSource,
  StepId,
  TopicOption,
} from './types/studio';
import {
  buildBrief,
  buildBundleManifest,
  createInitialProject,
  rebuildBeatsFromScript,
  recalculateBeatTimings,
  slugify,
} from './utils/documentary';
import { playPaperWhoosh, playTypeClick, playTypewriterBurst } from './utils/sfx';
import { buildZipBlob } from './utils/zip';

const PROJECTS_STORAGE_KEY = 'aveslution_studio_v6_projects';
const ACTIVE_ID_STORAGE_KEY = 'aveslution_studio_v6_active_id';
const PREFS_STORAGE_KEY = 'aveslution_studio_v6_prefs';

function loadSavedProjects(): DocumentaryProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupt storage
  }
  return [createInitialProject()];
}

function loadPrefs(): { onlineMode: boolean; darkTheme: boolean; soundEnabled: boolean } {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        onlineMode: typeof parsed.onlineMode === 'boolean' ? parsed.onlineMode : true,
        darkTheme: typeof parsed.darkTheme === 'boolean' ? parsed.darkTheme : false,
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      };
    }
  } catch {
    // Default preferences
  }
  return { onlineMode: true, darkTheme: false, soundEnabled: true };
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
  const [onlineMode, setOnlineMode] = useState<boolean>(initialPrefs.onlineMode);
  const [darkTheme, setDarkTheme] = useState<boolean>(initialPrefs.darkTheme);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initialPrefs.soundEnabled);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [importDrawerOpen, setImportDrawerOpen] = useState(false);

  const [topics, setTopics] = useState<TopicOption[]>(CURATED_TOPICS);
  const [groundingSources, setGroundingSources] = useState<GroundingSource[]>([]);

  // Per-project in-memory audio buffers (binary audio isn't stored in localStorage)
  const [audioMap, setAudioMap] = useState<Record<string, { bytes: Uint8Array; url: string }>>({});
  const [toastMsg, setToastMsg] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);

  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId) || projects[0];
  }, [projects, activeProjectId]);

  const activeAudio = audioMap[activeProject.id] || null;
  const loadedAudioBytes = activeAudio?.bytes ?? null;

  const manifest = useMemo(
    () => buildBundleManifest(activeProject, loadedAudioBytes),
    [activeProject, loadedAudioBytes],
  );

  const canExport = Boolean(activeProject.title.trim() && activeProject.voScript.trim() && activeProject.beats.length > 0);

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
        JSON.stringify({ onlineMode, darkTheme, soundEnabled }),
      );
    } catch {
      // Ignore
    }
  }, [onlineMode, darkTheme, soundEnabled]);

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

  const handleSelectStep = useCallback(
    (step: StepId) => {
      setActiveStep(step);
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
          surface: topic.surface,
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

  const handleCopyText = useCallback(
    (text: string, message: string) => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(text)
          .then(() => showToast(message))
          .catch(() => {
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
          });
      }
    },
    [showToast],
  );

  const handleDownloadZip = useCallback(() => {
    if (!canExport) {
      showToast('Add a title and narration script before downloading.');
      return;
    }
    const slug = slugify(activeProject.title);
    const blob = buildZipBlob(manifest.map((m) => ({ name: m.name, data: m.data })));
    downloadBlob(blob, `aveslution_${slug}_bundle.zip`);
    playPaperWhoosh(soundEnabled);
    showToast(`Downloaded ${manifest.length}-file render bundle (.zip).`);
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
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    if (activeProject.id === id) {
      setActiveProjectId(remaining[0].id);
    }
    showToast('Deleted episode draft.');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#090d16] dark:text-slate-100">
      <TopBar
        activeStep={activeStep}
        onSelectStep={handleSelectStep}
        onDownloadZip={handleDownloadZip}
        canExport={canExport}
      />

      <main className="mx-auto max-w-6xl px-4 pt-5 pb-16 sm:px-6">
        <UtilityBar
          activeStep={activeStep}
          onSelectStep={handleSelectStep}
          onlineMode={onlineMode}
          onSetOnlineMode={(v) => {
            setOnlineMode(v);
            playPaperWhoosh(soundEnabled);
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
          <Step1Topic
            project={activeProject}
            topics={topics}
            sources={groundingSources}
            onlineMode={onlineMode}
            onUpdateProject={updateActiveProject}
            onSelectTopic={handleSelectTopic}
            onUpdateTitle={(title) => updateActiveProject({ title })}
            onUpdatePremise={(premise) => updateActiveProject({ premise })}
            onLiveTopicsLoaded={(liveTopics, liveSources) => {
              setTopics(liveTopics);
              setGroundingSources(liveSources);
              showToast(`Loaded ${liveTopics.length} live documentary pitches.`);
            }}
            onCopyText={handleCopyText}
            onNextStep={() => handleSelectStep('step2')}
            onJumpToStep3Import={() => {
              setImportDrawerOpen(true);
              handleSelectStep('step2');
            }}
          />
        )}

        {activeStep === 'step2' && (
          <Step3VoiceBeats
            project={activeProject}
            onlineMode={onlineMode}
            soundEnabled={soundEnabled}
            audioUrl={activeAudio?.url ?? null}
            hasAudio={Boolean(loadedAudioBytes)}
            importDrawerOpen={importDrawerOpen}
            onToggleImportDrawer={setImportDrawerOpen}
            onUpdateProject={updateActiveProject}
            onAudioLoaded={(bytes, filename, url, durationSec) => {
              setAudioMap((prev) => ({
                ...prev,
                [activeProject.id]: { bytes, url },
              }));
              updateActiveProject(
                {
                  voFilename: filename,
                  ...(durationSec ? { duration: durationSec } : {}),
                },
                false,
              );
              showToast(`Audio synced: ${filename}`);
            }}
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
            onPrevStep={() => handleSelectStep('step1')}
            onNextStep={() => handleSelectStep('step3')}
          />
        )}

        {activeStep === 'step3' && (
          <Step4Export
            project={activeProject}
            manifest={manifest}
            hasAudio={Boolean(loadedAudioBytes)}
            onDownloadZip={handleDownloadZip}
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
          className="fixed right-5 bottom-5 z-50 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg dark:border-blue-500/50 dark:bg-blue-950"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
