import { FolderOpen, Moon, Plus, Sun, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import type { StepId } from '../types/studio';

interface UtilityBarProps {
  activeStep: StepId;
  onSelectStep: (step: StepId) => void;
  onlineMode: boolean;
  onSetOnlineMode: (online: boolean) => void;
  darkTheme: boolean;
  onSetDarkTheme: (dark: boolean) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  projectCount: number;
  onToggleProjects: () => void;
  onCreateNewProject: () => void;
}

const MOBILE_STEPS: Array<{ id: StepId; short: string }> = [
  { id: 'step1', short: '1. Setup' },
  { id: 'step2', short: '2. Voice' },
  { id: 'step3', short: '3. Export' },
];

export function UtilityBar({
  activeStep,
  onSelectStep,
  onlineMode,
  onSetOnlineMode,
  darkTheme,
  onSetDarkTheme,
  soundEnabled,
  onToggleSound,
  projectCount,
  onToggleProjects,
  onCreateNewProject,
}: UtilityBarProps) {
  return (
    <div className="mb-6 space-y-3">
      {/* Mobile step switcher (hidden on md+ where top bar nav shows) */}
      <nav
        aria-label="Mobile workflow steps"
        className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-white p-1 md:hidden dark:border-slate-800 dark:bg-[#0e1422]"
      >
        {MOBILE_STEPS.map((s) => {
          const active = activeStep === s.id;
          return (
            <button
              key={s.id}
              type="button"
              aria-current={active ? 'step' : undefined}
              onClick={() => onSelectStep(s.id)}
              className={`rounded-md px-2 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {s.short}
            </button>
          );
        })}
      </nav>

      {/* Workspace utility controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleProjects}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0e1422] dark:text-slate-200 dark:hover:border-slate-700"
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Drafts ({projectCount})
          </button>
          <button
            type="button"
            onClick={onCreateNewProject}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0e1422] dark:text-slate-200 dark:hover:border-slate-700"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Episode
          </button>
          <button
            type="button"
            aria-pressed={soundEnabled}
            onClick={onToggleSound}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0e1422] dark:text-slate-200 dark:hover:border-slate-700"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            {soundEnabled ? 'SFX On' : 'SFX Off'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Studio connectivity mode"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-[#131b2c]"
          >
            <button
              type="button"
              aria-pressed={onlineMode}
              onClick={() => onSetOnlineMode(true)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                onlineMode
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Wifi className="h-3 w-3" aria-hidden="true" />
              Online
            </button>
            <button
              type="button"
              aria-pressed={!onlineMode}
              onClick={() => onSetOnlineMode(false)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                !onlineMode
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <WifiOff className="h-3 w-3" aria-hidden="true" />
              Offline
            </button>
          </div>

          <div
            role="group"
            aria-label="Studio color theme"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-[#131b2c]"
          >
            <button
              type="button"
              aria-pressed={!darkTheme}
              onClick={() => onSetDarkTheme(false)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                !darkTheme
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Sun className="h-3 w-3" aria-hidden="true" />
              White
            </button>
            <button
              type="button"
              aria-pressed={darkTheme}
              onClick={() => onSetDarkTheme(true)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                darkTheme
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Moon className="h-3 w-3" aria-hidden="true" />
              Black
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
