import { CheckCircle2, CircleDashed, CircleDot, Download, Save, Trash2 } from 'lucide-react';
import { ACTION_META, ACTION_TYPES } from '../engine/actions.js';
import { TRIGGERS } from '../engine/validate.js';
import { MAX_STEPS } from '../utils/limits.js';
import { ACTION_ICONS } from './shared/actionIcons.js';
import StepCard from './StepCard.jsx';
import { BUTTON, inputClass, LABEL, PANEL, SECTION_LABEL } from './shared/styles.js';
import { CharCount, FieldError, Kbd, Required } from './shared/ui.jsx';

function SaveState({ saved, dirty }) {
  if (saved && !dirty) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Saved
      </span>
    );
  }
  if (saved) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800">
        <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
        Unsaved changes
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
      <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
      Not saved yet
    </span>
  );
}

export default function Builder({
  workflow,
  saved,
  dirty,
  errors,
  onChange,
  onAddStep,
  onUpdateStep,
  onMoveStep,
  onRemoveStep,
  onSave,
  onDelete,
  onExport,
}) {
  const workflowError = (field) =>
    errors.find((error) => error.scope === 'workflow' && error.field === field)?.message;
  const stepCount = workflow.steps.length;
  const atLimit = stepCount >= MAX_STEPS;
  const nameError = workflowError('name');
  const descriptionError = workflowError('description');
  const triggerError = workflowError('triggerType');
  const stepsError = workflowError('steps');
  const limitError = workflowError('limit');

  return (
    <section
      id="builder-panel"
      aria-labelledby="builder-heading"
      tabIndex={-1}
      className={`${PANEL} focus:outline-hidden`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2 id="builder-heading" className="text-sm font-semibold text-slate-900">
            Builder
          </h2>
          <SaveState saved={saved} dirty={dirty} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={onExport} className={BUTTON.secondary}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export
          </button>
          {saved && (
            <button type="button" onClick={onDelete} className={BUTTON.danger}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={onSave}
            aria-keyshortcuts="Control+S"
            title="Save (Ctrl+S)"
            className={BUTTON.primary}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            Save
            <Kbd>Ctrl S</Kbd>
          </button>
        </div>
      </div>

      <FieldError message={limitError} />

      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="wf-name" className={LABEL}>
              Name
              <Required />
            </label>
            <div className="flex items-center gap-3">
              <CharCount value={workflow.name} />
              <label
                className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700"
                title="Paused workflows are marked in the list. Test runs still work."
              >
                <input
                  type="checkbox"
                  checked={workflow.enabled}
                  onChange={(event) => onChange({ enabled: event.target.checked })}
                  className="h-3.5 w-3.5 accent-indigo-600"
                />
                Enabled
              </label>
            </div>
          </div>
          <input
            id="wf-name"
            type="text"
            value={workflow.name}
            onChange={(event) => onChange({ name: event.target.value })}
            placeholder="e.g. Clean up notes"
            aria-required="true"
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'wf-name-error' : undefined}
            className={inputClass(nameError, 'mt-1')}
          />
          <FieldError id="wf-name-error" message={nameError} />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="wf-description" className={LABEL}>
              Description
            </label>
            <CharCount value={workflow.description} />
          </div>
          <textarea
            id="wf-description"
            rows={2}
            value={workflow.description}
            onChange={(event) => onChange({ description: event.target.value })}
            placeholder="What does this workflow do?"
            aria-invalid={Boolean(descriptionError)}
            aria-describedby={descriptionError ? 'wf-description-error' : undefined}
            className={inputClass(descriptionError, 'mt-1 resize-y')}
          />
          <FieldError id="wf-description-error" message={descriptionError} />
        </div>

        <fieldset>
          <legend className={LABEL}>Trigger</legend>
          <div className="mt-1 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TRIGGERS.map((trigger) => (
              <label
                key={trigger.value}
                className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-300 px-3 py-2 transition hover:bg-slate-50 has-checked:border-indigo-500 has-checked:bg-indigo-50"
              >
                <input
                  id={`trigger-${trigger.value}`}
                  type="radio"
                  name="trigger"
                  value={trigger.value}
                  checked={workflow.triggerType === trigger.value}
                  onChange={() => onChange({ triggerType: trigger.value })}
                  className="mt-0.5 h-4 w-4 accent-indigo-600"
                />
                <span>
                  <span className="block text-sm font-medium text-slate-900">{trigger.label}</span>
                  <span className="block text-xs text-slate-600">Provides {trigger.provides}</span>
                </span>
              </label>
            ))}
          </div>
          <FieldError message={triggerError} />
        </fieldset>
      </div>

      <section aria-labelledby="steps-heading">
        <div className="flex items-baseline justify-between gap-2">
          <h3 id="steps-heading" className="text-sm font-semibold text-slate-900">
            Steps
          </h3>
          <span className="text-xs text-slate-600">
            {stepCount}/{MAX_STEPS} · run top to bottom
          </span>
        </div>
        <FieldError message={stepsError} />

        {stepCount === 0 ? (
          <p className="mt-2 rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-600">
            Add your first step with the buttons below.
          </p>
        ) : (
          <ol className="mt-2 space-y-2">
            {workflow.steps.map((step, index) => (
              <StepCard
                key={step.id}
                step={step}
                index={index}
                total={stepCount}
                triggerType={workflow.triggerType}
                errors={errors.filter(
                  (error) => error.scope === 'step' && error.stepId === step.id
                )}
                onChangeConfig={(patch) => onUpdateStep(step.id, patch)}
                onMove={(direction) => onMoveStep(step.id, direction)}
                onRemove={() => onRemoveStep(step.id)}
              />
            ))}
          </ol>
        )}

        <div className="mt-3">
          <p id="add-step-label" className={SECTION_LABEL}>
            Add step
          </p>
          <div
            role="group"
            aria-labelledby="add-step-label"
            className="mt-1.5 grid grid-cols-2 gap-2 xl:grid-cols-4"
          >
            {ACTION_TYPES.map((type) => {
              const { Icon, color } = ACTION_ICONS[type];
              return (
                <button
                  key={type}
                  id={`add-step-${type}`}
                  type="button"
                  disabled={atLimit}
                  onClick={() => onAddStep(type)}
                  title={ACTION_META[type].hint}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50/60 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Icon className={`h-4 w-4 shrink-0 ${color}`} aria-hidden="true" />
                  {ACTION_META[type].label}
                </button>
              );
            })}
          </div>
          {atLimit && (
            <p className="mt-1.5 text-xs text-amber-800">
              This workflow has reached the {MAX_STEPS}-step limit.
            </p>
          )}
        </div>
      </section>
    </section>
  );
}
