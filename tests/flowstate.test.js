import { beforeEach, describe, expect, it } from 'vitest';
import {
  WORKFLOW_TEMPLATES,
  createBlankWorkflow,
  instantiateTemplate,
} from '../src/data/templates.js';
import { executeWorkflow } from '../src/engine/run.js';
import { findInvalidPlaceholders, validateWorkflow } from '../src/engine/validate.js';
import {
  MAX_IMPORT_BYTES,
  MAX_INPUT_LENGTH,
  MAX_OUTPUT_LENGTH,
  MAX_STEPS,
  MAX_WORKFLOWS,
} from '../src/utils/limits.js';
import {
  createInitialState,
  isDirty,
  isRunStale,
  isSaved,
  selectErrors,
  workflowReducer,
} from '../src/state/workflowReducer.js';
import {
  STORAGE_KEY,
  exportWorkflowJson,
  loadWorkflows,
  parseImportedWorkflowJson,
  saveWorkflows,
} from '../src/storage.js';

function memoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

const template = (id) => WORKFLOW_TEMPLATES.find((item) => item.templateId === id);
const noteToTask = () => instantiateTemplate(template('note-to-task'));
const urgentFilter = () => instantiateTemplate(template('urgent-filter'));

function workflowWith(steps, overrides = {}) {
  return {
    id: 'wf_test',
    name: 'Test workflow',
    description: '',
    triggerType: 'manual',
    enabled: true,
    steps: steps.map((step, order) => ({
      id: `step_${order}`,
      workflowId: 'wf_test',
      order,
      ...step,
    })),
    ...overrides,
  };
}

function freshState(workflows = []) {
  return createInitialState({ workflows, warning: null }, createBlankWorkflow());
}

const apply = (state, ...actions) => actions.reduce(workflowReducer, state);

beforeEach(() => {
  globalThis.window = { localStorage: memoryStorage() };
});

describe('Acceptance tests (proposal section 11)', () => {
  it('runs Note to task with "  meeting notes  ": 3 steps pass, title and task are formatted', () => {
    const result = executeWorkflow(noteToTask(), { title: '  meeting notes  ' });

    expect(result.ok).toBe(true);
    expect(result.run.status).toBe('success');
    expect(result.run.logs.map((log) => log.status)).toEqual(['passed', 'passed', 'passed']);
    expect(result.finalContext.title).toBe('Meeting Notes');
    expect(result.finalContext.tasks).toEqual([{ name: 'Review Meeting Notes', done: false }]);
    expect(result.finalContext.notifications).toEqual(['Task created for Meeting Notes']);
  });

  it('shows a name error and runs nothing when the name is empty', () => {
    const result = executeWorkflow({ ...noteToTask(), name: '   ' }, { title: 'demo' });

    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => error.field === 'name')).toBe(true);
    expect(result.run).toBeUndefined();
  });

  it('asks for at least one step when there are none', () => {
    const result = executeWorkflow(workflowWith([]), { title: 'demo' });

    expect(result.ok).toBe(false);
    expect(
      result.errors.some(
        (error) => error.field === 'steps' && /at least one step/i.test(error.message)
      )
    ).toBe(true);
  });

  it('names the step and the field when a task name is blank', () => {
    const result = executeWorkflow(
      workflowWith([{ actionType: 'create_task', config: { taskName: '   ' } }]),
      { title: 'hello' }
    );

    expect(result.ok).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({ stepNumber: 1, field: 'taskName' });
    expect(result.errors[0].message).toMatch(/Step 1/);
    expect(result.errors[0].message).toMatch(/Task name/);
  });

  it('fails format_title on blank input and skips the later steps', () => {
    const result = executeWorkflow(noteToTask(), { title: '   ' });

    expect(result.ok).toBe(true);
    expect(result.run.status).toBe('failed');
    expect(result.run.logs.map((log) => log.status)).toEqual(['failed', 'skipped', 'skipped']);
    expect(result.run.logs[0].message).toMatch(/empty/i);
    expect(result.finalContext.tasks).toEqual([]);
  });

  it('stops Urgent filter on "weekly report" and skips the later steps', () => {
    const result = executeWorkflow(urgentFilter(), { title: 'weekly report' });

    expect(result.ok).toBe(true);
    expect(result.run.status).toBe('stopped');
    expect(result.run.logs.map((log) => log.status)).toEqual(['passed', 'skipped', 'skipped']);
    expect(result.finalContext.tasks).toEqual([]);
    expect(result.finalContext.notifications).toEqual([]);
  });

  it('matches the Urgent filter condition case-insensitively', () => {
    const result = executeWorkflow(urgentFilter(), { title: 'URGENT client bug' });

    expect(result.run.status).toBe('success');
    expect(result.finalContext.tasks).toEqual([{ name: 'Handle URGENT client bug', done: false }]);
    expect(result.finalContext.notifications).toEqual(['Urgent item added']);
  });

  it('keeps the workflow and step order unchanged after save and reload', () => {
    let state = apply(freshState(), {
      type: 'LOAD_TEMPLATE',
      template: template('note-to-task'),
      workflow: noteToTask(),
    });
    const [first, second] = state.draft.steps;
    state = apply(
      state,
      { type: 'MOVE_STEP', stepId: second.id, direction: -1 },
      { type: 'SAVE_WORKFLOW' }
    );
    expect(saveWorkflows(state.savedWorkflows).ok).toBe(true);

    const reloaded = loadWorkflows();
    expect(reloaded.warning).toBeNull();
    expect(reloaded.workflows).toEqual(state.savedWorkflows);
    expect(reloaded.workflows[0].steps.map((step) => step.id)).toEqual([
      second.id,
      first.id,
      state.draft.steps[2].id,
    ]);
  });

  it('rejects malformed JSON with a clear error and keeps existing data', () => {
    saveWorkflows([noteToTask()]);

    const badSyntax = parseImportedWorkflowJson('{ bad json');
    expect(badSyntax).toMatchObject({ ok: false });
    expect(badSyntax.error).toMatch(/invalid json/i);

    const badAction = parseImportedWorkflowJson(
      JSON.stringify({ name: 'Broken', steps: [{ actionType: 'eval_code' }] })
    );
    expect(badAction.ok).toBe(false);
    expect(badAction.error).toMatch(/unknown or missing actionType/i);

    expect(loadWorkflows().workflows).toHaveLength(1);
  });
});

describe('Security and limits (proposal section 15)', () => {
  it('rejects Object prototype names as action types', () => {
    for (const actionType of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
      const workflow = workflowWith([{ actionType, config: {} }]);
      expect(validateWorkflow(workflow).some((error) => error.field === 'actionType')).toBe(true);
      expect(executeWorkflow(workflow, { title: 'x' }).ok).toBe(false);
    }
  });

  it('fills {{title}} and {{body}} in a single pass', () => {
    const result = executeWorkflow(
      workflowWith([{ actionType: 'notify', config: { message: 'T={{title}} B={{ body }}' } }], {
        triggerType: 'sample_record',
      }),
      { title: 'has {{body}} inside', body: 'real body' }
    );
    expect(result.finalContext.notifications).toEqual(['T=has {{body}} inside B=real body']);
  });

  it('caps text that repeated placeholders expand, and skips the later steps', () => {
    const title = 'a'.repeat(MAX_INPUT_LENGTH);
    const run = (count) =>
      executeWorkflow(
        workflowWith([
          { actionType: 'create_task', config: { taskName: '{{title}}'.repeat(count) } },
          { actionType: 'notify', config: { message: 'done' } },
        ]),
        { title }
      );

    const atLimit = run(MAX_OUTPUT_LENGTH / MAX_INPUT_LENGTH);
    expect(atLimit.run.status).toBe('success');
    expect(atLimit.finalContext.tasks[0].name).toHaveLength(MAX_OUTPUT_LENGTH);

    const overLimit = run(MAX_OUTPUT_LENGTH / MAX_INPUT_LENGTH + 1);
    expect(overLimit.run.logs.map((log) => log.status)).toEqual(['failed', 'skipped']);
    expect(overLimit.run.logs[0].message).toMatch(/Task name is over the 10,000-character limit/);
    expect(overLimit.finalContext.tasks).toEqual([]);
  });

  it('only allows the {{title}} and {{body}} placeholders', () => {
    expect(findInvalidPlaceholders('Hi {{title}} {{ body }}')).toEqual([]);
    expect(findInvalidPlaceholders('{{name}}')).toEqual(['{{name}}']);
    expect(findInvalidPlaceholders('{{title}')).toHaveLength(1);
    const result = executeWorkflow(
      workflowWith([{ actionType: 'create_task', config: { taskName: 'Do {{constructor}}' } }]),
      { title: 'x' }
    );
    expect(result.ok).toBe(false);
    expect(result.errors[0].message).toMatch(/Only \{\{title\}\} and \{\{body\}\}/);
  });

  it('copies only known fields from imported JSON', () => {
    const parsed = parseImportedWorkflowJson(
      '{"name":"Imported","extra":"dropped","__proto__":{"polluted":true},' +
        '"steps":[{"actionType":"create_task","config":{"taskName":"Follow up","evil":1,"__proto__":{"polluted":true}}}]}'
    );
    expect(parsed.ok).toBe(true);
    expect(Object.keys(parsed.workflow).sort()).toEqual(
      ['description', 'enabled', 'id', 'name', 'steps', 'triggerType'].sort()
    );
    expect(parsed.workflow.steps[0].config).toEqual({ taskName: 'Follow up' });
    expect({}.polluted).toBeUndefined();
  });

  it('returns an error instead of throwing for values that cannot be stringified', () => {
    const crafted = [
      '{"name":"x","triggerType":{"toString":1},"steps":[]}',
      '{"name":"x","steps":[{"actionType":"format_title","config":{"mode":{"toString":1}}}]}',
      '{"schema":{"toString":1},"workflow":{"name":"x","steps":[]}}',
    ];
    for (const json of crafted) {
      const result = parseImportedWorkflowJson(json);
      expect(result.ok).toBe(false);
      expect(result.error.length).toBeLessThan(200);
    }
  });

  it('enforces the import size, step count and text length limits', () => {
    const tooBig = parseImportedWorkflowJson(
      JSON.stringify({ name: 'x', steps: [], pad: 'x'.repeat(MAX_IMPORT_BYTES) })
    );
    expect(tooBig.error).toMatch(/100 KB/);

    const tooManySteps = parseImportedWorkflowJson(
      JSON.stringify({
        name: 'x',
        steps: Array.from({ length: MAX_STEPS + 1 }, () => ({ actionType: 'format_title' })),
      })
    );
    expect(tooManySteps.error).toMatch(/20-step limit/);

    const longText = parseImportedWorkflowJson(
      JSON.stringify({
        name: 'x',
        steps: [{ actionType: 'notify', config: { message: 'm'.repeat(MAX_INPUT_LENGTH + 1) } }],
      })
    );
    expect(longText.ok).toBe(false);
    expect(longText.error).toMatch(/5,000-character limit/);

    const longInput = executeWorkflow(noteToTask(), { title: 'a'.repeat(MAX_INPUT_LENGTH + 1) });
    expect(
      longInput.errors.some((error) => error.scope === 'input' && /5,000/.test(error.message))
    ).toBe(true);

    const many = Array.from({ length: MAX_WORKFLOWS + 1 }, (_, i) => ({
      ...noteToTask(),
      id: `wf_${i}`,
    }));
    expect(saveWorkflows(many)).toMatchObject({ ok: false });
  });

  it('refuses to save step text over the limit instead of truncating it on reload', () => {
    const state = apply(
      freshState(),
      { type: 'UPDATE_WORKFLOW', patch: { name: 'Long' } },
      { type: 'ADD_STEP', actionType: 'notify', stepId: 'step_long' },
      {
        type: 'UPDATE_STEP_CONFIG',
        stepId: 'step_long',
        patch: { message: 'm'.repeat(MAX_INPUT_LENGTH + 1) },
      },
      { type: 'SAVE_WORKFLOW' }
    );
    expect(state.savedWorkflows).toHaveLength(0);
    expect(state.notice.type).toBe('error');
    expect(selectErrors(state).some((error) => error.field === 'message')).toBe(true);
  });

  it('respects step order from imported JSON', () => {
    const parsed = parseImportedWorkflowJson(
      JSON.stringify({
        name: 'Ordered',
        steps: [
          { order: 1, actionType: 'notify', config: { message: 'second' } },
          { order: 0, actionType: 'format_title', config: { mode: 'trim' } },
        ],
      })
    );
    expect(parsed.workflow.steps.map((step) => step.actionType)).toEqual([
      'format_title',
      'notify',
    ]);
  });

  it('round-trips export and import', () => {
    const original = noteToTask();
    const imported = parseImportedWorkflowJson(exportWorkflowJson(original));
    expect(imported.ok).toBe(true);
    expect(imported.workflow.name).toBe(original.name);
    expect(imported.workflow.steps.map((step) => step.config)).toEqual(
      original.steps.map((step) => step.config)
    );
  });

  it('recovers from corrupted storage and repairs duplicate ids', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not json');
    const corrupted = loadWorkflows();
    expect(corrupted.workflows).toEqual([]);
    expect(corrupted.warning).toMatch(/corrupted/);

    const duplicate = { ...noteToTask(), id: 'wf_dup' };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([duplicate, duplicate, 'junk']));
    const repaired = loadWorkflows();
    expect(repaired.workflows).toHaveLength(2);
    expect(new Set(repaired.workflows.map((workflow) => workflow.id)).size).toBe(2);
    expect(repaired.warning).toMatch(/1 saved workflow was unreadable/);
  });

  it('handles storage that throws', () => {
    globalThis.window = {
      get localStorage() {
        throw new Error('blocked');
      },
    };
    expect(loadWorkflows().workflows).toEqual([]);
    expect(saveWorkflows([]).ok).toBe(false);
  });
});

describe('Builder state (useReducer)', () => {
  it('is pure: the same action on the same state gives the same result', () => {
    const state = freshState();
    const action = { type: 'ADD_STEP', actionType: 'create_task', stepId: 'step_a' };
    expect(workflowReducer(state, action)).toEqual(workflowReducer(state, action));

    const loaded = apply(state, {
      type: 'LOAD_TEMPLATE',
      template: template('note-to-task'),
      workflow: noteToTask(),
    });
    const run = { type: 'RUN_WORKFLOW', runId: 'run_1' };
    expect(workflowReducer(loaded, run)).toEqual(workflowReducer(loaded, run));
  });

  it('loads a template with its sample input and runs it', () => {
    const state = apply(
      freshState(),
      { type: 'LOAD_TEMPLATE', template: template('note-to-task'), workflow: noteToTask() },
      { type: 'RUN_WORKFLOW', runId: 'run_1' }
    );
    expect(state.sampleInput.title).toBe('  meeting notes  ');
    expect(state.lastRun.run.status).toBe('success');
    expect(state.tasks).toEqual([{ name: 'Review Meeting Notes', done: false }]);
    expect(isDirty(state)).toBe(false);
    expect(isSaved(state)).toBe(false);
  });

  it('marks results stale when steps or input change, and fresh again when reverted', () => {
    let state = apply(
      freshState(),
      { type: 'LOAD_TEMPLATE', template: template('urgent-filter'), workflow: urgentFilter() },
      { type: 'RUN_WORKFLOW', runId: 'run_1' }
    );
    expect(isRunStale(state)).toBe(false);

    state = apply(state, { type: 'UPDATE_WORKFLOW', patch: { name: 'Renamed' } });
    expect(isRunStale(state)).toBe(false);

    state = apply(state, { type: 'UPDATE_SAMPLE_INPUT', patch: { title: 'weekly report' } });
    expect(isRunStale(state)).toBe(true);

    state = apply(state, { type: 'UPDATE_SAMPLE_INPUT', patch: { title: 'urgent client bug' } });
    expect(isRunStale(state)).toBe(false);
  });

  it('keeps unresolved validation errors visible while the user fixes them', () => {
    let state = apply(
      freshState(),
      { type: 'ADD_STEP', actionType: 'create_task', stepId: 'step_a' },
      { type: 'RUN_WORKFLOW', runId: 'run_1' }
    );
    expect(state.lastRun).toBeNull();
    expect(
      selectErrors(state)
        .map((error) => error.field)
        .sort()
    ).toEqual(['name', 'taskName']);

    state = apply(state, { type: 'UPDATE_WORKFLOW', patch: { name: 'Fixed' } });
    expect(selectErrors(state).map((error) => error.field)).toEqual(['taskName']);

    state = apply(
      state,
      { type: 'UPDATE_STEP_CONFIG', stepId: 'step_a', patch: { taskName: 'Do it' } },
      { type: 'RUN_WORKFLOW', runId: 'run_2' }
    );
    expect(selectErrors(state)).toEqual([]);
    expect(state.lastRun.run.status).toBe('success');
  });

  it('saves, deletes and restores a workflow with undo', () => {
    let state = apply(
      freshState(),
      { type: 'LOAD_TEMPLATE', template: template('note-to-task'), workflow: noteToTask() },
      { type: 'SAVE_WORKFLOW' }
    );
    const savedId = state.draft.id;
    expect(isSaved(state)).toBe(true);
    expect(isDirty(state)).toBe(false);

    state = apply(state, {
      type: 'DELETE_WORKFLOW',
      workflowId: savedId,
      fallback: createBlankWorkflow(),
    });
    expect(state.savedWorkflows).toHaveLength(0);
    expect(state.notice.undo).toBe(true);

    state = apply(state, { type: 'UNDO_DELETE' });
    expect(state.savedWorkflows.map((workflow) => workflow.id)).toEqual([savedId]);
    expect(state.draft.id).toBe(savedId);
  });

  it('does not replace unsaved edits or keep foreign run results when undoing a delete', () => {
    const a = { ...noteToTask(), name: 'A' };
    const b = { ...urgentFilter(), name: 'B' };
    let state = apply(
      freshState([a, b]),
      { type: 'SELECT_WORKFLOW', workflowId: b.id },
      { type: 'RUN_WORKFLOW', runId: 'run_b' },
      { type: 'DELETE_WORKFLOW', workflowId: a.id, fallback: createBlankWorkflow() },
      { type: 'UPDATE_WORKFLOW', patch: { name: 'B edited' } },
      { type: 'UNDO_DELETE' }
    );
    expect(state.savedWorkflows.map((workflow) => workflow.id)).toEqual([a.id, b.id]);
    expect(state.draft.name).toBe('B edited');
    expect(state.lastRun.run.workflowId).toBe(b.id);
  });

  it('opens an imported workflow without saving it when the name is blank', () => {
    const parsed = parseImportedWorkflowJson(JSON.stringify({ name: '   ', steps: [] }));
    const state = apply(freshState(), { type: 'IMPORT_WORKFLOW', workflow: parsed.workflow });
    expect(state.savedWorkflows).toHaveLength(0);
    expect(state.notice.type).toBe('error');
    expect(isDirty(state)).toBe(true);
    expect(selectErrors(state).some((error) => error.field === 'name')).toBe(true);
  });

  it('imports and saves a valid workflow', () => {
    const parsed = parseImportedWorkflowJson(exportWorkflowJson(noteToTask()));
    const state = apply(freshState(), { type: 'IMPORT_WORKFLOW', workflow: parsed.workflow });
    expect(state.savedWorkflows).toHaveLength(1);
    expect(state.draft.id).toBe(parsed.workflow.id);
  });

  it('ignores unknown fields in edit actions', () => {
    const state = apply(
      freshState(),
      { type: 'UPDATE_WORKFLOW', patch: { id: 'hijack', steps: 'bad', triggerType: 'cron' } },
      { type: 'ADD_STEP', actionType: 'toString', stepId: 'step_x' }
    );
    expect(state.draft.id).not.toBe('hijack');
    expect(state.draft.steps).toEqual([]);
    expect(state.draft.triggerType).toBe('manual');
  });

  it('stops adding steps at the limit', () => {
    let state = freshState();
    for (let i = 0; i <= MAX_STEPS; i += 1) {
      state = workflowReducer(state, {
        type: 'ADD_STEP',
        actionType: 'format_title',
        stepId: `s${i}`,
      });
    }
    expect(state.draft.steps).toHaveLength(MAX_STEPS);
    expect(state.notice.type).toBe('error');
  });

  it('opens the last opened workflow on start and syncs changes from another tab', () => {
    const a = { ...noteToTask(), name: 'A' };
    const b = { ...urgentFilter(), name: 'B' };
    let state = createInitialState(
      { workflows: [a, b], warning: null },
      createBlankWorkflow(),
      b.id
    );
    expect(state.draft.id).toBe(b.id);

    const renamed = { ...b, name: 'B from other tab' };
    state = apply(state, { type: 'SYNC_SAVED', workflows: [a, renamed] });
    expect(state.draft.name).toBe('B from other tab');
    expect(isDirty(state)).toBe(false);
  });
});
