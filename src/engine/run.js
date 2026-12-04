import { actions, cloneContext } from './actions.js';
import { validateSampleInput, validateWorkflow } from './validate.js';

function makeId(prefix = 'run') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Pure execution engine: validates workflow & input, then visits each step once in order
 * on an isolated copy of the context.
 * @param {object} workflow
 * @param {{ title?: string, body?: string }} sampleInput
 */
export function executeWorkflow(workflow, sampleInput = {}) {
  const errors = [
    ...validateWorkflow(workflow),
    ...validateSampleInput(workflow?.triggerType, sampleInput),
  ];

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const initialInput = {
    title: typeof sampleInput?.title === 'string' ? sampleInput.title : '',
    body:
      workflow.triggerType === 'sample_record' && typeof sampleInput?.body === 'string'
        ? sampleInput.body
        : '',
  };

  let ctx = cloneContext(initialInput);
  let halted = false;
  let haltReason = '';
  let runStatus = 'success';
  const logs = [];

  const sortedSteps = [...workflow.steps].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  for (const step of sortedSteps) {
    if (halted) {
      logs.push({
        stepId: step.id,
        actionType: step.actionType,
        status: 'skipped',
        input: cloneContext(ctx),
        output: null,
        message: haltReason || 'Skipped because an earlier step stopped or failed the run.',
      });
      continue;
    }

    const inputSnapshot = cloneContext(ctx);

    try {
      if (!Object.hasOwn(actions, step.actionType)) {
        throw new Error(`Unsupported action "${step.actionType}".`);
      }

      const actionFn = actions[step.actionType];
      const result = actionFn(ctx, step.config);
      ctx = result.ctx;

      logs.push({
        stepId: step.id,
        actionType: step.actionType,
        status: 'passed',
        input: inputSnapshot,
        output: cloneContext(ctx),
        message: result.message,
      });

      if (result.stop) {
        halted = true;
        runStatus = 'stopped';
        haltReason = 'Skipped because condition was not met.';
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unexpected step execution error.';
      logs.push({
        stepId: step.id,
        actionType: step.actionType,
        status: 'failed',
        input: inputSnapshot,
        output: null,
        message: errorMessage,
      });
      halted = true;
      runStatus = 'failed';
      haltReason = 'Skipped because an earlier step failed.';
    }
  }

  const run = {
    id: makeId('run'),
    workflowId: workflow.id,
    input: initialInput,
    status: runStatus,
    logs,
    ranAt: new Date().toISOString(),
  };

  return {
    ok: true,
    run,
    finalContext: ctx,
  };
}
