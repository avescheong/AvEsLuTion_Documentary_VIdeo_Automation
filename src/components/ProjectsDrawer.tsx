import { Copy, Trash2, X } from 'lucide-react';
import type { DocumentaryProject } from '../types/studio';
import { countWords, fmtMMSS } from '../utils/documentary';

interface ProjectsDrawerProps {
  open: boolean;
  projects: DocumentaryProject[];
  activeProjectId: string;
  onClose: () => void;
  onSelectProject: (id: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

export function ProjectsDrawer({
  open,
  projects,
  activeProjectId,
  onClose,
  onSelectProject,
  onDuplicateProject,
  onDeleteProject,
}: ProjectsDrawerProps) {
  if (!open) return null;

  return (
    <section
      aria-label="Saved documentary drafts"
      className="mb-6 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0e1422]"
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Saved Episode Drafts
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Stored locally in your browser. Switch episodes anytime without losing work.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close drafts panel"
          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">
        {projects.map((proj) => {
          const isCurrent = proj.id === activeProjectId;
          const words = countWords(proj.voScript);
          return (
            <div
              key={proj.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <button
                type="button"
                onClick={() => {
                  onSelectProject(proj.id);
                  onClose();
                }}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`truncate text-sm font-semibold ${
                      isCurrent
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400'
                    }`}
                  >
                    {proj.title || 'Untitled Documentary'}
                  </span>
                  {isCurrent && (
                    <span className="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                      Active
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  <span>{proj.aspect}</span>
                  <span aria-hidden="true">·</span>
                  <span>{fmtMMSS(proj.duration)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{words} words</span>
                  <span aria-hidden="true">·</span>
                  <span>{proj.beats.length} beats</span>
                </div>
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onDuplicateProject(proj.id)}
                  aria-label={`Duplicate ${proj.title || 'Untitled Documentary'}`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Duplicate
                </button>
                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    aria-label={`Delete ${proj.title || 'Untitled Documentary'}`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:border-red-300 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:border-red-800 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
