import { createId } from '../utils/ids.js';
import { actions, cloneContext } from './actions.js';
import { describeAction, sortSteps, validateSampleInput, validateWorkflow } from './validate.js';

export function runInput(triggerType, sampleInput) {
  return {
    title: typeof sampleInput?.title === 'string' ? sampleInput.title : '',
    body:
      triggerType === 'sample_record' && typeof sampleInput?.body === 'string'
        ? sampleInput.body
        : '',
  };
}

export function executeWorkflow(workflow, sampleInput = {}, runId = createId('run')) {
  const errors = [
    ...validateWorkflow(workflow),
    ...validateSampleInput(workflow?.triggerType, sampleInput),
  ];
  if (errors.length > 0) return { ok: false, errors };

  const input = runInput(workflow.triggerType, sampleInput);
  let ctx = cloneContext(input);
  let status = 'success';
  let skipReason = null;
  const logs = [];

  for (const step of sortSteps(workflow.steps)) {
    const entry = { stepId: step.id, actionType: step.actionType, input: cloneContext(ctx) };

    if (skipReason) {
      logs.push({ ...entry, status: 'skipped', output: null, message: skipReason });
      continue;
    }

    try {
      if (!Object.hasOwn(actions, step.actionType)) {
        throw new Error(`Unknown action ${describeAction(step.actionType)}.`);
      }
      const result = actions[step.actionType](ctx, step.config);
      ctx = result.ctx;
      logs.push({ ...entry, status: 'passed', output: cloneContext(ctx), message: result.message });
      if (result.stop) {
        status = 'stopped';
        skipReason = 'Skipped because the condition was not met.';
      }
    } catch (error) {
      logs.push({
        ...entry,
        status: 'failed',
        output: null,
        message: error instanceof Error ? error.message : 'The step failed unexpectedly.',
      });
      status = 'failed';
      skipReason = 'Skipped because an earlier step failed.';
    }
  }

  return {
    ok: true,
    run: { id: runId, workflowId: workflow.id, input, status, logs },
    finalContext: ctx,
  };
}
