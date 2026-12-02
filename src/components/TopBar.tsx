import { Check, Download } from 'lucide-react';
import type { StepId } from '../types/studio';

interface TopBarProps {
  activeStep: StepId;
  onSelectStep: (step: StepId) => void;
  onDownloadZip: () => void;
  canExport: boolean;
  completedSteps?: Partial<Record<StepId, boolean>>;
}

const NAV_STEPS: Array<{ id: StepId; num: number; label: string }> = [
  { id: 'step1', num: 1, label: 'Format' },
  { id: 'step2', num: 2, label: 'Topic & AI' },
  { id: 'step3', num: 3, label: 'Voice & Stage' },
  { id: 'step4', num: 4, label: 'Export' },
];

export function TopBar({ activeStep, onSelectStep, onDownloadZip, canExport, completedSteps }: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/90 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0b101d]/90">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:gap-5 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectStep('step1')}
          className="flex shrink-0 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <svg
            className="h-7 w-7 shrink-0 rounded-lg shadow-xs"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
          >
            <rect width="28" height="28" rx="7" fill="#0f172a" />
            <path
              d="M7 19.5L13.4 7.5C13.7 6.95 14.48 6.98 14.74 7.55L18.1 14.9C16.2 14.15 13.7 14.35 11.4 15.8L9.5 19.5H7Z"
              fill="#ffffff"
            />
            <path
              d="M12.9 18.6C14.7 16.9 17.5 16.4 21 17.6L19.4 20.5C17.1 19.6 15.0 19.6 12.9 20.5V18.6Z"
              fill="#60a5fa"
            />
          </svg>
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="font-display text-sm font-extrabold tracking-tight text-slate-900 sm:text-base dark:text-white">
              AvEsLuTion
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-widest text-blue-600 uppercase dark:bg-slate-800 dark:text-blue-400">
              STUDIO
            </span>
          </span>
        </button>

        {/* Commercial Connected Stepper Rail */}
        <nav aria-label="Production workflow steps" className="hidden items-center gap-1.5 md:flex">
          {NAV_STEPS.map((step, idx) => {
            const isActive = activeStep === step.id;
            const isDone = Boolean(completedSteps?.[step.id]) && !isActive;
            return (
              <div key={step.id} className="flex items-center gap-1.5">
                {idx > 0 && (
                  <span
                    className="hidden h-px w-3 bg-slate-300 lg:inline-block dark:bg-slate-700"
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  aria-current={isActive ? 'step' : undefined}
                  onClick={() => onSelectStep(step.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/75 ${
                    isActive
                      ? 'border-blue-600 bg-blue-600 text-white shadow-xs dark:border-blue-500 dark:bg-blue-600'
                      : isDone
                        ? 'border-emerald-200 bg-emerald-50/70 text-slate-800 hover:border-emerald-400 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-slate-200'
                        : 'border-slate-200 bg-slate-50/80 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#131b2c] dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <span
                    className={`inline-flex h-4 w-4 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : isDone
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {isDone ? <Check className="h-2.5 w-2.5" aria-hidden="true" /> : step.num}
                  </span>
                  <span>{step.label}</span>
                </button>
              </div>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={!canExport}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:from-blue-700 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/75 sm:gap-2 sm:px-4"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sm:hidden">Bundle</span>
            <span className="hidden sm:inline">Download Bundle</span>
          </button>
        </div>
      </div>
    </header>
  );
}
