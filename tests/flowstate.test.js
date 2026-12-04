import { beforeEach, describe, expect, it } from 'vitest';
import { WORKFLOW_TEMPLATES, instantiateTemplate } from '../src/data/templates.js';
import { executeWorkflow } from '../src/engine/run.js';
import { validateWorkflow } from '../src/engine/validate.js';
import { MAX_IMPORT_BYTES, MAX_INPUT_LENGTH, MAX_STEPS, MAX_WORKFLOWS } from '../src/limits.js';
import { createInitialState, workflowReducer } from '../src/state/workflowReducer.js';
import {
  exportWorkflowJson,
  loadWorkflows,
  parseImportedWorkflowJson,
  saveWorkflows,
} from '../src/storage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

describe('FlowState Acceptance Tests (Section 11)', () => {
  beforeEach(() => {
    globalThis.window = { localStorage: createMemoryStorage() };
  });

  it('1. Runs "Note to task" with "  meeting notes  " -> 3 steps pass, title is "Meeting Notes", task is "Review Meeting Notes"', () => {
    const template = WORKFLOW_TEMPLATES.find((t) => t.templateId === 'note-to-task');
    const wf = instantiateTemplate(template);

    const result = executeWorkflow(wf, { title: '  meeting notes  ' });

    expect(result.ok).toBe(true);
    expect(result.run.status).toBe('success');
    expect(result.run.logs).toHaveLength(3);
    expect(result.run.logs.every((l) => l.status === 'passed')).toBe(true);
    expect(result.finalContext.title).toBe('Meeting Notes');
    expect(result.finalContext.tasks).toEqual([{ name: 'Review Meeting Notes', done: false }]);
    expect(result.finalContext.notifications).toEqual(['Task created for Meeting Notes']);
  });

  it('2. Run with empty name -> Name error shown; nothing runs', () => {
    const template = WORKFLOW_TEMPLATES.find((t) => t.templateId === 'note-to-task');
    const wf = instantiateTemplate(template);
    wf.name = '   ';

    const result = executeWorkflow(wf, { title: 'demo' });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.field === 'name')).toBe(true);
    expect(result.run).toBeUndefined();
  });

  it('3. Run with no steps -> Error asks for at least one step', () => {
    const wf = {
      id: 'wf_1',
      name: 'Empty workflow',
      description: '',
      triggerType: 'manual',
      enabled: true,
      steps: [],
    };

    const result = executeWorkflow(wf, { title: 'demo' });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.field === 'steps' && /at least one/i.test(e.message))).toBe(
      true
    );
  });

  it('4. Leave task name blank -> Error names the step and field', () => {
    const wf = {
      id: 'wf_2',
      name: 'Missing task name',
      description: '',
      triggerType: 'manual',
      enabled: true,
      steps: [
        {
          id: 'step_1',
          workflowId: 'wf_2',
          order: 0,
          actionType: 'create_task',
          config: { taskName: '   ' },
        },
      ],
    };

    const result = executeWorkflow(wf, { title: 'hello' });

    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].stepNumber).toBe(1);
    expect(result.errors[0].field).toBe('taskName');
    expect(result.errors[0].message).toMatch(/Step 1/i);
    expect(result.errors[0].message).toMatch(/Task name/i);
  });

  it('5. Run format_title with blank input -> Step fails; later steps skipped', () => {
    const template = WORKFLOW_TEMPLATES.find((t) => t.templateId === 'note-to-task');
    const wf = instantiateTemplate(template);

    const result = executeWorkflow(wf, { title: '   ' });

    expect(result.ok).toBe(true);
    expect(result.run.status).toBe('failed');
    expect(result.run.logs[0].status).toBe('failed');
    expect(result.run.logs[1].status).toBe('skipped');
    expect(result.run.logs[2].status).toBe('skipped');
    expect(result.finalContext.tasks).toEqual([]);
  });

  it('6. Urgent filter with "weekly report" -> Condition stops run; later steps skipped', () => {
    const template = WORKFLOW_TEMPLATES.find((t) => t.templateId === 'urgent-filter');
    const wf = instantiateTemplate(template);

    const result = executeWorkflow(wf, { title: 'weekly report' });

    expect(result.ok).toBe(true);
    expect(result.run.status).toBe('stopped');
    expect(result.run.logs[0].status).toBe('passed');
    expect(result.run.logs[1].status).toBe('skipped');
    expect(result.run.logs[2].status).toBe('skipped');
    expect(result.finalContext.tasks).toEqual([]);
    expect(result.finalContext.notifications).toEqual([]);
  });

  it('6b. Urgent filter with "URGENT client bug" -> Case-insensitive match passes all steps', () => {
    const template = WORKFLOW_TEMPLATES.find((t) => t.templateId === 'urgent-filter');
    const wf = instantiateTemplate(template);

    const result = executeWorkflow(wf, { title: 'URGENT client bug' });

    expect(result.ok).toBe(true);
    expect(result.run.status).toBe('success');
    expect(result.run.logs.every((l) => l.status === 'passed')).toBe(true);
    expect(result.finalContext.tasks).toEqual([{ name: 'Handle URGENT client bug', done: false }]);
    expect(result.finalContext.notifications).toEqual(['Urgent item added']);
  });

  it('7. Save, then reload -> Workflow and step order are unchanged', () => {
    const template = WORKFLOW_TEMPLATES.find((t) => t.templateId === 'note-to-task');
    const wf = instantiateTemplate(template);

    const saveRes = saveWorkflows([wf]);
    expect(saveRes.ok).toBe(true);

    const reloaded = loadWorkflows();
    expect(reloaded.warning).toBeNull();
    expect(reloaded.workflows).toHaveLength(1);
    expect(reloaded.workflows[0].name).toBe(wf.name);
    expect(reloaded.workflows[0].steps.map((s) => s.actionType)).toEqual([
      'format_title',
      'create_task',
      'notify',
    ]);
  });

  it('8. Import malformed JSON -> Clear error; existing data kept', () => {
    const template = WORKFLOW_TEMPLATES.find((t) => t.templateId === 'note-to-task');
    const wf = instantiateTemplate(template);
    saveWorkflows([wf]);

    const badJson = parseImportedWorkflowJson('{ bad json');
    expect(badJson.ok).toBe(false);
    expect(badJson.error).toMatch(/invalid json/i);

    const badSchema = parseImportedWorkflowJson(
      JSON.stringify({ name: 'Broken', triggerType: 'manual', steps: [{ actionType: 'eval_code' }] })
    );
    expect(badSchema.ok).toBe(false);
    expect(badSchema.error).toMatch(/unknown or missing actionType/i);

    const loaded = loadWorkflows();
    expect(loaded.workflows).toHaveLength(1);
  });
});

describe('Security, Limits & Placeholder Safety (Section 15)', () => {
  beforeEach(() => {
    globalThis.window = { localStorage: createMemoryStorage() };
  });

  it('rejects Object prototype property names as actionType (own-property check)', () => {
    for (const protoKey of ['toString', 'constructor', 'valueOf']) {
      const wf = {
        id: 'wf_proto',
        name: 'Proto test',
        description: '',
        triggerType: 'manual',
        enabled: true,
        steps: [
          {
            id: 'step_1',
            workflowId: 'wf_proto',
            order: 0,
            actionType: protoKey,
            config: {},
          },
        ],
      };

      const errs = validateWorkflow(wf);
      expect(errs.some((e) => e.field === 'actionType')).toBe(true);

      const res = executeWorkflow(wf, { title: 'hello' });
      expect(res.ok).toBe(false);
    }
  });

  it('replaces {{title}} and {{body}} in a single pass without double-substitution', () => {
    const wf = {
      id: 'wf_single_pass',
      name: 'Single pass',
      description: '',
      triggerType: 'sample_record',
      enabled: true,
      steps: [
        {
          id: 's1',
          workflowId: 'wf_single_pass',
          order: 0,
          actionType: 'notify',
          config: { message: 'Title={{title}} | Body={{body}}' },
        },
      ],
    };

    const res = executeWorkflow(wf, {
      title: 'Literal {{body}} text',
      body: 'Actual Body',
    });

    expect(res.ok).toBe(true);
    expect(res.finalContext.notifications).toEqual([
      'Title=Literal {{body}} text | Body=Actual Body',
    ]);
  });

  it('strips unknown properties from imported JSON and copies only known config fields', () => {
    const untrustedJson = JSON.stringify({
      name: 'Imported safe',
      triggerType: 'manual',
      extraTopLevel: 'should-be-dropped',
      steps: [
        {
          actionType: 'create_task',
          config: {
            taskName: 'Follow up {{title}}',
            evilExtra: 'should-not-exist',
          },
        },
      ],
    });

    const parsed = parseImportedWorkflowJson(untrustedJson);
    expect(parsed.ok).toBe(true);
    expect(parsed.workflow).not.toHaveProperty('extraTopLevel');
    expect(parsed.workflow.steps[0].config).toEqual({ taskName: 'Follow up {{title}}' });
  });

  it('enforces MAX_IMPORT_BYTES (100 KB), MAX_STEPS (20), MAX_INPUT_LENGTH (5000), and MAX_WORKFLOWS (50)', () => {
    const hugeJson = JSON.stringify({
      name: 'Too large',
      triggerType: 'manual',
      steps: [],
      pad: 'x'.repeat(MAX_IMPORT_BYTES + 500),
    });
    const importRes = parseImportedWorkflowJson(hugeJson);
    expect(importRes.ok).toBe(false);
    expect(importRes.error).toMatch(/100 KB/i);

    const tooManyStepsJson = JSON.stringify({
      name: 'Too many steps',
      triggerType: 'manual',
      steps: Array.from({ length: MAX_STEPS + 1 }, () => ({
        actionType: 'format_title',
        config: { mode: 'trim' },
      })),
    });
    const stepsRes = parseImportedWorkflowJson(tooManyStepsJson);
    expect(stepsRes.ok).toBe(false);
    expect(stepsRes.error).toMatch(/20-step limit/i);

    const tpl = instantiateTemplate(WORKFLOW_TEMPLATES[0]);
    const longInputRes = executeWorkflow(tpl, { title: 'a'.repeat(MAX_INPUT_LENGTH + 1) });
    expect(longInputRes.ok).toBe(false);
    expect(longInputRes.errors.some((e) => e.scope === 'input' && /5,000/.test(e.message))).toBe(
      true
    );

    const fifty = Array.from({ length: MAX_WORKFLOWS + 1 }, (_, i) => ({
      ...instantiateTemplate(WORKFLOW_TEMPLATES[0]),
      id: `wf_${i}`,
      name: `WF ${i}`,
    }));
    const saveTooMany = saveWorkflows(fifty);
    expect(saveTooMany.ok).toBe(false);
    expect(saveTooMany.error).toMatch(/50/);
  });

  it('round-trips JSON export/import and handles corrupted localStorage cleanly', () => {
    globalThis.window.localStorage.setItem('flowstate.workflows.v1', '{not valid json');
    const corrupted = loadWorkflows();
    expect(corrupted.workflows).toEqual([]);
    expect(corrupted.warning).toBeTruthy();

    const tpl = instantiateTemplate(WORKFLOW_TEMPLATES[0]);
    const exported = exportWorkflowJson(tpl);
    const imported = parseImportedWorkflowJson(exported);
    expect(imported.ok).toBe(true);
    expect(imported.workflow.name).toBe(tpl.name);
    expect(imported.workflow.steps).toHaveLength(3);
  });
});

describe('workflowReducer State & UX Flows (Section 14 & 16)', () => {
  beforeEach(() => {
    globalThis.window = { localStorage: createMemoryStorage() };
  });

  it('supports template loading, running, stale-run detection, reordering, save, delete, and undo delete', () => {
    let state = createInitialState({ workflows: [], warning: null });

    // Load template
    state = workflowReducer(state, {
      type: 'LOAD_TEMPLATE',
      template: WORKFLOW_TEMPLATES[0],
    });
    expect(state.draftWorkflow.steps).toHaveLength(3);
    expect(state.sampleInput.title).toBe('  meeting notes  ');

    // Run workflow
    state = workflowReducer(state, { type: 'RUN_WORKFLOW' });
    expect(state.lastRunResult?.ok).toBe(true);
    expect(state.isResultStale).toBe(false);
    expect(state.simulatedTasks).toEqual([{ name: 'Review Meeting Notes', done: false }]);

    // Toggle task
    state = workflowReducer(state, { type: 'TOGGLE_TASK', index: 0 });
    expect(state.simulatedTasks[0].done).toBe(true);

    // Edit after run flags result stale
    state = workflowReducer(state, { type: 'MOVE_STEP', index: 1, direction: 1 });
    expect(state.isResultStale).toBe(true);
    expect(state.draftWorkflow.steps.map((s) => s.actionType)).toEqual([
      'format_title',
      'notify',
      'create_task',
    ]);

    // Save workflow
    state = workflowReducer(state, { type: 'SAVE_WORKFLOW' });
    expect(state.savedWorkflows).toHaveLength(1);
    const savedId = state.savedWorkflows[0].id;

    // Delete and Undo Delete
    state = workflowReducer(state, { type: 'DELETE_WORKFLOW', workflowId: savedId });
    expect(state.savedWorkflows).toHaveLength(0);
    expect(state.notice?.canUndoDelete).toBe(true);

    state = workflowReducer(state, { type: 'UNDO_DELETE' });
    expect(state.savedWorkflows).toHaveLength(1);
    expect(state.savedWorkflows[0].id).toBe(savedId);
  });
});
