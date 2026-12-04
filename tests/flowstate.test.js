import { beforeEach, describe, expect, it } from 'vitest';
import { WORKFLOW_TEMPLATES, instantiateTemplate } from '../src/data/templates.js';
import { executeWorkflow } from '../src/engine/run.js';
import { validateWorkflow } from '../src/engine/validate.js';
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

  it('9. Rejects unsupported placeholders and supports {{body}} with sample_record trigger', () => {
    const invalidWf = {
      id: 'wf_bad_ph',
      name: 'Bad placeholder',
      description: '',
      triggerType: 'manual',
      enabled: true,
      steps: [
        {
          id: 's1',
          workflowId: 'wf_bad_ph',
          order: 0,
          actionType: 'notify',
          config: { message: 'Hello {{secret}}' },
        },
      ],
    };

    const errs = validateWorkflow(invalidWf);
    expect(errs.some((e) => e.field === 'message' && /unsupported placeholder/i.test(e.message))).toBe(
      true
    );

    const recordWf = {
      id: 'wf_rec',
      name: 'Record notifier',
      description: '',
      triggerType: 'sample_record',
      enabled: true,
      steps: [
        {
          id: 's1',
          workflowId: 'wf_rec',
          order: 0,
          actionType: 'condition',
          config: { field: 'body', contains: 'invoice' },
        },
        {
          id: 's2',
          workflowId: 'wf_rec',
          order: 1,
          actionType: 'notify',
          config: { message: '{{title}}: {{body}}' },
        },
      ],
    };

    const res = executeWorkflow(recordWf, {
      title: 'Billing',
      body: 'Monthly invoice ready',
    });
    expect(res.ok).toBe(true);
    expect(res.run.status).toBe('success');
    expect(res.finalContext.notifications).toEqual(['Billing: Monthly invoice ready']);
  });

  it('10. Handles corrupted localStorage gracefully and round-trips JSON export/import', () => {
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
