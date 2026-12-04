import { createBlankWorkflow, instantiateTemplate } from '../data/templates.js';
import { ACTION_META, hasActionMeta } from '../engine/actions.js';
import { executeWorkflow } from '../engine/run.js';
import { validateWorkflowForSave } from '../engine/validate.js';
import { MAX_STEPS, MAX_WORKFLOWS } from '../limits.js';
import { saveWorkflows } from '../storage.js';

function createStepId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `step_${crypto.randomUUID()}`;
  }
  return `step_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createInitialState(loaded) {
  const workflows = Array.isArray(loaded?.workflows) ? loaded.workflows : [];
  return {
    savedWorkflows: workflows,
    storageWarning: loaded?.warning || null,
    draftWorkflow:
      workflows.length > 0 ? structuredClone(workflows[0]) : createBlankWorkflow(),
    sampleInput: { title: '', body: '' },
    builderErrors: [],
    runErrors: [],
    lastRunResult: null,
    isResultStale: false,
    simulatedTasks: [],
    notice: null,
    lastDeleted: null,
  };
}

export function workflowReducer(state, action) {
  switch (action.type) {
    case 'SELECT_WORKFLOW': {
      const found = state.savedWorkflows.find((wf) => wf.id === action.workflowId);
      if (!found) return state;
      return {
        ...state,
        draftWorkflow: structuredClone(found),
        builderErrors: [],
        runErrors: [],
        lastRunResult: null,
        isResultStale: false,
        simulatedTasks: [],
        notice: null,
      };
    }

    case 'NEW_WORKFLOW': {
      return {
        ...state,
        draftWorkflow: createBlankWorkflow(),
        sampleInput: { title: '', body: '' },
        builderErrors: [],
        runErrors: [],
        lastRunResult: null,
        isResultStale: false,
        simulatedTasks: [],
        notice: null,
      };
    }

    case 'LOAD_TEMPLATE': {
      const wf = instantiateTemplate(action.template);
      const defaultSample = action.template.defaultSampleInput || { title: '', body: '' };
      return {
        ...state,
        draftWorkflow: wf,
        sampleInput: { title: defaultSample.title || '', body: defaultSample.body || '' },
        builderErrors: [],
        runErrors: [],
        lastRunResult: null,
        isResultStale: false,
        simulatedTasks: [],
        notice: {
          type: 'success',
          text: `Loaded "${action.template.name}" template. Click Run workflow to test it or Save to keep it.`,
        },
      };
    }

    case 'UPDATE_WORKFLOW': {
      return {
        ...state,
        draftWorkflow: { ...state.draftWorkflow, ...action.patch },
        builderErrors: [],
        runErrors: [],
        isResultStale: Boolean(state.lastRunResult),
      };
    }

    case 'ADD_STEP': {
      if (!hasActionMeta(action.actionType)) return state;
      if (state.draftWorkflow.steps.length >= MAX_STEPS) {
        return {
          ...state,
          notice: {
            type: 'error',
            text: `Step limit reached (${MAX_STEPS} steps max per workflow).`,
          },
        };
      }
      const meta = ACTION_META[action.actionType];
      const nextStep = {
        id: createStepId(),
        workflowId: state.draftWorkflow.id,
        order: state.draftWorkflow.steps.length,
        actionType: action.actionType,
        config: { ...meta.defaultConfig },
      };
      return {
        ...state,
        draftWorkflow: {
          ...state.draftWorkflow,
          steps: [...state.draftWorkflow.steps, nextStep],
        },
        builderErrors: [],
        runErrors: [],
        isResultStale: Boolean(state.lastRunResult),
      };
    }

    case 'UPDATE_STEP_CONFIG': {
      return {
        ...state,
        draftWorkflow: {
          ...state.draftWorkflow,
          steps: state.draftWorkflow.steps.map((step) =>
            step.id === action.stepId
              ? { ...step, config: { ...step.config, ...action.patch } }
              : step
          ),
        },
        builderErrors: [],
        runErrors: [],
        isResultStale: Boolean(state.lastRunResult),
      };
    }

    case 'MOVE_STEP': {
      const ordered = [...state.draftWorkflow.steps].sort((a, b) => a.order - b.order);
      const targetIndex = action.index + action.direction;
      if (targetIndex < 0 || targetIndex >= ordered.length) return state;
      const [moved] = ordered.splice(action.index, 1);
      ordered.splice(targetIndex, 0, moved);
      const reindexed = ordered.map((step, idx) => ({ ...step, order: idx }));
      return {
        ...state,
        draftWorkflow: { ...state.draftWorkflow, steps: reindexed },
        builderErrors: [],
        runErrors: [],
        isResultStale: Boolean(state.lastRunResult),
      };
    }

    case 'REMOVE_STEP': {
      const remaining = state.draftWorkflow.steps
        .filter((step) => step.id !== action.stepId)
        .sort((a, b) => a.order - b.order)
        .map((step, idx) => ({ ...step, order: idx }));
      return {
        ...state,
        draftWorkflow: { ...state.draftWorkflow, steps: remaining },
        builderErrors: [],
        runErrors: [],
        isResultStale: Boolean(state.lastRunResult),
      };
    }

    case 'UPDATE_SAMPLE_INPUT': {
      return {
        ...state,
        sampleInput: { ...state.sampleInput, ...action.patch },
        runErrors: [],
      };
    }

    case 'SAVE_WORKFLOW': {
      const exists = state.savedWorkflows.some((wf) => wf.id === state.draftWorkflow.id);
      const saveErrors = validateWorkflowForSave(
        state.draftWorkflow,
        state.savedWorkflows.length,
        exists
      );
      if (saveErrors.length > 0) {
        return {
          ...state,
          builderErrors: saveErrors,
          notice: { type: 'error', text: saveErrors[0].message },
        };
      }

      const normalizedToSave = {
        ...state.draftWorkflow,
        steps: [...state.draftWorkflow.steps]
          .sort((a, b) => a.order - b.order)
          .map((step, idx) => ({
            ...step,
            workflowId: state.draftWorkflow.id,
            order: idx,
          })),
      };

      const nextList = exists
        ? state.savedWorkflows.map((wf) =>
            wf.id === normalizedToSave.id ? normalizedToSave : wf
          )
        : [normalizedToSave, ...state.savedWorkflows];

      const saveRes = saveWorkflows(nextList);
      if (!saveRes.ok) {
        return {
          ...state,
          notice: { type: 'error', text: saveRes.error },
        };
      }

      return {
        ...state,
        savedWorkflows: nextList,
        draftWorkflow: structuredClone(normalizedToSave),
        storageWarning: null,
        builderErrors: [],
        notice: {
          type: 'success',
          text: `Saved "${normalizedToSave.name}" locally in browser storage.`,
        },
      };
    }

    case 'DELETE_WORKFLOW': {
      const targetIndex = state.savedWorkflows.findIndex((wf) => wf.id === action.workflowId);
      if (targetIndex === -1) return state;
      const deletedWorkflow = state.savedWorkflows[targetIndex];
      const nextList = state.savedWorkflows.filter((wf) => wf.id !== action.workflowId);
      const saveRes = saveWorkflows(nextList);
      if (!saveRes.ok) {
        return {
          ...state,
          notice: { type: 'error', text: saveRes.error },
        };
      }

      const wasActive = state.draftWorkflow.id === action.workflowId;
      return {
        ...state,
        savedWorkflows: nextList,
        draftWorkflow: wasActive
          ? nextList.length > 0
            ? structuredClone(nextList[0])
            : createBlankWorkflow()
          : state.draftWorkflow,
        lastRunResult: wasActive ? null : state.lastRunResult,
        isResultStale: wasActive ? false : state.isResultStale,
        simulatedTasks: wasActive ? [] : state.simulatedTasks,
        builderErrors: [],
        runErrors: [],
        lastDeleted: { workflow: deletedWorkflow, index: targetIndex },
        notice: {
          type: 'info',
          text: `Deleted "${deletedWorkflow.name || 'Untitled workflow'}".`,
          canUndoDelete: true,
        },
      };
    }

    case 'UNDO_DELETE': {
      if (!state.lastDeleted) return state;
      if (state.savedWorkflows.length >= MAX_WORKFLOWS) {
        return {
          ...state,
          lastDeleted: null,
          notice: {
            type: 'error',
            text: `Cannot restore because ${MAX_WORKFLOWS} workflows are already saved.`,
          },
        };
      }
      const { workflow, index } = state.lastDeleted;
      const nextList = [...state.savedWorkflows];
      nextList.splice(Math.min(index, nextList.length), 0, workflow);
      const saveRes = saveWorkflows(nextList);
      if (!saveRes.ok) {
        return { ...state, notice: { type: 'error', text: saveRes.error } };
      }
      return {
        ...state,
        savedWorkflows: nextList,
        draftWorkflow: structuredClone(workflow),
        lastDeleted: null,
        notice: { type: 'success', text: `Restored "${workflow.name || 'workflow'}".` },
      };
    }

    case 'RUN_WORKFLOW': {
      const result = executeWorkflow(state.draftWorkflow, state.sampleInput);
      if (!result.ok) {
        return {
          ...state,
          runErrors: result.errors,
          builderErrors: result.errors.filter((e) => e.scope !== 'input'),
          lastRunResult: null,
          isResultStale: false,
          simulatedTasks: [],
        };
      }

      return {
        ...state,
        runErrors: [],
        builderErrors: [],
        lastRunResult: result,
        isResultStale: false,
        simulatedTasks: result.finalContext.tasks.map((t) => ({ ...t })),
      };
    }

    case 'TOGGLE_TASK': {
      return {
        ...state,
        simulatedTasks: state.simulatedTasks.map((task, idx) =>
          idx === action.index ? { ...task, done: !task.done } : task
        ),
      };
    }

    case 'IMPORT_WORKFLOW': {
      if (state.savedWorkflows.length >= MAX_WORKFLOWS) {
        return {
          ...state,
          draftWorkflow: structuredClone(action.workflow),
          builderErrors: [],
          runErrors: [],
          lastRunResult: null,
          isResultStale: false,
          simulatedTasks: [],
          notice: {
            type: 'error',
            text: `Imported into editor, but not auto-saved because the ${MAX_WORKFLOWS}-workflow storage limit is reached.`,
          },
        };
      }

      const nextList = [action.workflow, ...state.savedWorkflows];
      const saveRes = saveWorkflows(nextList);
      return {
        ...state,
        savedWorkflows: saveRes.ok ? nextList : state.savedWorkflows,
        draftWorkflow: structuredClone(action.workflow),
        builderErrors: [],
        runErrors: [],
        lastRunResult: null,
        isResultStale: false,
        simulatedTasks: [],
        notice: saveRes.ok
          ? {
              type: 'success',
              text: `Imported and saved "${action.workflow.name || 'Untitled workflow'}".`,
            }
          : { type: 'error', text: saveRes.error },
      };
    }

    case 'DISMISS_NOTICE': {
      return {
        ...state,
        notice: null,
        lastDeleted: null,
      };
    }

    default:
      return state;
  }
}
