import { ACTION_META } from './engine/actions.js';
import { VALID_TRIGGERS, validateWorkflow } from './engine/validate.js';
import { MAX_IMPORT_BYTES, MAX_STEPS, MAX_WORKFLOWS } from './limits.js';

const STORAGE_KEY = 'flowstate.workflows.v1';

const hasOwn = (object, key) => Object.hasOwn(object, key);

function makeId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeStep(step, workflowId, index) {
  if (!step || typeof step !== 'object' || Array.isArray(step)) return null;
  if (typeof step.id !== 'string' || typeof step.order !== 'number' || !Number.isFinite(step.order)) return null;
  const actionType = typeof step.actionType === 'string' ? step.actionType : '';
  if (!hasOwn(ACTION_META, actionType)) return null;
  const defaultConfig = ACTION_META[actionType].defaultConfig;
  if (!step.config || typeof step.config !== 'object' || Array.isArray(step.config)) return null;
  const config = {};
  for (const key of Object.keys(defaultConfig)) {
    const value = hasOwn(step.config, key) ? step.config[key] : defaultConfig[key];
    if (typeof value !== typeof defaultConfig[key]) return null;
    config[key] = value;
  }
  return {
    id: typeof step.id === 'string' && step.id.trim() ? step.id : makeId('step'),
    workflowId,
    order: typeof step.order === 'number' ? step.order : index,
    actionType,
    config,
  };
}

function normalizeWorkflow(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string' || typeof raw.description !== 'string' ||
      typeof raw.enabled !== 'boolean' || !VALID_TRIGGERS.includes(raw.triggerType) ||
      !Array.isArray(raw.steps) || raw.steps.length > MAX_STEPS) return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id : makeId('wf');
  const steps = raw.steps.map((step, idx) => normalizeStep(step, id, idx));
  if (steps.some((step) => !step)) return null;
  steps.sort((a, b) => a.order - b.order);
  steps.forEach((step, idx) => { step.order = idx; });

  return {
    id,
    name: raw.name,
    description: raw.description,
    triggerType: raw.triggerType,
    enabled: raw.enabled,
    steps,
  };
}

/**
 * Loads workflows safely from localStorage.
 * Never crashes if storage is unavailable or corrupted.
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
    if (parsed.length > MAX_WORKFLOWS) {
      return { workflows: [], warning: `Saved data exceeds the ${MAX_WORKFLOWS} workflow limit and could not be loaded.` };
    }
    const workflows = parsed.map(normalizeWorkflow);
    if (workflows.some((workflow) => !workflow)) {
      return { workflows: [], warning: 'Saved workflow data was invalid and could not be read.' };
    }
    return { workflows, warning: null };
  } catch {
    return {
      workflows: [],
      warning: 'Could not read saved workflows from localStorage (corrupted or blocked).',
    };
  }
}

/**
 * Saves workflows safely to localStorage.
 * @param {Array} workflows
 * @returns {{ ok: boolean, error: string | null }}
 */
export function saveWorkflows(workflows) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: false, error: 'Local browser storage is unavailable.' };
    }
    if (!Array.isArray(workflows) || workflows.length > MAX_WORKFLOWS) {
      return { ok: false, error: `You can save up to ${MAX_WORKFLOWS} workflows.` };
    }
    if (workflows.some((workflow) => !workflow || workflow.steps?.length > MAX_STEPS)) {
      return { ok: false, error: `Each workflow can contain up to ${MAX_STEPS} steps.` };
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
 * Exports a workflow as formatted JSON string.
 * @param {object} workflow
 * @returns {string}
 */
export function exportWorkflowJson(workflow) {
  const payload = {
    schema: 'flowstate.workflow.v1',
    workflow: {
      name: workflow.name,
      description: workflow.description,
      triggerType: workflow.triggerType,
      enabled: workflow.enabled,
      steps: [...(workflow.steps || [])]
        .sort((a, b) => a.order - b.order)
        .map((step, index) => ({
          order: index,
          actionType: step.actionType,
          config: { ...step.config },
        })),
    },
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parses and validates an imported workflow JSON string.
 * Assigns fresh IDs so imported workflows never collide with existing ones.
 * @param {string} jsonText
 * @returns {{ ok: true, workflow: object } | { ok: false, error: string }}
 */
export function parseImportedWorkflowJson(jsonText) {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return { ok: false, error: 'Please provide JSON content to import.' };
  }
  if (new TextEncoder().encode(jsonText).length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'Import files must be 100 KB or smaller.' };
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

  const candidate = parsed.workflow && typeof parsed.workflow === 'object' ? parsed.workflow : parsed;

  if (typeof candidate.name !== 'string') {
    return { ok: false, error: 'Imported workflow JSON is missing a valid "name" string.' };
  }
  if (candidate.description !== undefined && typeof candidate.description !== 'string') {
    return { ok: false, error: 'Imported workflow "description" must be text.' };
  }

  if (candidate.triggerType && !VALID_TRIGGERS.includes(candidate.triggerType)) {
    return {
      ok: false,
      error: `Unsupported triggerType "${candidate.triggerType}". Expected "manual" or "sample_record".`,
    };
  }

  if (!Array.isArray(candidate.steps)) {
    return { ok: false, error: 'Imported workflow JSON must contain a "steps" array.' };
  }
  if (candidate.steps.length > MAX_STEPS) {
    return { ok: false, error: `Imported workflows can contain up to ${MAX_STEPS} steps.` };
  }
  if (typeof candidate.enabled !== 'undefined' && typeof candidate.enabled !== 'boolean') {
    return { ok: false, error: 'Imported "enabled" must be true or false.' };
  }

  for (let i = 0; i < candidate.steps.length; i += 1) {
    const step = candidate.steps[i];
    if (!step || typeof step !== 'object' || Array.isArray(step) || typeof step.actionType !== 'string' || !hasOwn(ACTION_META, step.actionType)) {
      return {
        ok: false,
        error: `Imported step ${i + 1} has an unknown or missing actionType.`,
      };
    }
    if (step.config !== undefined && (!step.config || typeof step.config !== 'object' || Array.isArray(step.config))) {
      return { ok: false, error: `Imported step ${i + 1} has an invalid config object.` };
    }
  }

  const workflowId = makeId('wf');
  const workflow = {
    id: workflowId,
    name: candidate.name,
    description: typeof candidate.description === 'string' ? candidate.description : '',
    triggerType: VALID_TRIGGERS.includes(candidate.triggerType) ? candidate.triggerType : 'manual',
    enabled: typeof candidate.enabled === 'boolean' ? candidate.enabled : true,
    steps: candidate.steps.map((step, index) => normalizeStep({
      ...step,
      id: makeId('step'),
      order: index,
    }, workflowId, index)),
  };

  if (workflow.steps.some((step) => !step)) {
    return { ok: false, error: 'Imported workflow contains a config value with the wrong type.' };
  }

  const errors = validateWorkflow(workflow);
  if (errors.length) {
    return { ok: false, error: `Imported workflow is invalid: ${errors[0].message}` };
  }

  return { ok: true, workflow };
}
