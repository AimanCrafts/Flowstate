import { MAX_INPUT_LENGTH, MAX_STEPS, MAX_WORKFLOWS } from '../limits.js';
import { ACTION_META, FORMAT_MODES, hasActionMeta } from './actions.js';

export const VALID_TRIGGERS = ['manual', 'sample_record'];
const ALLOWED_PLACEHOLDERS = new Set(['title', 'body']);
const VALID_FORMAT_MODES = new Set(FORMAT_MODES.map((m) => m.value));

/**
 * Finds any invalid placeholders in a template string.
 * Only {{title}} and {{body}} are allowed.
 * @param {string} value
 * @returns {string[]}
 */
export function findInvalidPlaceholders(value) {
  if (typeof value !== 'string') return [];
  const invalid = [];

  const matches = value.matchAll(/\{\{([^}]*)\}\}/g);
  for (const match of matches) {
    const token = match[1].trim();
    if (!ALLOWED_PLACEHOLDERS.has(token)) {
      invalid.push(`{{${match[1]}}}`);
    }
  }

  const stripped = value.replace(/\{\{[^}]*\}\}/g, '');
  if (stripped.includes('{{') || stripped.includes('}}')) {
    invalid.push('unclosed brace syntax');
  }

  return invalid;
}

/**
 * Checks whether a workflow uses {{body}} anywhere in its steps.
 * Helpful for UX tips when triggerType is "manual".
 * @param {object} workflow
 * @returns {boolean}
 */
export function workflowUsesBodyPlaceholder(workflow) {
  if (!Array.isArray(workflow?.steps)) return false;
  return workflow.steps.some((step) => {
    const text =
      step?.actionType === 'create_task'
        ? step?.config?.taskName
        : step?.actionType === 'notify'
          ? step?.config?.message
          : '';
    return typeof text === 'string' && /\{\{\s*body\s*\}\}/.test(text);
  });
}

/**
 * Validates sample inputs against security length limits.
 * @param {string} triggerType
 * @param {{ title?: string, body?: string }} sampleInput
 */
export function validateSampleInput(triggerType, sampleInput = {}) {
  const errors = [];
  const title = typeof sampleInput?.title === 'string' ? sampleInput.title : '';
  const body = typeof sampleInput?.body === 'string' ? sampleInput.body : '';

  if (title.length > MAX_INPUT_LENGTH) {
    errors.push({
      scope: 'input',
      field: 'title',
      message: `Sample title exceeds the ${MAX_INPUT_LENGTH.toLocaleString()}-character limit (${title.length.toLocaleString()} chars).`,
    });
  }

  if (triggerType === 'sample_record' && body.length > MAX_INPUT_LENGTH) {
    errors.push({
      scope: 'input',
      field: 'body',
      message: `Sample body exceeds the ${MAX_INPUT_LENGTH.toLocaleString()}-character limit (${body.length.toLocaleString()} chars).`,
    });
  }

  return errors;
}

/**
 * Validates workflow fields before saving to localStorage.
 * @param {object} workflow
 * @param {number} savedCount
 * @param {boolean} isExisting
 */
export function validateWorkflowForSave(workflow, savedCount, isExisting) {
  const errors = [];
  const name = typeof workflow?.name === 'string' ? workflow.name : '';
  const description = typeof workflow?.description === 'string' ? workflow.description : '';
  const steps = Array.isArray(workflow?.steps) ? workflow.steps : [];

  if (!name.trim()) {
    errors.push({
      scope: 'workflow',
      field: 'name',
      message: 'Workflow name is required before saving.',
    });
  } else if (name.length > MAX_INPUT_LENGTH) {
    errors.push({
      scope: 'workflow',
      field: 'name',
      message: `Workflow name cannot exceed ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
    });
  }

  if (description.length > MAX_INPUT_LENGTH) {
    errors.push({
      scope: 'workflow',
      field: 'description',
      message: `Description cannot exceed ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
    });
  }

  if (steps.length > MAX_STEPS) {
    errors.push({
      scope: 'workflow',
      field: 'steps',
      message: `Workflows are limited to ${MAX_STEPS} steps (currently ${steps.length}).`,
    });
  }

  if (!isExisting && savedCount >= MAX_WORKFLOWS) {
    errors.push({
      scope: 'workflow',
      field: 'limit',
      message: `Saved workflow limit reached (${MAX_WORKFLOWS}). Delete an old workflow or export JSON first.`,
    });
  }

  return errors;
}

/**
 * Validates a workflow and its ordered steps before running.
 * Returns an array of structured validation errors.
 * @param {object} workflow
 * @returns {Array<{scope: 'workflow'|'step'|'input', stepId?: string, stepNumber?: number, field: string, message: string}>}
 */
export function validateWorkflow(workflow) {
  const errors = [];

  if (!workflow || typeof workflow !== 'object') {
    errors.push({
      scope: 'workflow',
      field: 'workflow',
      message: 'Workflow data is missing or invalid.',
    });
    return errors;
  }

  if (typeof workflow.name !== 'string' || !workflow.name.trim()) {
    errors.push({
      scope: 'workflow',
      field: 'name',
      message: 'Workflow name is required.',
    });
  } else if (workflow.name.length > MAX_INPUT_LENGTH) {
    errors.push({
      scope: 'workflow',
      field: 'name',
      message: `Workflow name cannot exceed ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
    });
  }

  if (typeof workflow.description === 'string' && workflow.description.length > MAX_INPUT_LENGTH) {
    errors.push({
      scope: 'workflow',
      field: 'description',
      message: `Description cannot exceed ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
    });
  }

  if (!VALID_TRIGGERS.includes(workflow.triggerType)) {
    errors.push({
      scope: 'workflow',
      field: 'triggerType',
      message: 'Trigger must be either "Manual run" or "New sample record".',
    });
  }

  const steps = Array.isArray(workflow.steps)
    ? [...workflow.steps].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : [];

  if (steps.length === 0) {
    errors.push({
      scope: 'workflow',
      field: 'steps',
      message: 'Add at least one action step before running this workflow.',
    });
    return errors;
  }

  if (steps.length > MAX_STEPS) {
    errors.push({
      scope: 'workflow',
      field: 'steps',
      message: `Workflows are limited to ${MAX_STEPS} steps (currently ${steps.length}).`,
    });
  }

  steps.forEach((step, index) => {
    const stepNumber = index + 1;

    if (!hasActionMeta(step?.actionType)) {
      errors.push({
        scope: 'step',
        stepId: step?.id,
        stepNumber,
        field: 'actionType',
        message: `Step ${stepNumber}: Unknown action type "${step?.actionType ?? ''}".`,
      });
      return;
    }

    const meta = ACTION_META[step.actionType];
    const stepPrefix = `Step ${stepNumber} (${meta.label})`;
    const config = step.config && typeof step.config === 'object' ? step.config : {};

    if (step.actionType === 'format_title') {
      if (!VALID_FORMAT_MODES.has(config.mode)) {
        errors.push({
          scope: 'step',
          stepId: step.id,
          stepNumber,
          field: 'mode',
          message: `${stepPrefix} — Format mode must be trim, uppercase, or titlecase.`,
        });
      }
    } else if (step.actionType === 'create_task') {
      const taskName = typeof config.taskName === 'string' ? config.taskName : '';
      if (!taskName.trim()) {
        errors.push({
          scope: 'step',
          stepId: step.id,
          stepNumber,
          field: 'taskName',
          message: `${stepPrefix} — Task name is required.`,
        });
      } else if (taskName.length > MAX_INPUT_LENGTH) {
        errors.push({
          scope: 'step',
          stepId: step.id,
          stepNumber,
          field: 'taskName',
          message: `${stepPrefix} — Task name cannot exceed ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
        });
      } else {
        const bad = findInvalidPlaceholders(taskName);
        if (bad.length > 0) {
          errors.push({
            scope: 'step',
            stepId: step.id,
            stepNumber,
            field: 'taskName',
            message: `${stepPrefix} — Task name contains unsupported placeholder (${bad.join(', ')}). Only {{title}} and {{body}} are allowed.`,
          });
        }
      }
    } else if (step.actionType === 'notify') {
      const message = typeof config.message === 'string' ? config.message : '';
      if (!message.trim()) {
        errors.push({
          scope: 'step',
          stepId: step.id,
          stepNumber,
          field: 'message',
          message: `${stepPrefix} — Notification message is required.`,
        });
      } else if (message.length > MAX_INPUT_LENGTH) {
        errors.push({
          scope: 'step',
          stepId: step.id,
          stepNumber,
          field: 'message',
          message: `${stepPrefix} — Notification message cannot exceed ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
        });
      } else {
        const bad = findInvalidPlaceholders(message);
        if (bad.length > 0) {
          errors.push({
            scope: 'step',
            stepId: step.id,
            stepNumber,
            field: 'message',
            message: `${stepPrefix} — Notification message contains unsupported placeholder (${bad.join(', ')}). Only {{title}} and {{body}} are allowed.`,
          });
        }
      }
    } else if (step.actionType === 'condition') {
      if (config.field !== 'title' && config.field !== 'body') {
        errors.push({
          scope: 'step',
          stepId: step.id,
          stepNumber,
          field: 'field',
          message: `${stepPrefix} — Field must be either title or body.`,
        });
      }
      const contains = typeof config.contains === 'string' ? config.contains : '';
      if (!contains.trim()) {
        errors.push({
          scope: 'step',
          stepId: step.id,
          stepNumber,
          field: 'contains',
          message: `${stepPrefix} — Match text is required.`,
        });
      } else if (contains.length > MAX_INPUT_LENGTH) {
        errors.push({
          scope: 'step',
          stepId: step.id,
          stepNumber,
          field: 'contains',
          message: `${stepPrefix} — Match text cannot exceed ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
        });
      }
    }
  });

  return errors;
}
