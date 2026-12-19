import { MAX_OUTPUT_LENGTH, formatCount } from '../utils/limits.js';

export const ACTION_META = Object.freeze({
  format_title: Object.freeze({
    label: 'Format title',
    shortLabel: 'Format title',
    hint: 'Trim the title and change its case',
    primaryField: 'mode',
    defaultConfig: Object.freeze({ mode: 'titlecase' }),
  }),
  create_task: Object.freeze({
    label: 'Create task',
    shortLabel: 'Create task',
    hint: 'Add a task to the simulated task list',
    primaryField: 'taskName',
    defaultConfig: Object.freeze({ taskName: '' }),
  }),
  notify: Object.freeze({
    label: 'Show notification',
    shortLabel: 'Notify',
    hint: 'Show a simulated notification',
    primaryField: 'message',
    defaultConfig: Object.freeze({ message: '' }),
  }),
  condition: Object.freeze({
    label: 'Condition',
    shortLabel: 'Condition',
    hint: 'Continue only if a field contains some text',
    primaryField: 'contains',
    defaultConfig: Object.freeze({ field: 'title', contains: '' }),
  }),
});

export const ACTION_TYPES = Object.freeze(Object.keys(ACTION_META));

export const FORMAT_MODES = Object.freeze([
  { value: 'trim', label: 'Trim only' },
  { value: 'uppercase', label: 'UPPERCASE' },
  { value: 'titlecase', label: 'Title Case' },
]);

export const FORMAT_MODE_VALUES = new Set(FORMAT_MODES.map((mode) => mode.value));

export const CONDITION_FIELDS = Object.freeze([
  { value: 'title', label: 'Title' },
  { value: 'body', label: 'Body' },
]);

export function isKnownAction(actionType) {
  return typeof actionType === 'string' && Object.hasOwn(ACTION_META, actionType);
}

export function cloneContext(ctx) {
  return {
    title: typeof ctx?.title === 'string' ? ctx.title : '',
    body: typeof ctx?.body === 'string' ? ctx.body : '',
    tasks: Array.isArray(ctx?.tasks)
      ? ctx.tasks.map((task) => ({ name: String(task?.name ?? ''), done: Boolean(task?.done) }))
      : [],
    notifications: Array.isArray(ctx?.notifications) ? ctx.notifications.map(String) : [],
  };
}

const PLACEHOLDER = /\{\{\s*(title|body)\s*\}\}/g;

export function fillPlaceholders(text, ctx) {
  if (typeof text !== 'string') return '';
  return text.replace(PLACEHOLDER, (_, key) => (key === 'title' ? ctx.title : ctx.body));
}

function toTitleCase(text) {
  return text.replace(/\S+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

function requireText(value, message) {
  const text = typeof value === 'string' ? value : '';
  if (!text.trim()) throw new Error(message);
  return text;
}

// Repeated placeholders can expand a small template into megabytes of text, so the result is capped.
function renderText(template, ctx, label) {
  const text = fillPlaceholders(template, ctx).trim();
  if (!text) throw new Error(`${label} is blank after filling in placeholders.`);
  if (text.length > MAX_OUTPUT_LENGTH) {
    throw new Error(
      `${label} is over the ${formatCount(MAX_OUTPUT_LENGTH)}-character limit after filling in placeholders.`
    );
  }
  return text;
}

export const actions = Object.freeze({
  format_title(ctx, config) {
    const next = cloneContext(ctx);
    const trimmed = next.title.trim();
    if (!trimmed) throw new Error('The title is empty, so there is nothing to format.');

    const mode = FORMAT_MODES.find((option) => option.value === config?.mode);
    if (!mode) throw new Error('Choose a valid format mode.');

    if (mode.value === 'uppercase') next.title = trimmed.toUpperCase();
    else if (mode.value === 'titlecase') next.title = toTitleCase(trimmed);
    else next.title = trimmed;

    return { ctx: next, stop: false, message: `Formatted the title as ${mode.label}.` };
  },

  create_task(ctx, config) {
    const next = cloneContext(ctx);
    const template = requireText(config?.taskName, 'Task name is blank.');
    const name = renderText(template, next, 'Task name');

    next.tasks.push({ name, done: false });
    return { ctx: next, stop: false, message: `Created task "${name}".` };
  },

  notify(ctx, config) {
    const next = cloneContext(ctx);
    const template = requireText(config?.message, 'Notification message is blank.');
    const message = renderText(template, next, 'Notification message');

    next.notifications.push(message);
    return { ctx: next, stop: false, message: `Showed notification "${message}".` };
  },

  condition(ctx, config) {
    const next = cloneContext(ctx);
    const field = config?.field;
    if (field !== 'title' && field !== 'body') throw new Error('Field must be title or body.');

    const needle = requireText(config?.contains, 'Match text is blank.').trim();
    const label = field === 'title' ? 'Title' : 'Body';

    if (!next[field].toLowerCase().includes(needle.toLowerCase())) {
      return {
        ctx: next,
        stop: true,
        message: `${label} does not contain "${needle}", so the run stopped here.`,
      };
    }
    return {
      ctx: next,
      stop: false,
      message: `${label} contains "${needle}", so the run continues.`,
    };
  },
});
