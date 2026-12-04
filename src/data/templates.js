function createId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const WORKFLOW_TEMPLATES = [
  {
    templateId: 'note-to-task',
    name: 'Note to task',
    description: 'Formats a messy note title into Title Case, creates a review task, and sends a notification.',
    triggerType: 'manual',
    sampleHint: 'Try running with: "  meeting notes  "',
    defaultSampleInput: { title: '  meeting notes  ', body: '' },
    steps: [
      {
        order: 0,
        actionType: 'format_title',
        config: { mode: 'titlecase' },
      },
      {
        order: 1,
        actionType: 'create_task',
        config: { taskName: 'Review {{title}}' },
      },
      {
        order: 2,
        actionType: 'notify',
        config: { message: 'Task created for {{title}}' },
      },
    ],
  },
  {
    templateId: 'urgent-filter',
    name: 'Urgent filter',
    description: 'Checks if a title contains "urgent" before creating a priority task and alerting you.',
    triggerType: 'manual',
    sampleHint: 'Try "urgent client bug" or "weekly report"',
    defaultSampleInput: { title: 'weekly report', body: '' },
    steps: [
      {
        order: 0,
        actionType: 'condition',
        config: { field: 'title', contains: 'urgent' },
      },
      {
        order: 1,
        actionType: 'create_task',
        config: { taskName: 'Handle {{title}}' },
      },
      {
        order: 2,
        actionType: 'notify',
        config: { message: 'Urgent item added' },
      },
    ],
  },
];

/**
 * Instantiates a fresh editable workflow object from a template.
 * @param {object} template
 */
export function instantiateTemplate(template) {
  const workflowId = createId('wf');
  return {
    id: workflowId,
    name: template.name,
    description: template.description,
    triggerType: template.triggerType,
    enabled: true,
    steps: template.steps.map((step, index) => ({
      id: createId('step'),
      workflowId,
      order: index,
      actionType: step.actionType,
      config: { ...step.config },
    })),
  };
}

export function createBlankWorkflow() {
  const workflowId = createId('wf');
  return {
    id: workflowId,
    name: '',
    description: '',
    triggerType: 'manual',
    enabled: true,
    steps: [],
  };
}
