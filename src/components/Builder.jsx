import {
  AlertCircle,
  Bell,
  CheckCircle2,
  CheckSquare,
  Download,
  Filter,
  PauseCircle,
  PlayCircle,
  Plus,
  Save,
  Trash2,
  Type,
  Zap,
} from 'lucide-react';
import { ACTION_META } from '../engine/actions.js';
import StepCard from './StepCard.jsx';

const ACTION_ORDER = ['format_title', 'create_task', 'notify', 'condition'];

const ACTION_BUTTON_ICONS = {
  format_title: Type,
  create_task: CheckSquare,
  notify: Bell,
  condition: Filter,
};

export default function Builder({
  workflow,
  isSavedInStorage,
  hasUnsavedChanges,
  saveNotice,
  errors,
  onChangeWorkflow,
  onAddStep,
  onUpdateStepConfig,
  onMoveStep,
  onRemoveStep,
  onSave,
  onDelete,
  onOpenExport,
}) {
  const nameError = errors.find((e) => e.scope === 'workflow' && e.field === 'name')?.message;
  const triggerError = errors.find(
    (e) => e.scope === 'workflow' && e.field === 'triggerType'
  )?.message;
  const stepsError = errors.find((e) => e.scope === 'workflow' && e.field === 'steps')?.message;

  const sortedSteps = [...workflow.steps].sort((a, b) => a.order - b.order);

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">Workflow Builder</h2>
            {hasUnsavedChanges ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                Unsaved changes
              </span>
            ) : isSavedInStorage ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Saved
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Draft
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Configure your trigger, chain safe built-in actions, and save locally.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export JSON
          </button>
          {isSavedInStorage && (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 focus:ring-2 focus:ring-rose-200 focus:outline-none"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={onSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-300 focus:outline-none"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save workflow
          </button>
        </div>
      </div>

      {saveNotice && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            saveNotice.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {saveNotice.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {saveNotice.text}
        </div>
      )}

      {/* Workflow Details */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="wf-name" className="block text-xs font-semibold text-slate-700">
              Workflow name <span className="text-rose-600">*</span>
            </label>
            <input
              id="wf-name"
              type="text"
              value={workflow.name}
              onChange={(e) => onChangeWorkflow({ name: e.target.value })}
              placeholder="e.g. Clean note and create task"
              className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                nameError
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
              }`}
            />
            {nameError && (
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {nameError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="wf-trigger" className="block text-xs font-semibold text-slate-700">
              Trigger
            </label>
            <div className="relative mt-1">
              <select
                id="wf-trigger"
                value={workflow.triggerType}
                onChange={(e) => onChangeWorkflow({ triggerType: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              >
                <option value="manual">Manual run (single title input)</option>
                <option value="sample_record">New sample record (title + body)</option>
              </select>
            </div>
            {triggerError && (
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {triggerError}
              </p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="wf-description" className="block text-xs font-semibold text-slate-700">
            Description
          </label>
          <textarea
            id="wf-description"
            rows={2}
            value={workflow.description}
            onChange={(e) => onChangeWorkflow({ description: e.target.value })}
            placeholder="Briefly explain what this automation does..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Zap className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            <span>
              {workflow.triggerType === 'manual'
                ? 'Manual trigger passes one text title into Step 1.'
                : 'New sample record trigger passes both title and body into Step 1.'}
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={workflow.enabled}
            onClick={() => onChangeWorkflow({ enabled: !workflow.enabled })}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              workflow.enabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {workflow.enabled ? (
              <>
                <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Enabled
              </>
            ) : (
              <>
                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Paused
              </>
            )}
          </button>
        </div>
      </div>

      {/* Steps List */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Action Steps ({sortedSteps.length})
          </h3>
          <span className="text-xs text-slate-500">Executed top to bottom</span>
        </div>

        {stepsError && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {stepsError}
          </div>
        )}

        {sortedSteps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <p className="text-sm font-medium text-slate-700">Add your first step</p>
            <p className="mt-1 text-xs text-slate-500">
              Choose an action below to start chaining steps after your trigger.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedSteps.map((step, index) => (
              <StepCard
                key={step.id}
                step={step}
                index={index}
                totalSteps={sortedSteps.length}
                errors={errors}
                onChangeConfig={(patch) => onUpdateStepConfig(step.id, patch)}
                onMoveUp={() => onMoveStep(index, -1)}
                onMoveDown={() => onMoveStep(index, 1)}
                onRemove={() => onRemoveStep(step.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Add Step Menu */}
      <div className="border-t border-slate-100 pt-4">
        <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add step
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {ACTION_ORDER.map((type) => {
            const meta = ACTION_META[type];
            const Icon = ACTION_BUTTON_ICONS[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => onAddStep(type)}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              >
                <span className="mt-0.5 rounded-lg bg-indigo-50 p-1.5 text-indigo-600">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-slate-900">{meta.label}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                    {meta.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
