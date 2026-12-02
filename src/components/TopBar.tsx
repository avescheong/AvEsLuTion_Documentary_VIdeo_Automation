import { Check, Download } from 'lucide-react';
import type { StepId } from '../types/studio';

interface TopBarProps {
  activeStep: StepId;
  onSelectStep: (step: StepId) => void;
  onDownloadZip: () => void;
  canExport: boolean;
  completedSteps?: Partial<Record<StepId, boolean>>;
}

const NAV_STEPS: Array<{ id: StepId; label: string }> = [
  { id: 'step1', label: '1. Format' },
  { id: 'step2', label: '2. Topic & AI Pack' },
  { id: 'step3', label: '3. Voice & Beats' },
  { id: 'step4', label: '4. Export' },
];

export function TopBar({ activeStep, onSelectStep, onDownloadZip, canExport, completedSteps }: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#0e1422]/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:gap-6 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectStep('step1')}
          className="flex min-w-0 items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:gap-2.5 lg:shrink-0"
        >
          <svg
            className="h-7 w-7 shrink-0 rounded-md"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
          >
            <rect width="28" height="28" rx="6" fill="#0f172a" />
            <path
              d="M7 19.5L13.4 7.5C13.7 6.95 14.48 6.98 14.74 7.55L18.1 14.9C16.2 14.15 13.7 14.35 11.4 15.8L9.5 19.5H7Z"
              fill="#ffffff"
            />
            <path
              d="M12.9 18.6C14.7 16.9 17.5 16.4 21 17.6L19.4 20.5C17.1 19.6 15.0 19.6 12.9 20.5V18.6Z"
              fill="#60a5fa"
            />
          </svg>
          <span className="truncate font-display text-sm font-bold tracking-tight text-slate-900 sm:text-base dark:text-slate-100">
            AvEsLuTion Documentary Studio
          </span>
        </button>

        <nav aria-label="Production workflow steps" className="hidden items-center gap-5 md:flex">
          {NAV_STEPS.map((step) => {
            const isActive = activeStep === step.id;
            const isDone = Boolean(completedSteps?.[step.id]) && !isActive;
            return (
              <button
                key={step.id}
                type="button"
                aria-current={isActive ? 'step' : undefined}
                onClick={() => onSelectStep(step.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'border-blue-600 text-slate-900 dark:border-blue-400 dark:text-white'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-100'
                }`}
              >
                {isDone && (
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                    <Check className="h-2.5 w-2.5" aria-hidden="true" />
                  </span>
                )}
                <span>{step.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={!canExport}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:gap-2 sm:px-4"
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
