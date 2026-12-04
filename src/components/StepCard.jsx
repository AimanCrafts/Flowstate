import { useRef } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { ACTION_META, CONDITION_FIELDS, FORMAT_MODES } from '../engine/actions.js';
import { ACTION_ICONS } from './shared/actionIcons.js';
import { inputClass, LABEL } from './shared/styles.js';
import { CharCount, FieldError, IconButton, Required } from './shared/ui.jsx';

const BODY_PLACEHOLDER = /\{\{\s*body\s*\}\}/;

function TemplateField({ id, label, value, placeholder, error, triggerType, onChange }) {
  const inputRef = useRef(null);
  const hasCaret = useRef(false);
  const tokens = triggerType === 'sample_record' ? ['{{title}}', '{{body}}'] : ['{{title}}'];
  const bodyIsAlwaysEmpty = triggerType !== 'sample_record' && BODY_PLACEHOLDER.test(value);
  const errorId = `${id}-error`;

  const insert = (token) => {
    const input = inputRef.current;
    const start = hasCaret.current && input ? input.selectionStart : value.length;
    const end = hasCaret.current && input ? input.selectionEnd : value.length;
    onChange(`${value.slice(0, start)}${token}${value.slice(end)}`);
    requestAnimationFrame(() => {
      if (!input) return;
      const caret = start + token.length;
      input.focus();
      input.setSelectionRange(caret, caret);
    });
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className={LABEL}>
          {label}
          <Required />
        </label>
        <CharCount value={value} />
      </div>
      <div className="mt-1 flex flex-col gap-1.5 @md:flex-row">
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => {
            hasCaret.current = true;
          }}
          placeholder={placeholder}
          aria-required="true"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={inputClass(error, 'min-w-0 flex-1')}
        />
        <div className="flex gap-1.5">
          {tokens.map((token) => (
            <button
              key={token}
              type="button"
              onClick={() => insert(token)}
              aria-label={`Insert ${token} into ${label}`}
              title={`Insert ${token}`}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-800"
            >
              {token}
            </button>
          ))}
        </div>
      </div>
      {bodyIsAlwaysEmpty && (
        <p className="mt-1 flex items-start gap-1 text-xs text-amber-800">
          <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {'{{body}}'} is always empty with Manual run. Switch the trigger to New sample record to
          use it.
        </p>
      )}
      <FieldError id={errorId} message={error} />
    </div>
  );
}

export default function StepCard({
  step,
  index,
  total,
  triggerType,
  errors,
  onChangeConfig,
  onMove,
  onRemove,
}) {
  const meta = ACTION_META[step.actionType];
  const { Icon, color } = ACTION_ICONS[step.actionType];
  const number = index + 1;
  const fieldId = (field) => `step-${step.id}-${field}`;
  const errorFor = (field) => errors.find((error) => error.field === field)?.message;
  const config = step.config ?? {};

  return (
    <li
      id={`step-card-${step.id}`}
      tabIndex={-1}
      className={`@container rounded-lg border bg-white p-3 ${
        errors.length > 0 ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
          {number}
        </span>
        <Icon className={`h-4 w-4 shrink-0 ${color}`} aria-hidden="true" />
        <h4 className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">{meta.label}</h4>
        <IconButton
          id={fieldId('move-up')}
          label={`Move step ${number} up`}
          onClick={() => onMove(-1)}
          disabled={index === 0}
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </IconButton>
        <IconButton
          id={fieldId('move-down')}
          label={`Move step ${number} down`}
          onClick={() => onMove(1)}
          disabled={index === total - 1}
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </IconButton>
        <IconButton label={`Remove step ${number}`} onClick={onRemove} tone="danger">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </div>

      <div className="mt-2.5 sm:pl-8">
        {step.actionType === 'format_title' && (
          <div>
            <label htmlFor={fieldId('mode')} className={LABEL}>
              Mode
            </label>
            <select
              id={fieldId('mode')}
              value={config.mode ?? ''}
              onChange={(event) => onChangeConfig({ mode: event.target.value })}
              aria-invalid={Boolean(errorFor('mode'))}
              aria-describedby={`${fieldId('mode')}-hint${errorFor('mode') ? ` ${fieldId('mode')}-error` : ''}`}
              className={inputClass(errorFor('mode'), 'mt-1')}
            >
              {FORMAT_MODES.map((mode) => (
                <option key={mode.value} value={mode.value}>
                  {mode.label}
                </option>
              ))}
            </select>
            <p id={`${fieldId('mode')}-hint`} className="mt-1 text-xs text-slate-600">
              Leading and trailing spaces are always removed.
            </p>
            <FieldError id={`${fieldId('mode')}-error`} message={errorFor('mode')} />
          </div>
        )}

        {step.actionType === 'create_task' && (
          <TemplateField
            id={fieldId('taskName')}
            label="Task name"
            value={config.taskName ?? ''}
            placeholder="e.g. Review {{title}}"
            error={errorFor('taskName')}
            triggerType={triggerType}
            onChange={(taskName) => onChangeConfig({ taskName })}
          />
        )}

        {step.actionType === 'notify' && (
          <TemplateField
            id={fieldId('message')}
            label="Message"
            value={config.message ?? ''}
            placeholder="e.g. Task created for {{title}}"
            error={errorFor('message')}
            triggerType={triggerType}
            onChange={(message) => onChangeConfig({ message })}
          />
        )}

        {step.actionType === 'condition' && (
          <div className="grid grid-cols-1 gap-3 @md:grid-cols-[10rem_minmax(0,1fr)]">
            <div>
              <label htmlFor={fieldId('field')} className={LABEL}>
                Field
              </label>
              <select
                id={fieldId('field')}
                value={config.field ?? ''}
                onChange={(event) => onChangeConfig({ field: event.target.value })}
                aria-invalid={Boolean(errorFor('field'))}
                aria-describedby={errorFor('field') ? `${fieldId('field')}-error` : undefined}
                className={inputClass(errorFor('field'), 'mt-1')}
              >
                {CONDITION_FIELDS.map((field) => (
                  <option key={field.value} value={field.value}>
                    {field.label}
                  </option>
                ))}
              </select>
              <FieldError id={`${fieldId('field')}-error`} message={errorFor('field')} />
              {config.field === 'body' && triggerType !== 'sample_record' && (
                <p className="mt-1 flex items-start gap-1 text-xs text-amber-800">
                  <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Body is always empty with Manual run, so this condition will stop the run.
                </p>
              )}
            </div>
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={fieldId('contains')} className={LABEL}>
                  Contains
                  <Required />
                </label>
                <CharCount value={config.contains ?? ''} />
              </div>
              <input
                id={fieldId('contains')}
                type="text"
                value={config.contains ?? ''}
                onChange={(event) => onChangeConfig({ contains: event.target.value })}
                placeholder="e.g. urgent"
                aria-required="true"
                aria-invalid={Boolean(errorFor('contains'))}
                aria-describedby={`${fieldId('contains')}-hint${errorFor('contains') ? ` ${fieldId('contains')}-error` : ''}`}
                className={inputClass(errorFor('contains'), 'mt-1')}
              />
              <p id={`${fieldId('contains')}-hint`} className="mt-1 text-xs text-slate-600">
                Not case-sensitive. If the text is missing, the run stops here.
              </p>
              <FieldError id={`${fieldId('contains')}-error`} message={errorFor('contains')} />
            </div>
          </div>
        )}
      </div>
    </li>
  );
}
