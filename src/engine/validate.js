import { MAX_INPUT_LENGTH, MAX_STEPS, MAX_WORKFLOWS, formatCount } from '../utils/limits.js';
import { ACTION_META, FORMAT_MODE_VALUES, isKnownAction } from './actions.js';

export const TRIGGERS = Object.freeze([
  { value: 'manual', label: 'Manual run', provides: '{{title}}' },
  { value: 'sample_record', label: 'New sample record', provides: '{{title}} and {{body}}' },
]);

export const VALID_TRIGGERS = Object.freeze(TRIGGERS.map((trigger) => trigger.value));

const ALLOWED_PLACEHOLDERS = new Set(['title', 'body']);
const LIMIT = formatCount(MAX_INPUT_LENGTH);

const TEXT_FIELDS = Object.freeze({
  create_task: [{ field: 'taskName', label: 'Task name', placeholders: true }],
  notify: [{ field: 'message', label: 'Message', placeholders: true }],
  condition: [{ field: 'contains', label: 'Match text', placeholders: false }],
});

export function sortSteps(steps) {
  const orderOf = (step) => (Number.isFinite(step?.order) ? step.order : 0);
  return Array.isArray(steps) ? [...steps].sort((a, b) => orderOf(a) - orderOf(b)) : [];
}

export function findInvalidPlaceholders(text) {
  if (typeof text !== 'string') return [];
  const invalid = [];
  for (const [token, name] of text.matchAll(/\{\{([^{}]*)\}\}/g)) {
    if (!ALLOWED_PLACEHOLDERS.has(name.trim())) invalid.push(token);
  }
  const rest = text.replace(/\{\{[^{}]*\}\}/g, '');
  if (rest.includes('{{') || rest.includes('}}')) invalid.push('an unmatched {{ or }}');
  return invalid;
}

const asText = (value) => (typeof value === 'string' ? value : '');

export const describeAction = (actionType) =>
  typeof actionType === 'string' ? JSON.stringify(actionType.slice(0, 40)) : '(missing)';

function workflowFieldErrors(workflow) {
  const errors = [];
  const name = asText(workflow.name);
  if (!name.trim()) {
    errors.push({ scope: 'workflow', field: 'name', message: 'Workflow name is required.' });
  } else if (name.length > MAX_INPUT_LENGTH) {
    errors.push({
      scope: 'workflow',
      field: 'name',
      message: `Workflow name is over the ${LIMIT}-character limit.`,
    });
  }
  if (asText(workflow.description).length > MAX_INPUT_LENGTH) {
    errors.push({
      scope: 'workflow',
      field: 'description',
      message: `Description is over the ${LIMIT}-character limit.`,
    });
  }
  return errors;
}

function stepErrors(step, stepNumber, { requireValues }) {
  if (!isKnownAction(step?.actionType)) {
    return [
      {
        scope: 'step',
        stepId: step?.id,
        stepNumber,
        field: 'actionType',
        message: `Step ${stepNumber}: unknown action type ${describeAction(step?.actionType)}.`,
      },
    ];
  }

  const prefix = `Step ${stepNumber} (${ACTION_META[step.actionType].label})`;
  const config = step.config && typeof step.config === 'object' ? step.config : {};
  const errors = [];
  const add = (field, message) =>
    errors.push({
      scope: 'step',
      stepId: step.id,
      stepNumber,
      field,
      message: `${prefix}: ${message}`,
    });

  if (requireValues && step.actionType === 'format_title' && !FORMAT_MODE_VALUES.has(config.mode)) {
    add('mode', 'Mode must be Trim only, UPPERCASE, or Title Case.');
  }
  if (
    requireValues &&
    step.actionType === 'condition' &&
    !['title', 'body'].includes(config.field)
  ) {
    add('field', 'Field must be Title or Body.');
  }

  for (const rule of TEXT_FIELDS[step.actionType] ?? []) {
    const value = asText(config[rule.field]);
    if (!value.trim()) {
      if (requireValues) add(rule.field, `${rule.label} is required.`);
    } else if (value.length > MAX_INPUT_LENGTH) {
      add(rule.field, `${rule.label} is over the ${LIMIT}-character limit.`);
    } else if (requireValues && rule.placeholders) {
      const invalid = findInvalidPlaceholders(value);
      if (invalid.length > 0) {
        add(
          rule.field,
          `${rule.label} uses ${invalid.join(', ')}. Only {{title}} and {{body}} are allowed.`
        );
      }
    }
  }
  return errors;
}

export function validateWorkflow(workflow) {
  if (!workflow || typeof workflow !== 'object') {
    return [{ scope: 'workflow', field: 'workflow', message: 'Workflow data is missing.' }];
  }

  const errors = workflowFieldErrors(workflow);

  if (!VALID_TRIGGERS.includes(workflow.triggerType)) {
    errors.push({
      scope: 'workflow',
      field: 'triggerType',
      message: 'Choose a trigger: Manual run or New sample record.',
    });
  }

  const steps = sortSteps(workflow.steps);
  if (steps.length === 0) {
    errors.push({
      scope: 'workflow',
      field: 'steps',
      message: 'Add at least one step before running.',
    });
    return errors;
  }
  if (steps.length > MAX_STEPS) {
    errors.push({
      scope: 'workflow',
      field: 'steps',
      message: `A workflow can have at most ${MAX_STEPS} steps (this one has ${steps.length}).`,
    });
  }

  steps.forEach((step, index) =>
    errors.push(...stepErrors(step, index + 1, { requireValues: true }))
  );
  return errors;
}

export function validateWorkflowForSave(workflow, savedCount, isExisting) {
  const errors = workflowFieldErrors(workflow ?? {});
  const steps = sortSteps(workflow?.steps);

  if (steps.length > MAX_STEPS) {
    errors.push({
      scope: 'workflow',
      field: 'steps',
      message: `A workflow can have at most ${MAX_STEPS} steps (this one has ${steps.length}).`,
    });
  }
  steps.forEach((step, index) =>
    errors.push(...stepErrors(step, index + 1, { requireValues: false }))
  );

  if (!isExisting && savedCount >= MAX_WORKFLOWS) {
    errors.push({
      scope: 'workflow',
      field: 'limit',
      message: `You already have ${MAX_WORKFLOWS} saved workflows. Delete one before saving another.`,
    });
  }
  return errors;
}

export function validateSampleInput(triggerType, sampleInput) {
  const errors = [];
  const check = (field, label) => {
    const length = asText(sampleInput?.[field]).length;
    if (length > MAX_INPUT_LENGTH) {
      errors.push({
        scope: 'input',
        field,
        message: `${label} is over the ${LIMIT}-character limit (${formatCount(length)} characters).`,
      });
    }
  };
  check('title', triggerType === 'sample_record' ? 'Record title' : 'Input text');
  if (triggerType === 'sample_record') check('body', 'Record body');
  return errors;
}
