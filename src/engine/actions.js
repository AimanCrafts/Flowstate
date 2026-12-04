/**
 * Safe, sandboxed built-in workflow actions for FlowState.
 * Never executes arbitrary user code.
 */

export const ACTION_META = {
  format_title: {
    type: 'format_title',
    label: 'Format title',
    shortLabel: 'Format Title',
    description: 'Trims whitespace and transforms the title casing.',
    defaultConfig: { mode: 'titlecase' },
  },
  create_task: {
    type: 'create_task',
    label: 'Create task',
    shortLabel: 'Create Task',
    description: 'Adds a new task item using {{title}} or {{body}}.',
    defaultConfig: { taskName: '' },
  },
  notify: {
    type: 'notify',
    label: 'Show notification',
    shortLabel: 'Notify',
    description: 'Displays a simulated notification message.',
    defaultConfig: { message: '' },
  },
  condition: {
    type: 'condition',
    label: 'Condition',
    shortLabel: 'Condition',
    description: 'Continues only if the selected field contains a value.',
    defaultConfig: { field: 'title', contains: '' },
  },
};

export const FORMAT_MODES = [
  { value: 'trim', label: 'Trim whitespace only' },
  { value: 'uppercase', label: 'UPPERCASE' },
  { value: 'titlecase', label: 'Title Case' },
];

export const CONDITION_FIELDS = [
  { value: 'title', label: 'Title' },
  { value: 'body', label: 'Body' },
];

export const hasOwnAction = (actionType) =>
  typeof actionType === 'string' && Object.hasOwn(ACTION_META, actionType);

/**
 * Deep-clones the execution context so each step works on an isolated snapshot.
 * @param {object} ctx
 * @returns {object}
 */
export function cloneContext(ctx) {
  return {
    title: typeof ctx?.title === 'string' ? ctx.title : '',
    body: typeof ctx?.body === 'string' ? ctx.body : '',
    tasks: Array.isArray(ctx?.tasks) ? ctx.tasks.map((t) => ({ ...t })) : [],
    notifications: Array.isArray(ctx?.notifications) ? [...ctx.notifications] : [],
  };
}

/**
 * Safely substitutes {{title}} and {{body}} placeholders as plain text.
 * @param {string} template
 * @param {object} ctx
 * @returns {string}
 */
export function interpolateTemplate(template, ctx) {
  if (typeof template !== 'string') return '';
  return template.replace(/\{\{\s*(title|body)\s*\}\}/g, (_match, field) => ctx[field] ?? '');
}

function toTitleCase(text) {
  return text.replace(/\S+/g, (word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}

export const actions = {
  format_title(ctx, config) {
    const nextCtx = cloneContext(ctx);
    const trimmed = nextCtx.title.trim();

    if (!trimmed) {
      throw new Error('Cannot format title because the input title is empty.');
    }

    const mode = config?.mode;
    if (mode === 'trim') {
      nextCtx.title = trimmed;
    } else if (mode === 'uppercase') {
      nextCtx.title = trimmed.toUpperCase();
    } else if (mode === 'titlecase') {
      nextCtx.title = toTitleCase(trimmed);
    } else {
      throw new Error(`Unknown format mode "${mode}".`);
    }

    return {
      ctx: nextCtx,
      stop: false,
      message: `Formatted title (${mode}): "${nextCtx.title}"`,
    };
  },

  create_task(ctx, config) {
    const nextCtx = cloneContext(ctx);
    const rawName = typeof config?.taskName === 'string' ? config.taskName : '';
    if (!rawName.trim()) {
      throw new Error('Task name cannot be blank.');
    }

    const resolvedName = interpolateTemplate(rawName, nextCtx).trim();
    if (!resolvedName) {
      throw new Error('Resolved task name is blank after filling placeholders.');
    }

    const task = { name: resolvedName, done: false };
    nextCtx.tasks.push(task);

    return {
      ctx: nextCtx,
      stop: false,
      message: `Created task "${task.name}"`,
    };
  },

  notify(ctx, config) {
    const nextCtx = cloneContext(ctx);
    const rawMessage = typeof config?.message === 'string' ? config.message : '';
    if (!rawMessage.trim()) {
      throw new Error('Notification message cannot be blank.');
    }

    const resolvedMessage = interpolateTemplate(rawMessage, nextCtx).trim();
    if (!resolvedMessage) {
      throw new Error('Resolved notification message is blank after filling placeholders.');
    }

    nextCtx.notifications.push(resolvedMessage);

    return {
      ctx: nextCtx,
      stop: false,
      message: `Notification queued: "${resolvedMessage}"`,
    };
  },

  condition(ctx, config) {
    const nextCtx = cloneContext(ctx);
    const field = config?.field === 'body' ? 'body' : 'title';
    const contains = typeof config?.contains === 'string' ? config.contains : '';

    if (!contains.trim()) {
      throw new Error('Condition match text cannot be blank.');
    }

    const fieldValue = String(nextCtx[field] ?? '');
    const matched = fieldValue.toLowerCase().includes(contains.trim().toLowerCase());

    if (!matched) {
      return {
        ctx: nextCtx,
        stop: true,
        message: `Condition not met: ${field} ("${fieldValue}") does not contain "${contains.trim()}". Workflow stopped.`,
      };
    }

    return {
      ctx: nextCtx,
      stop: false,
      message: `Condition passed: ${field} contains "${contains.trim()}".`,
    };
  },
};
