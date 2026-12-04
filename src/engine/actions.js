/**
 * Safe, sandboxed built-in workflow actions for FlowState.
 * Never executes arbitrary user code or prototype properties.
 */

export const ACTION_META = Object.freeze({
  format_title: Object.freeze({
    type: 'format_title',
    label: 'Format title',
    shortLabel: 'Format Title',
    description: 'Trims whitespace and transforms the title casing.',
    defaultConfig: Object.freeze({ mode: 'titlecase' }),
  }),
  create_task: Object.freeze({
    type: 'create_task',
    label: 'Create task',
    shortLabel: 'Create Task',
    description: 'Adds a simulated task using {{title}} or {{body}}.',
    defaultConfig: Object.freeze({ taskName: '' }),
  }),
  notify: Object.freeze({
    type: 'notify',
    label: 'Show notification',
    shortLabel: 'Notify',
    description: 'Queues a simulated notification message.',
    defaultConfig: Object.freeze({ message: '' }),
  }),
  condition: Object.freeze({
    type: 'condition',
    label: 'Condition',
    shortLabel: 'Condition',
    description: 'Continues only if the chosen field contains a value.',
    defaultConfig: Object.freeze({ field: 'title', contains: '' }),
  }),
});

export const FORMAT_MODES = [
  { value: 'trim', label: 'Trim whitespace only' },
  { value: 'uppercase', label: 'UPPERCASE' },
  { value: 'titlecase', label: 'Title Case' },
];

export const CONDITION_FIELDS = [
  { value: 'title', label: 'Title' },
  { value: 'body', label: 'Body' },
];

export function hasActionMeta(actionType) {
  return typeof actionType === 'string' && Object.hasOwn(ACTION_META, actionType);
}

/**
 * Deep-clones the execution context so each step runs on an isolated snapshot.
 * @param {object} ctx
 * @returns {object}
 */
export function cloneContext(ctx) {
  return {
    title: typeof ctx?.title === 'string' ? ctx.title : '',
    body: typeof ctx?.body === 'string' ? ctx.body : '',
    tasks: Array.isArray(ctx?.tasks) ? ctx.tasks.map((t) => ({ name: t.name, done: Boolean(t.done) })) : [],
    notifications: Array.isArray(ctx?.notifications) ? [...ctx.notifications] : [],
  };
}

/**
 * Safely substitutes {{title}} and {{body}} placeholders in a single pass as plain text.
 * Substituted values are never re-scanned for additional placeholders.
 * @param {string} template
 * @param {object} ctx
 * @returns {string}
 */
export function interpolateTemplate(template, ctx) {
  if (typeof template !== 'string') return '';
  return template.replace(/\{\{\s*(title|body)\s*\}\}/g, (_, key) =>
    key === 'title' ? (ctx?.title ?? '') : (ctx?.body ?? '')
  );
}

function toTitleCase(text) {
  return text.replace(/\S+/g, (word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}

export const actions = Object.freeze({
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
    const needle = contains.trim().toLowerCase();
    const matched = fieldValue.toLowerCase().includes(needle);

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
});
