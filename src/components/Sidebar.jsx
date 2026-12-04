import { Lock, PauseCircle, Plus, Trash2, Upload } from 'lucide-react';
import { WORKFLOW_TEMPLATES } from '../data/templates.js';
import { ACTION_META } from '../engine/actions.js';
import { MAX_WORKFLOWS } from '../utils/limits.js';
import { BUTTON, PANEL, SECTION_LABEL, STICKY_PANEL } from './shared/styles.js';

const TRIGGER_NAMES = { manual: 'Manual', sample_record: 'Sample record' };

function chainOf(steps) {
  return steps
    .map((step) => ACTION_META[step.actionType]?.shortLabel ?? step.actionType)
    .join(' → ');
}

export default function Sidebar({
  workflows,
  activeId,
  onSelect,
  onNew,
  onLoadTemplate,
  onDelete,
  onImport,
}) {
  return (
    <aside
      id="workflows-panel"
      aria-labelledby="workflows-heading"
      className={`${PANEL} ${STICKY_PANEL}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="workflows-heading" className="text-sm font-semibold text-slate-900">
          Workflows
        </h2>
        <button type="button" onClick={onNew} className={BUTTON.primary}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New
        </button>
      </div>

      <section aria-labelledby="saved-heading">
        <h3 id="saved-heading" className={SECTION_LABEL}>
          Saved{' '}
          <span className="font-normal normal-case">
            ({workflows.length}/{MAX_WORKFLOWS})
          </span>
        </h3>
        {workflows.length === 0 ? (
          <p className="mt-2 rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-600">
            Nothing saved yet. Start from a template below or click New.
          </p>
        ) : (
          <ul className="mt-2 space-y-1">
            {workflows.map((workflow) => {
              const active = workflow.id === activeId;
              const name = workflow.name || 'Untitled workflow';
              const stepCount = workflow.steps.length;
              return (
                <li key={workflow.id} className="relative">
                  <button
                    type="button"
                    onClick={() => onSelect(workflow.id)}
                    aria-current={active ? 'true' : undefined}
                    className={`w-full rounded-lg border px-3 py-2 pr-9 text-left transition ${
                      active
                        ? 'border-indigo-300 bg-indigo-50'
                        : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="block truncate text-sm font-medium text-slate-900">
                      {name}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-600">
                      <span>{TRIGGER_NAMES[workflow.triggerType] ?? 'Manual'}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {stepCount} {stepCount === 1 ? 'step' : 'steps'}
                      </span>
                      {!workflow.enabled && (
                        <span className="inline-flex items-center gap-0.5 text-amber-800">
                          <PauseCircle className="h-3 w-3" aria-hidden="true" />
                          Paused
                        </span>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(workflow.id)}
                    aria-label={`Delete ${name}`}
                    title="Delete"
                    className="absolute top-1.5 right-1.5 rounded-md p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="templates-heading">
        <h3 id="templates-heading" className={SECTION_LABEL}>
          Templates
        </h3>
        <ul className="mt-2 space-y-1.5">
          {WORKFLOW_TEMPLATES.map((template) => (
            <li key={template.templateId}>
              <button
                type="button"
                onClick={() => onLoadTemplate(template)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left transition hover:border-indigo-300 hover:bg-indigo-50/60"
              >
                <span className="block text-sm font-medium text-slate-900">{template.name}</span>
                <span className="mt-0.5 block text-xs text-slate-600">
                  {chainOf(template.steps)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-2.5 border-t border-slate-100 pt-3">
        <button type="button" onClick={onImport} className={`${BUTTON.secondary} w-full`}>
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          Import JSON
        </button>
        <p className="flex items-start gap-1.5 text-xs text-slate-600">
          <Lock className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Workflows are stored unencrypted in this browser. Don&apos;t enter passwords or personal
          data.
        </p>
      </div>
    </aside>
  );
}
