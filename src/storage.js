import { ACTION_META, FORMAT_MODE_VALUES, isKnownAction } from './engine/actions.js';
import { sortSteps, VALID_TRIGGERS } from './engine/validate.js';
import { createId } from './utils/ids.js';
import {
  MAX_IMPORT_BYTES,
  MAX_INPUT_LENGTH,
  MAX_STEPS,
  MAX_WORKFLOWS,
  formatCount,
} from './utils/limits.js';

export const STORAGE_KEY = 'flowstate.workflows.v1';
export const LAST_OPENED_KEY = 'flowstate.lastOpened.v1';
export const EXPORT_SCHEMA = 'flowstate.workflow.v1';

const SAFE_ID = /^[\w-]{1,128}$/;
const LIMIT = formatCount(MAX_INPUT_LENGTH);

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const clampText = (value) => (typeof value === 'string' ? value.slice(0, MAX_INPUT_LENGTH) : '');

function describe(value) {
  if (typeof value === 'string') return JSON.stringify(value.slice(0, 40));
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'a list';
  return typeof value === 'object' ? 'an object' : `a ${typeof value}`;
}

function uniqueId(value, prefix, seen) {
  const id =
    typeof value === 'string' && SAFE_ID.test(value) && !seen.has(value) ? value : createId(prefix);
  seen.add(id);
  return id;
}

export function sanitizeStepConfig(actionType, rawConfig) {
  const config = isPlainObject(rawConfig) ? rawConfig : {};
  switch (actionType) {
    case 'format_title':
      return { mode: FORMAT_MODE_VALUES.has(config.mode) ? config.mode : 'titlecase' };
    case 'create_task':
      return { taskName: clampText(config.taskName) };
    case 'notify':
      return { message: clampText(config.message) };
    case 'condition':
      return {
        field: config.field === 'body' ? 'body' : 'title',
        contains: clampText(config.contains),
      };
    default:
      return {};
  }
}

function normalizeWorkflow(raw, seenWorkflowIds) {
  if (!isPlainObject(raw)) return null;
  const id = uniqueId(raw.id, 'wf', seenWorkflowIds);
  const seenStepIds = new Set();
  const steps = sortSteps(
    Array.isArray(raw.steps)
      ? raw.steps.filter((step) => isPlainObject(step) && isKnownAction(step.actionType))
      : []
  )
    .slice(0, MAX_STEPS)
    .map((step, order) => ({
      id: uniqueId(step.id, 'step', seenStepIds),
      workflowId: id,
      order,
      actionType: step.actionType,
      config: sanitizeStepConfig(step.actionType, step.config),
    }));

  return {
    id,
    name: clampText(raw.name),
    description: clampText(raw.description),
    triggerType: VALID_TRIGGERS.includes(raw.triggerType) ? raw.triggerType : 'manual',
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
    steps,
  };
}

function getStorage() {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadWorkflows() {
  const storage = getStorage();
  if (!storage) {
    return {
      workflows: [],
      warning: 'Browser storage is unavailable, so saved workflows will not survive a reload.',
    };
  }

  let parsed;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { workflows: [], warning: null };
    parsed = JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  if (!Array.isArray(parsed)) {
    return {
      workflows: [],
      warning: 'Saved workflows could not be read because the stored data is corrupted.',
    };
  }

  const seenIds = new Set();
  const workflows = parsed.map((raw) => normalizeWorkflow(raw, seenIds)).filter(Boolean);
  const skipped = parsed.length - workflows.length;
  let warning = null;
  if (skipped > 0) {
    warning = `${skipped} saved workflow${skipped === 1 ? ' was' : 's were'} unreadable and skipped.`;
  } else if (workflows.length > MAX_WORKFLOWS) {
    warning = `Only the first ${MAX_WORKFLOWS} saved workflows were loaded.`;
  }
  return { workflows: workflows.slice(0, MAX_WORKFLOWS), warning };
}

export function loadLastOpenedId() {
  try {
    return getStorage()?.getItem(LAST_OPENED_KEY) ?? null;
  } catch {
    return null;
  }
}

export function saveLastOpenedId(id) {
  try {
    getStorage()?.setItem(LAST_OPENED_KEY, id);
    return true;
  } catch {
    return false;
  }
}

export function saveWorkflows(workflows) {
  if (!Array.isArray(workflows)) return { ok: false, error: 'The workflow list is invalid.' };
  if (workflows.length > MAX_WORKFLOWS) {
    return { ok: false, error: `You can save at most ${MAX_WORKFLOWS} workflows.` };
  }
  const storage = getStorage();
  if (!storage) {
    return { ok: false, error: 'Browser storage is unavailable, so changes were not saved.' };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(workflows));
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error:
        'Could not write to browser storage (it may be full or blocked). Export your workflow to keep a copy.',
    };
  }
}

export function exportWorkflowJson(workflow) {
  const steps = sortSteps(workflow?.steps)
    .filter((step) => isKnownAction(step?.actionType))
    .slice(0, MAX_STEPS)
    .map((step, order) => ({
      order,
      actionType: step.actionType,
      config: sanitizeStepConfig(step.actionType, step.config),
    }));

  return JSON.stringify(
    {
      schema: EXPORT_SCHEMA,
      workflow: {
        name: clampText(workflow?.name),
        description: clampText(workflow?.description),
        triggerType: VALID_TRIGGERS.includes(workflow?.triggerType)
          ? workflow.triggerType
          : 'manual',
        enabled: typeof workflow?.enabled === 'boolean' ? workflow.enabled : true,
        steps,
      },
    },
    null,
    2
  );
}

const fail = (error) => ({ ok: false, error });

function checkStep(step, number) {
  if (!isPlainObject(step) || !isKnownAction(step.actionType)) {
    return `Step ${number} has an unknown or missing actionType.`;
  }
  const label = `Step ${number} (${ACTION_META[step.actionType].label})`;
  if (step.config !== undefined && !isPlainObject(step.config)) {
    return `${label} has an invalid "config" object.`;
  }
  const config = step.config ?? {};
  const textField = { create_task: 'taskName', notify: 'message', condition: 'contains' }[
    step.actionType
  ];

  if (
    step.actionType === 'format_title' &&
    config.mode !== undefined &&
    !FORMAT_MODE_VALUES.has(config.mode)
  ) {
    return `${label} has an unknown mode ${describe(config.mode)}.`;
  }
  if (
    step.actionType === 'condition' &&
    config.field !== undefined &&
    !['title', 'body'].includes(config.field)
  ) {
    return `${label} "field" must be "title" or "body".`;
  }
  if (textField && config[textField] !== undefined) {
    if (typeof config[textField] !== 'string') return `${label} "${textField}" must be a string.`;
    if (config[textField].length > MAX_INPUT_LENGTH) {
      return `${label} "${textField}" is over the ${LIMIT}-character limit.`;
    }
  }
  return null;
}

export function parseImportedWorkflowJson(jsonText) {
  try {
    return parseImport(jsonText);
  } catch {
    return fail('The workflow JSON could not be read.');
  }
}

function parseImport(jsonText) {
  if (typeof jsonText !== 'string' || !jsonText.trim()) {
    return fail('Paste workflow JSON or choose a file first.');
  }

  const bytes = new TextEncoder().encode(jsonText).length;
  if (bytes > MAX_IMPORT_BYTES) {
    return fail(
      `The JSON is ${(bytes / 1024).toFixed(1)} KB, over the ${MAX_IMPORT_BYTES / 1024} KB import limit.`
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return fail('Invalid JSON syntax. Check the file or pasted text.');
  }
  if (!isPlainObject(parsed)) return fail('The JSON must describe a single workflow object.');
  if (Object.hasOwn(parsed, 'schema') && parsed.schema !== EXPORT_SCHEMA) {
    return fail(`Unsupported schema ${describe(parsed.schema)}. Expected "${EXPORT_SCHEMA}".`);
  }

  const candidate = Object.hasOwn(parsed, 'workflow') ? parsed.workflow : parsed;
  if (!isPlainObject(candidate)) return fail('The "workflow" field must be an object.');

  if (typeof candidate.name !== 'string') return fail('The workflow needs a "name" string.');
  if (candidate.name.length > MAX_INPUT_LENGTH) {
    return fail(`The workflow name is over the ${LIMIT}-character limit.`);
  }
  if (candidate.description !== undefined && typeof candidate.description !== 'string') {
    return fail('The workflow "description" must be a string.');
  }
  if (
    typeof candidate.description === 'string' &&
    candidate.description.length > MAX_INPUT_LENGTH
  ) {
    return fail(`The workflow description is over the ${LIMIT}-character limit.`);
  }
  if (candidate.triggerType !== undefined && !VALID_TRIGGERS.includes(candidate.triggerType)) {
    return fail(
      `Unknown triggerType ${describe(candidate.triggerType)}. Use "manual" or "sample_record".`
    );
  }
  if (candidate.enabled !== undefined && typeof candidate.enabled !== 'boolean') {
    return fail('The workflow "enabled" field must be true or false.');
  }
  if (!Array.isArray(candidate.steps)) return fail('The workflow needs a "steps" array.');
  if (candidate.steps.length > MAX_STEPS) {
    return fail(
      `The workflow has ${candidate.steps.length} steps, over the ${MAX_STEPS}-step limit.`
    );
  }

  for (let i = 0; i < candidate.steps.length; i += 1) {
    const problem = checkStep(candidate.steps[i], i + 1);
    if (problem) return fail(problem);
  }

  const id = createId('wf');
  const steps = sortSteps(candidate.steps).map((step, order) => ({
    id: createId('step'),
    workflowId: id,
    order,
    actionType: step.actionType,
    config: sanitizeStepConfig(step.actionType, step.config),
  }));

  return {
    ok: true,
    workflow: {
      id,
      name: candidate.name,
      description: candidate.description ?? '',
      triggerType: candidate.triggerType ?? 'manual',
      enabled: candidate.enabled ?? true,
      steps,
    },
  };
}
