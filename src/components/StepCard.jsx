import {
  ArrowDown,
  ArrowUp,
  Bell,
  CheckSquare,
  Filter,
  Trash2,
  Type,
  AlertCircle,
} from 'lucide-react';
import { ACTION_META, CONDITION_FIELDS, FORMAT_MODES } from '../engine/actions.js';

const ACTION_ICONS = {
  format_title: Type,
  create_task: CheckSquare,
  notify: Bell,
  condition: Filter,
};

export default function StepCard({
  step,
  index,
  totalSteps,
  errors,
  onChangeConfig,
  onMoveUp,
  onMoveDown,
  onRemove,
}) {
  const meta = ACTION_META[step.actionType] || {
    label: step.actionType,
    description: 'Unknown action type.',
  };
  const Icon = ACTION_ICONS[step.actionType] || AlertCircle;

  const stepErrors = errors.filter((err) => err.stepId === step.id);
  const errorForField = (field) => stepErrors.find((err) => err.field === field)?.message;

  return (
    <div
      className={`rounded-xl border bg-white p-4 shadow-xs transition ${
        stepErrors.length > 0 ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
            {index + 1}
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Icon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            {meta.label}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={index === 0}
            aria-label={`Move step ${index + 1} up`}
            title="Move step up"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Up</span>
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === totalSteps - 1}
            aria-label={`Move step ${index + 1} down`}
            title="Move step down"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Down</span>
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove step ${index + 1}`}
            title="Remove step"
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Remove</span>
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs text-slate-500">{meta.description}</p>

      <div className="mt-3 space-y-3">
        {step.actionType === 'format_title' && (
          <div>
            <label
              htmlFor={`step-${step.id}-mode`}
              className="block text-xs font-medium text-slate-700"
            >
              Formatting mode
            </label>
            <select
              id={`step-${step.id}-mode`}
              value={step.config?.mode || 'titlecase'}
              onChange={(e) => onChangeConfig({ mode: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            >
              {FORMAT_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            {errorForField('mode') && (
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {errorForField('mode')}
              </p>
            )}
          </div>
        )}

        {step.actionType === 'create_task' && (
          <div>
            <label
              htmlFor={`step-${step.id}-taskName`}
              className="block text-xs font-medium text-slate-700"
            >
              Task name
            </label>
            <input
              id={`step-${step.id}-taskName`}
              type="text"
              value={step.config?.taskName ?? ''}
              onChange={(e) => onChangeConfig({ taskName: e.target.value })}
              placeholder="e.g. Review {{title}}"
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                errorForField('taskName')
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
              }`}
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Allowed placeholders: <code className="rounded bg-slate-100 px-1">{'{{title}}'}</code>{' '}
              and <code className="rounded bg-slate-100 px-1">{'{{body}}'}</code>
            </p>
            {errorForField('taskName') && (
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {errorForField('taskName')}
              </p>
            )}
          </div>
        )}

        {step.actionType === 'notify' && (
          <div>
            <label
              htmlFor={`step-${step.id}-message`}
              className="block text-xs font-medium text-slate-700"
            >
              Notification message
            </label>
            <input
              id={`step-${step.id}-message`}
              type="text"
              value={step.config?.message ?? ''}
              onChange={(e) => onChangeConfig({ message: e.target.value })}
              placeholder="e.g. Task created for {{title}}"
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                errorForField('message')
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
              }`}
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Allowed placeholders: <code className="rounded bg-slate-100 px-1">{'{{title}}'}</code>{' '}
              and <code className="rounded bg-slate-100 px-1">{'{{body}}'}</code>
            </p>
            {errorForField('message') && (
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {errorForField('message')}
              </p>
            )}
          </div>
        )}

        {step.actionType === 'condition' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`step-${step.id}-field`}
                className="block text-xs font-medium text-slate-700"
              >
                Field to check
              </label>
              <select
                id={`step-${step.id}-field`}
                value={step.config?.field || 'title'}
                onChange={(e) => onChangeConfig({ field: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              >
                {CONDITION_FIELDS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
              {errorForField('field') && (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {errorForField('field')}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor={`step-${step.id}-contains`}
                className="block text-xs font-medium text-slate-700"
              >
                Contains text (case-insensitive)
              </label>
              <input
                id={`step-${step.id}-contains`}
                type="text"
                value={step.config?.contains ?? ''}
                onChange={(e) => onChangeConfig({ contains: e.target.value })}
                placeholder="e.g. urgent"
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errorForField('contains')
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
                }`}
              />
              {errorForField('contains') && (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-600">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {errorForField('contains')}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
