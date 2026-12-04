import { ACTION_META, FORMAT_MODES, hasActionMeta } from './engine/actions.js';
import { VALID_TRIGGERS } from './engine/validate.js';
import { MAX_IMPORT_BYTES, MAX_INPUT_LENGTH, MAX_STEPS, MAX_WORKFLOWS } from './limits.js';

const STORAGE_KEY = 'flowstate.workflows.v1';
const VALID_FORMAT_MODES = new Set(FORMAT_MODES.map((m) => m.value));

function makeId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function clampString(value, fallback = '') {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, MAX_INPUT_LENGTH);
}

/**
 * Copies ONLY known, type-checked config properties for a given actionType.
 * Prevents untrusted JSON fields or prototype keys from entering app state.
 */
export function sanitizeStepConfig(actionType, rawConfig) {
  const cfg = rawConfig && typeof rawConfig === 'object' && !Array.isArray(rawConfig) ? rawConfig : {};

  if (actionType === 'format_title') {
    return {
      mode: VALID_FORMAT_MODES.has(cfg.mode) ? cfg.mode : 'titlecase',
    };
  }
  if (actionType === 'create_task') {
    return {
      taskName: clampString(cfg.taskName, ''),
    };
  }
  if (actionType === 'notify') {
    return {
      message: clampString(cfg.message, ''),
    };
  }
  if (actionType === 'condition') {
    return {
      field: cfg.field === 'body' ? 'body' : 'title',
      contains: clampString(cfg.contains, ''),
    };
  }
  return {};
}

function normalizeStep(step, workflowId, index) {
  if (!step || typeof step !== 'object' || Array.isArray(step)) return null;
  if (!hasActionMeta(step.actionType)) return null;

  return {
    id: typeof step.id === 'string' && step.id.trim() ? step.id.slice(0, 128) : makeId('step'),
    workflowId,
    order: typeof step.order === 'number' && Number.isFinite(step.order) ? step.order : index,
    actionType: step.actionType,
    config: sanitizeStepConfig(step.actionType, step.config),
  };
}

function normalizeWorkflow(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.slice(0, 128) : makeId('wf');
  const steps = Array.isArray(raw.steps)
    ? raw.steps
        .map((step, idx) => normalizeStep(step, id, idx))
        .filter(Boolean)
        .sort((a, b) => a.order - b.order)
        .slice(0, MAX_STEPS)
        .map((step, idx) => ({ ...step, order: idx }))
    : [];

  return {
    id,
    name: clampString(raw.name, ''),
    description: clampString(raw.description, ''),
    triggerType: VALID_TRIGGERS.includes(raw.triggerType) ? raw.triggerType : 'manual',
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
    steps,
  };
}

/**
 * Loads workflows safely from localStorage.
 * Validates stored JSON shape and copies only known fields.
 * @returns {{ workflows: Array, warning: string | null }}
 */
export function loadWorkflows() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { workflows: [], warning: 'Local browser storage is unavailable.' };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { workflows: [], warning: null };
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        workflows: [],
        warning: 'Saved workflow data was corrupted and could not be read.',
      };
    }
    const workflows = parsed.map(normalizeWorkflow).filter(Boolean).slice(0, MAX_WORKFLOWS);
    return { workflows, warning: null };
  } catch {
    return {
      workflows: [],
      warning: 'Could not read saved workflows from localStorage (corrupted or blocked).',
    };
  }
}

/**
 * Saves workflows safely to localStorage within the MAX_WORKFLOWS limit.
 * @param {Array} workflows
 * @returns {{ ok: boolean, error: string | null }}
 */
export function saveWorkflows(workflows) {
  try {
    if (!Array.isArray(workflows)) {
      return { ok: false, error: 'Workflows list is invalid.' };
    }
    if (workflows.length > MAX_WORKFLOWS) {
      return {
        ok: false,
        error: `Cannot save more than ${MAX_WORKFLOWS} workflows. Delete an older workflow first.`,
      };
    }
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'Local browser storage is unavailable.' };
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workflows));
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error: 'Could not save to localStorage. Storage may be full or disabled.',
    };
  }
}

/**
 * Exports a workflow as formatted JSON containing only known fields.
 * @param {object} workflow
 * @returns {string}
 */
export function exportWorkflowJson(workflow) {
  const safeTrigger = VALID_TRIGGERS.includes(workflow?.triggerType)
    ? workflow.triggerType
    : 'manual';

  const steps = Array.isArray(workflow?.steps)
    ? [...workflow.steps]
        .filter((step) => hasActionMeta(step?.actionType))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .slice(0, MAX_STEPS)
        .map((step, index) => ({
          order: index,
          actionType: step.actionType,
          config: sanitizeStepConfig(step.actionType, step.config),
        }))
    : [];

  const payload = {
    schema: 'flowstate.workflow.v1',
    workflow: {
      name: clampString(workflow?.name, ''),
      description: clampString(workflow?.description, ''),
      triggerType: safeTrigger,
      enabled: typeof workflow?.enabled === 'boolean' ? workflow.enabled : true,
      steps,
    },
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parses and strictly validates an imported workflow JSON string.
 * Checks byte size limit, shape, types, step count, and copies only known fields.
 * @param {string} jsonText
 * @returns {{ ok: true, workflow: object } | { ok: false, error: string }}
 */
export function parseImportedWorkflowJson(jsonText) {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, error: 'Please provide JSON content to import.' };
  }

  const byteSize = new TextEncoder().encode(jsonText).length;
  if (byteSize > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: `Imported JSON is ${(byteSize / 1024).toFixed(1)} KB, exceeding the ${MAX_IMPORT_BYTES / 1024} KB limit.`,
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Please check the file or pasted text.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Imported JSON must describe a workflow object.' };
  }

  const hasWrappedWorkflow = Object.hasOwn(parsed, 'workflow');
  if (
    hasWrappedWorkflow &&
    (!parsed.workflow || typeof parsed.workflow !== 'object' || Array.isArray(parsed.workflow))
  ) {
    return { ok: false, error: 'Imported JSON "workflow" field must be an object.' };
  }

  const candidate = hasWrappedWorkflow ? parsed.workflow : parsed;

  if (typeof candidate.name !== 'string') {
    return { ok: false, error: 'Imported workflow JSON is missing a valid "name" string.' };
  }
  if (candidate.name.length > MAX_INPUT_LENGTH) {
    return {
      ok: false,
      error: `Imported workflow name exceeds ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
    };
  }

  if (candidate.description !== undefined && typeof candidate.description !== 'string') {
    return { ok: false, error: 'Imported workflow "description" must be a string.' };
  }
  if (typeof candidate.description === 'string' && candidate.description.length > MAX_INPUT_LENGTH) {
    return {
      ok: false,
      error: `Imported workflow description exceeds ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
    };
  }

  if (candidate.triggerType !== undefined && !VALID_TRIGGERS.includes(candidate.triggerType)) {
    return {
      ok: false,
      error: `Unsupported triggerType "${String(candidate.triggerType)}". Expected "manual" or "sample_record".`,
    };
  }

  if (candidate.enabled !== undefined && typeof candidate.enabled !== 'boolean') {
    return { ok: false, error: 'Imported workflow "enabled" field must be a boolean.' };
  }

  if (!Array.isArray(candidate.steps)) {
    return { ok: false, error: 'Imported workflow JSON must contain a "steps" array.' };
  }

  if (candidate.steps.length > MAX_STEPS) {
    return {
      ok: false,
      error: `Imported workflow has ${candidate.steps.length} steps, exceeding the ${MAX_STEPS}-step limit.`,
    };
  }

  const sanitizedSteps = [];
  const workflowId = makeId('wf');

  for (let i = 0; i < candidate.steps.length; i += 1) {
    const step = candidate.steps[i];
    if (!step || typeof step !== 'object' || Array.isArray(step) || !hasActionMeta(step.actionType)) {
      return {
        ok: false,
        error: `Imported step ${i + 1} has an unknown or missing actionType.`,
      };
    }

    if (
      step.config !== undefined &&
      (!step.config || typeof step.config !== 'object' || Array.isArray(step.config))
    ) {
      return {
        ok: false,
        error: `Imported step ${i + 1} (${ACTION_META[step.actionType].label}) has an invalid config object.`,
      };
    }

    const rawCfg = step.config || {};
    if (step.actionType === 'format_title' && rawCfg.mode !== undefined && !VALID_FORMAT_MODES.has(rawCfg.mode)) {
      return {
        ok: false,
        error: `Imported step ${i + 1} has invalid format_title mode "${String(rawCfg.mode)}".`,
      };
    }
    if (step.actionType === 'create_task' && rawCfg.taskName !== undefined && typeof rawCfg.taskName !== 'string') {
      return { ok: false, error: `Imported step ${i + 1} "taskName" must be a string.` };
    }
    if (step.actionType === 'notify' && rawCfg.message !== undefined && typeof rawCfg.message !== 'string') {
      return { ok: false, error: `Imported step ${i + 1} "message" must be a string.` };
    }
    if (step.actionType === 'condition') {
      if (rawCfg.field !== undefined && rawCfg.field !== 'title' && rawCfg.field !== 'body') {
        return { ok: false, error: `Imported step ${i + 1} condition "field" must be "title" or "body".` };
      }
      if (rawCfg.contains !== undefined && typeof rawCfg.contains !== 'string') {
        return { ok: false, error: `Imported step ${i + 1} condition "contains" must be a string.` };
      }
    }

    const safeConfig = sanitizeStepConfig(step.actionType, rawCfg);
    for (const val of Object.values(safeConfig)) {
      if (typeof val === 'string' && val.length > MAX_INPUT_LENGTH) {
        return {
          ok: false,
          error: `Imported step ${i + 1} text exceeds ${MAX_INPUT_LENGTH.toLocaleString()} characters.`,
        };
      }
    }

    sanitizedSteps.push({
      id: makeId('step'),
      workflowId,
      order: i,
      actionType: step.actionType,
      config: safeConfig,
    });
  }

  const workflow = {
    id: workflowId,
    name: candidate.name,
    description: typeof candidate.description === 'string' ? candidate.description : '',
    triggerType: VALID_TRIGGERS.includes(candidate.triggerType) ? candidate.triggerType : 'manual',
    enabled: typeof candidate.enabled === 'boolean' ? candidate.enabled : true,
    steps: sanitizedSteps,
  };

  return { ok: true, workflow };
}
