import { FolderOpen, Moon, Plus, SlidersHorizontal, Sun, Volume2, VolumeX, Zap } from 'lucide-react';
import type { StepId, StudioMode } from '../types/studio';

interface UtilityBarProps {
  activeStep: StepId;
  onSelectStep: (step: StepId) => void;
  studioMode: StudioMode;
  onSetStudioMode: (mode: StudioMode) => void;
  darkTheme: boolean;
  onSetDarkTheme: (dark: boolean) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  projectCount: number;
  onToggleProjects: () => void;
  onCreateNewProject: () => void;
}

const MOBILE_STEPS: Array<{ id: StepId; short: string }> = [
  { id: 'step1', short: '1. Format' },
  { id: 'step2', short: '2. Topic' },
  { id: 'step3', short: '3. Voice' },
  { id: 'step4', short: '4. Export' },
];

export function UtilityBar({
  activeStep,
  onSelectStep,
  studioMode,
  onSetStudioMode,
  darkTheme,
  onSetDarkTheme,
  soundEnabled,
  onToggleSound,
  projectCount,
  onToggleProjects,
  onCreateNewProject,
}: UtilityBarProps) {
  return (
    <div className="mb-5 space-y-2.5">
      {/* Mobile step switcher (hidden on md+ where top bar stepper shows) */}
      <nav
        aria-label="Mobile workflow steps"
        className="grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs md:hidden dark:border-slate-800 dark:bg-[#0e1422]"
      >
        {MOBILE_STEPS.map((s) => {
          const active = activeStep === s.id;
          return (
            <button
              key={s.id}
              type="button"
              aria-current={active ? 'step' : undefined}
              onClick={() => onSelectStep(s.id)}
              className={`rounded-lg px-1 py-2 text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/75 sm:px-2 sm:text-xs ${
                active
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {s.short}
            </button>
          );
        })}
      </nav>

      {/* Compact Commercial Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-white/80 px-3 py-2 backdrop-blur-sm dark:border-slate-800/80 dark:bg-[#0e1422]/80">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleProjects}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-200 dark:hover:border-slate-700"
          >
            <FolderOpen className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            Drafts ({projectCount})
          </button>
          <button
            type="button"
            onClick={onCreateNewProject}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-200 dark:hover:border-slate-700"
          >
            <Plus className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            New Episode
          </button>
          <button
            type="button"
            aria-pressed={soundEnabled}
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute UI & preview SFX' : 'Enable UI & preview SFX'}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-white dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-200"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>{soundEnabled ? 'SFX' : 'Muted'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Basic vs Advanced Workflow Mode Switch */}
          <div
            role="group"
            aria-label="Studio workflow mode"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-[#131b2c]"
          >
            <button
              type="button"
              aria-pressed={studioMode === 'simple'}
              onClick={() => onSetStudioMode('simple')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                studioMode === 'simple'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Zap className="h-3 w-3 text-amber-500" aria-hidden="true" />
              Basic
            </button>
            <button
              type="button"
              aria-pressed={studioMode === 'advanced'}
              onClick={() => onSetStudioMode('advanced')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/75 ${
                studioMode === 'advanced'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              Advanced
            </button>
          </div>

          {/* Light vs Dark Theme Switch */}
          <div
            role="group"
            aria-label="Studio color theme"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-[#131b2c]"
          >
            <button
              type="button"
              aria-pressed={!darkTheme}
              onClick={() => onSetDarkTheme(false)}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                !darkTheme
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Sun className="h-3 w-3" aria-hidden="true" />
              Light
            </button>
            <button
              type="button"
              aria-pressed={darkTheme}
              onClick={() => onSetDarkTheme(true)}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                darkTheme
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Moon className="h-3 w-3" aria-hidden="true" />
              Dark
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
