import {
  FileCode2,
  FolderOpen,
  Layers,
  Lock,
  PauseCircle,
  PlayCircle,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { WORKFLOW_TEMPLATES } from '../data/templates.js';
import { ACTION_META } from '../engine/actions.js';
import { MAX_WORKFLOWS } from '../limits.js';

export default function Sidebar({
  workflows,
  activeWorkflowId,
  onSelectWorkflow,
  onNewWorkflow,
  onLoadTemplate,
  onDeleteWorkflow,
  onOpenImport,
}) {
  return (
    <aside
      id="sidebar-panel"
      aria-label="Workflows and Templates"
      className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Workflows</h2>
        </div>
        <button
          type="button"
          onClick={onNewWorkflow}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-300 focus:outline-none"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New
        </button>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Saved ({workflows.length} / {MAX_WORKFLOWS})
          </p>
        </div>

        {workflows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
            No saved workflows yet. Click <strong>New</strong> to build from scratch or start with a
            ready-made template below.
          </div>
        ) : (
          <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-0.5">
            {workflows.map((wf) => {
              const isSelected = wf.id === activeWorkflowId;
              return (
                <li key={wf.id}>
                  <div
                    className={`group flex items-start justify-between gap-2 rounded-xl border p-2.5 transition ${
                      isSelected
                        ? 'border-indigo-300 bg-indigo-50/80 ring-1 ring-indigo-200'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectWorkflow(wf.id)}
                      className="min-w-0 flex-1 text-left focus:outline-none"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {wf.name || 'Untitled workflow'}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                          {wf.triggerType === 'sample_record' ? 'Record' : 'Manual'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Layers className="h-3 w-3" aria-hidden="true" />
                          {wf.steps.length} {wf.steps.length === 1 ? 'step' : 'steps'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {wf.enabled ? (
                            <>
                              <PlayCircle className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                              Active
                            </>
                          ) : (
                            <>
                              <PauseCircle className="h-3 w-3 text-amber-600" aria-hidden="true" />
                              Paused
                            </>
                          )}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteWorkflow(wf.id)}
                      aria-label={`Delete workflow ${wf.name || 'Untitled'}`}
                      title="Delete workflow"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-slate-100 pt-4">
        <div className="mb-2 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Ready-made Templates
          </p>
        </div>

        <div className="space-y-2.5">
          {WORKFLOW_TEMPLATES.map((tpl) => {
            const chainLabels = tpl.steps
              .map((s) => ACTION_META[s.actionType]?.shortLabel || s.actionType)
              .join(' → ');
            return (
              <button
                key={tpl.templateId}
                type="button"
                onClick={() => onLoadTemplate(tpl)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{tpl.name}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
                    Use template
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{tpl.description}</p>
                <p className="mt-2 truncate rounded-md bg-white px-2 py-1 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200/80">
                  {chainLabels}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={onOpenImport}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        >
          <FileCode2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
          Import workflow JSON
        </button>

        <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-500">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span>
            Saved in unencrypted browser <code className="text-slate-700">localStorage</code>. Do
            not enter passwords, tokens, or personal secrets.
          </span>
        </div>
      </div>
    </aside>
  );
}
