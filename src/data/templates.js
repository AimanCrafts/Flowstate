import { createId } from '../utils/ids.js';

export const WORKFLOW_TEMPLATES = Object.freeze([
  {
    templateId: 'note-to-task',
    name: 'Note to task',
    description: 'Cleans up a note title, creates a review task, and shows a notification.',
    triggerType: 'manual',
    sampleInput: { title: '  meeting notes  ', body: '' },
    steps: [
      { actionType: 'format_title', config: { mode: 'titlecase' } },
      { actionType: 'create_task', config: { taskName: 'Review {{title}}' } },
      { actionType: 'notify', config: { message: 'Task created for {{title}}' } },
    ],
  },
  {
    templateId: 'urgent-filter',
    name: 'Urgent filter',
    description: 'Creates a task and an alert only when the title contains "urgent".',
    triggerType: 'manual',
    sampleInput: { title: 'urgent client bug', body: '' },
    steps: [
      { actionType: 'condition', config: { field: 'title', contains: 'urgent' } },
      { actionType: 'create_task', config: { taskName: 'Handle {{title}}' } },
      { actionType: 'notify', config: { message: 'Urgent item added' } },
    ],
  },
]);

export function instantiateTemplate(template) {
  const id = createId('wf');
  return {
    id,
    name: template.name,
    description: template.description,
    triggerType: template.triggerType,
    enabled: true,
    steps: template.steps.map((step, order) => ({
      id: createId('step'),
      workflowId: id,
      order,
      actionType: step.actionType,
      config: { ...step.config },
    })),
  };
}

export function createBlankWorkflow() {
  return {
    id: createId('wf'),
    name: '',
    description: '',
    triggerType: 'manual',
    enabled: true,
    steps: [],
  };
}
