import { useRef } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  CheckSquare,
  Filter,
  Trash2,
  Type,
} from 'lucide-react';
import { ACTION_META, CONDITION_FIELDS, FORMAT_MODES } from '../engine/actions.js';
import { MAX_INPUT_LENGTH } from '../limits.js';

const ACTION_VISUALS = {
  format_title: {
    Icon: Type,
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    iconBgClass: 'bg-indigo-50 text-indigo-600',
  },
  create_task: {
    Icon: CheckSquare,
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    iconBgClass: 'bg-emerald-50 text-emerald-600',
  },
  notify: {
    Icon: Bell,
    badgeClass: 'bg-sky-50 text-sky-700 ring-sky-200',
    iconBgClass: 'bg-sky-50 text-sky-600',
  },
  condition: {
    Icon: Filter,
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-200',
    iconBgClass: 'bg-amber-50 text-amber-600',
  },
};

function PlaceholderToolbar({ inputRef, currentValue, onInsert, triggerType }) {
  const insertToken = (token) => {
    const el = inputRef.current;
    const value = typeof currentValue === 'string' ? currentValue : '';
    if (!el || typeof el.selectionStart !== 'number') {
      onInsert(`${value}${token}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd ?? start;
    const next = `${value.slice(0, start)}${token}${value.slice(end)}`;
    onInsert(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const usesBody = typeof currentValue === 'string' && /\{\{\s*body\s*\}\}/.test(currentValue);

  return (
    <div className="mt-1.5 space-y-1">
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
        <span>Insert variable:</span>
        <button
          type="button"
          onClick={() => insertToken('{{title}}')}
          className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          + {'{{title}}'}
        </button>
        <button
          type="button"
          onClick={() => insertToken('{{body}}')}
          className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          + {'{{body}}'}
        </button>
      </div>
      {usesBody && triggerType === 'manual' && (
        <p className="flex items-center gap-1 text-[11px] text-amber-700">
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            {'{{body}}'} is empty with Manual run — switch Trigger to{' '}
            <strong>New sample record</strong> to provide body text.
          </span>
        </p>
      )}
    </div>
  );
}

export default function StepCard({
  step,
  index,
  totalSteps,
  triggerType,
  errors,
  onChangeConfig,
  onMoveUp,
  onMoveDown,
  onRemove,
}) {
  const inputRef = useRef(null);

  const meta = Object.hasOwn(ACTION_META, step.actionType)
    ? ACTION_META[step.actionType]
    : { label: step.actionType, description: 'Unknown action type.' };

  const visual = ACTION_VISUALS[step.actionType] || {
    Icon: AlertCircle,
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-200',
    iconBgClass: 'bg-slate-100 text-slate-600',
  };
  const { Icon } = visual;

  const stepErrors = errors.filter((err) => err.stepId === step.id);
  const errorForField = (field) => stepErrors.find((err) => err.field === field)?.message;

  const textValue =
    step.actionType === 'create_task'
      ? step.config?.taskName ?? ''
      : step.actionType === 'notify'
        ? step.config?.message ?? ''
        : step.actionType === 'condition'
          ? step.config?.contains ?? ''
          : '';

  return (
    <div
      id={`step-card-${step.id}`}
      className={`rounded-xl border bg-white p-4 shadow-xs transition ${
        stepErrors.length > 0
          ? 'border-rose-300 ring-2 ring-rose-100'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${visual.iconBgClass}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
                Step {index + 1}
              </span>
              <span className="text-sm font-semibold text-slate-900">{meta.label}</span>
            </div>
            <p className="text-xs text-slate-500">{meta.description}</p>
          </div>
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
            <p className="mt-1 text-[11px] text-slate-500">
              Always trims leading/trailing spaces before transforming the title.
            </p>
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
            <div className="flex items-center justify-between">
              <label
                htmlFor={`step-${step.id}-taskName`}
                className="block text-xs font-medium text-slate-700"
              >
                Task name <span className="text-rose-600">*</span>
              </label>
              {textValue.length > MAX_INPUT_LENGTH * 0.8 && (
                <span
                  className={`text-[11px] ${
                    textValue.length > MAX_INPUT_LENGTH ? 'font-semibold text-rose-600' : 'text-slate-500'
                  }`}
                >
                  {textValue.length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()}
                </span>
              )}
            </div>
            <input
              ref={inputRef}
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
            <PlaceholderToolbar
              inputRef={inputRef}
              currentValue={step.config?.taskName ?? ''}
              triggerType={triggerType}
              onInsert={(nextVal) => onChangeConfig({ taskName: nextVal })}
            />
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
            <div className="flex items-center justify-between">
              <label
                htmlFor={`step-${step.id}-message`}
                className="block text-xs font-medium text-slate-700"
              >
                Notification message <span className="text-rose-600">*</span>
              </label>
              {textValue.length > MAX_INPUT_LENGTH * 0.8 && (
                <span
                  className={`text-[11px] ${
                    textValue.length > MAX_INPUT_LENGTH ? 'font-semibold text-rose-600' : 'text-slate-500'
                  }`}
                >
                  {textValue.length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()}
                </span>
              )}
            </div>
            <input
              ref={inputRef}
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
            <PlaceholderToolbar
              inputRef={inputRef}
              currentValue={step.config?.message ?? ''}
              triggerType={triggerType}
              onInsert={(nextVal) => onChangeConfig({ message: nextVal })}
            />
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
                Contains text <span className="text-rose-600">*</span>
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
              <p className="mt-1 text-[11px] text-slate-500">
                Case-insensitive. Stops run if not found.
              </p>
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
