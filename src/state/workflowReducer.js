import { ACTION_META, isKnownAction } from '../engine/actions.js';
import { executeWorkflow, runInput } from '../engine/run.js';
import {
  VALID_TRIGGERS,
  validateSampleInput,
  validateWorkflow,
  validateWorkflowForSave,
} from '../engine/validate.js';
import { MAX_STEPS, MAX_WORKFLOWS } from '../utils/limits.js';

const EMPTY_INPUT = Object.freeze({ title: '', body: '' });
const snapshot = (workflow) => JSON.stringify(workflow);
const displayName = (workflow) => workflow.name.trim() || 'Untitled workflow';

function withDraft(
  state,
  draft,
  { baseline = snapshot(draft), sampleInput = state.sampleInput } = {}
) {
  return {
    ...state,
    draft,
    baseline,
    sampleInput,
    validation: null,
    lastRun: null,
    tasks: [],
    notice: null,
    lastDeleted: null,
  };
}

function withSteps(state, steps) {
  const reindexed = steps.map((step, order) => (step.order === order ? step : { ...step, order }));
  return { ...state, draft: { ...state.draft, steps: reindexed } };
}

function pickKeys(source, keys) {
  const picked = {};
  for (const key of keys) {
    if (source && Object.hasOwn(source, key)) picked[key] = source[key];
  }
  return picked;
}

function runSignature(draft, sampleInput) {
  return JSON.stringify([draft.triggerType, draft.steps, runInput(draft.triggerType, sampleInput)]);
}

export function createInitialState(
  { workflows = [], warning = null } = {},
  blankWorkflow,
  lastOpenedId = null
) {
  const draft =
    workflows.find((workflow) => workflow.id === lastOpenedId) ?? workflows[0] ?? blankWorkflow;
  return withDraft(
    { savedWorkflows: workflows, storageWarning: warning, sampleInput: EMPTY_INPUT },
    draft
  );
}

export function isDirty(state) {
  return snapshot(state.draft) !== state.baseline;
}

export function isSaved(state) {
  return state.savedWorkflows.some((workflow) => workflow.id === state.draft.id);
}

export function isRunStale(state) {
  return (
    Boolean(state.lastRun) &&
    state.lastRun.signature !== runSignature(state.draft, state.sampleInput)
  );
}

export function selectErrors(state) {
  if (state.validation === 'run') {
    return [
      ...validateWorkflow(state.draft),
      ...validateSampleInput(state.draft.triggerType, state.sampleInput),
    ];
  }
  if (state.validation === 'save') {
    return validateWorkflowForSave(state.draft, state.savedWorkflows.length, isSaved(state));
  }
  return [];
}

export function workflowReducer(state, action) {
  switch (action.type) {
    case 'SELECT_WORKFLOW': {
      const found = state.savedWorkflows.find((workflow) => workflow.id === action.workflowId);
      if (!found || (found.id === state.draft.id && !isDirty(state))) return state;
      return withDraft(state, found);
    }

    case 'NEW_WORKFLOW':
      return withDraft(state, action.workflow, { sampleInput: EMPTY_INPUT });

    case 'LOAD_TEMPLATE':
      return withDraft(state, action.workflow, {
        sampleInput: {
          ...EMPTY_INPUT,
          ...pickKeys(action.template.sampleInput, ['title', 'body']),
        },
      });

    case 'UPDATE_WORKFLOW': {
      const patch = pickKeys(action.patch, ['name', 'description', 'triggerType', 'enabled']);
      if ('triggerType' in patch && !VALID_TRIGGERS.includes(patch.triggerType))
        delete patch.triggerType;
      if ('enabled' in patch) patch.enabled = Boolean(patch.enabled);
      for (const key of ['name', 'description']) {
        if (key in patch && typeof patch[key] !== 'string') delete patch[key];
      }
      return { ...state, draft: { ...state.draft, ...patch } };
    }

    case 'ADD_STEP': {
      if (!isKnownAction(action.actionType)) return state;
      if (state.draft.steps.length >= MAX_STEPS) {
        return {
          ...state,
          notice: { type: 'error', text: `A workflow can have at most ${MAX_STEPS} steps.` },
        };
      }
      const step = {
        id: action.stepId,
        workflowId: state.draft.id,
        order: state.draft.steps.length,
        actionType: action.actionType,
        config: { ...ACTION_META[action.actionType].defaultConfig },
      };
      return withSteps(state, [...state.draft.steps, step]);
    }

    case 'UPDATE_STEP_CONFIG':
      return withSteps(
        state,
        state.draft.steps.map((step) => {
          if (step.id !== action.stepId || !isKnownAction(step.actionType)) return step;
          const allowed = Object.keys(ACTION_META[step.actionType].defaultConfig);
          const patch = pickKeys(action.patch, allowed);
          return { ...step, config: { ...step.config, ...patch } };
        })
      );

    case 'MOVE_STEP': {
      const steps = [...state.draft.steps];
      const from = steps.findIndex((step) => step.id === action.stepId);
      const to = from + action.direction;
      if (from === -1 || to < 0 || to >= steps.length) return state;
      [steps[from], steps[to]] = [steps[to], steps[from]];
      return withSteps(state, steps);
    }

    case 'REMOVE_STEP':
      return withSteps(
        state,
        state.draft.steps.filter((step) => step.id !== action.stepId)
      );

    case 'UPDATE_SAMPLE_INPUT': {
      const patch = pickKeys(action.patch, ['title', 'body']);
      for (const key of Object.keys(patch)) {
        if (typeof patch[key] !== 'string') delete patch[key];
      }
      return { ...state, sampleInput: { ...state.sampleInput, ...patch } };
    }

    case 'SAVE_WORKFLOW': {
      const exists = isSaved(state);
      const errors = validateWorkflowForSave(state.draft, state.savedWorkflows.length, exists);
      if (errors.length > 0) {
        return { ...state, validation: 'save', notice: { type: 'error', text: errors[0].message } };
      }
      const saved = {
        ...state.draft,
        name: state.draft.name.trim(),
        steps: state.draft.steps.map((step, order) => ({
          ...step,
          workflowId: state.draft.id,
          order,
        })),
      };
      const savedWorkflows = exists
        ? state.savedWorkflows.map((workflow) => (workflow.id === saved.id ? saved : workflow))
        : [saved, ...state.savedWorkflows];
      return {
        ...state,
        savedWorkflows,
        draft: saved,
        baseline: snapshot(saved),
        validation: state.validation === 'save' ? null : state.validation,
        notice: { type: 'success', text: `Saved "${saved.name}".` },
        lastDeleted: null,
      };
    }

    case 'DELETE_WORKFLOW': {
      const index = state.savedWorkflows.findIndex((workflow) => workflow.id === action.workflowId);
      if (index === -1) return state;
      const workflow = state.savedWorkflows[index];
      const savedWorkflows = state.savedWorkflows.filter((item) => item.id !== workflow.id);
      const wasActive = state.draft.id === workflow.id;
      const nextDraft = savedWorkflows[0] ?? action.fallback;
      if (wasActive && !nextDraft) return state;

      const base = { ...state, savedWorkflows };
      const next = wasActive ? withDraft(base, nextDraft) : base;
      return {
        ...next,
        lastDeleted: { workflow, index, wasActive },
        notice: { type: 'info', text: `Deleted "${displayName(workflow)}".`, undo: true },
      };
    }

    case 'UNDO_DELETE': {
      const deleted = state.lastDeleted;
      if (!deleted || !state.notice?.undo) return state;
      if (state.savedWorkflows.some((workflow) => workflow.id === deleted.workflow.id)) {
        return { ...state, notice: null, lastDeleted: null };
      }
      if (state.savedWorkflows.length >= MAX_WORKFLOWS) {
        return {
          ...state,
          lastDeleted: null,
          notice: {
            type: 'error',
            text: `Can't restore it: ${MAX_WORKFLOWS} workflows are already saved.`,
          },
        };
      }
      const savedWorkflows = [...state.savedWorkflows];
      savedWorkflows.splice(Math.min(deleted.index, savedWorkflows.length), 0, deleted.workflow);
      const base = { ...state, savedWorkflows };
      const next = deleted.wasActive && !isDirty(state) ? withDraft(base, deleted.workflow) : base;
      return {
        ...next,
        lastDeleted: null,
        notice: { type: 'success', text: `Restored "${displayName(deleted.workflow)}".` },
      };
    }

    case 'RUN_WORKFLOW': {
      const result = executeWorkflow(state.draft, state.sampleInput, action.runId);
      if (!result.ok) return { ...state, validation: 'run', lastRun: null, tasks: [] };
      return {
        ...state,
        validation: null,
        lastRun: {
          run: result.run,
          finalContext: result.finalContext,
          signature: runSignature(state.draft, state.sampleInput),
        },
        tasks: result.finalContext.tasks,
      };
    }

    case 'TOGGLE_TASK':
      return {
        ...state,
        tasks: state.tasks.map((task, index) =>
          index === action.index ? { ...task, done: !task.done } : task
        ),
      };

    case 'IMPORT_WORKFLOW': {
      const imported = { ...action.workflow, name: action.workflow.name.trim() };
      const errors = validateWorkflowForSave(imported, state.savedWorkflows.length, false);
      if (errors.length > 0) {
        return {
          ...withDraft(state, imported, { baseline: null }),
          validation: 'save',
          notice: {
            type: 'error',
            text: `Opened "${displayName(imported)}" without saving it. ${errors[0].message}`,
          },
        };
      }
      return {
        ...withDraft({ ...state, savedWorkflows: [imported, ...state.savedWorkflows] }, imported),
        notice: { type: 'success', text: `Imported and saved "${imported.name}".` },
      };
    }

    case 'SYNC_SAVED': {
      const next = { ...state, savedWorkflows: action.workflows };
      const updated = action.workflows.find((workflow) => workflow.id === state.draft.id);
      if (updated && !isDirty(state) && snapshot(updated) !== state.baseline) {
        return { ...next, draft: updated, baseline: snapshot(updated) };
      }
      return next;
    }

    case 'STORAGE_RESULT':
      if (action.error) {
        return {
          ...state,
          storageWarning: action.error,
          notice: { type: 'error', text: action.error },
        };
      }
      return state.storageWarning ? { ...state, storageWarning: null } : state;

    case 'DISMISS_NOTICE':
      return state.notice || state.lastDeleted
        ? { ...state, notice: null, lastDeleted: null }
        : state;

    default:
      return state;
  }
}
