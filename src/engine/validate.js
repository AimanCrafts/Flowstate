import { ACTION_META, FORMAT_MODES, hasOwnAction } from './actions.js';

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

  // Check well-formed {{...}} tokens
  const matches = value.matchAll(/\{\{([^}]*)\}\}/g);
  for (const match of matches) {
    const token = match[1].trim();
    if (!ALLOWED_PLACEHOLDERS.has(token)) {
      invalid.push(`{{${match[1]}}}`);
    }
  }

  // Check for unclosed {{ or stray }} outside valid tokens
  const stripped = value.replace(/\{\{[^}]*\}\}/g, '');
  if (stripped.includes('{{') || stripped.includes('}}')) {
    invalid.push('unclosed brace syntax');
  }

  return invalid;
}

/**
 * Validates a workflow and its ordered steps before running.
 * Returns an array of structured validation errors.
 * @param {object} workflow
 * @returns {Array<{scope: 'workflow'|'step', stepId?: string, stepNumber?: number, field: string, message: string}>}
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

  steps.forEach((step, index) => {
    const stepNumber = index + 1;
    const meta = hasOwnAction(step?.actionType) ? ACTION_META[step.actionType] : null;

    if (!meta) {
      errors.push({
        scope: 'step',
        stepId: step?.id,
        stepNumber,
        field: 'actionType',
        message: `Step ${stepNumber}: Unknown action type "${step?.actionType ?? ''}".`,
      });
      return;
    }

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
      }
    }
  });

  return errors;
}
