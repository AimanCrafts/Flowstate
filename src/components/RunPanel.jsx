import { ArrowRight, Bell, CheckSquare, PauseCircle, Play, RefreshCw, XCircle } from 'lucide-react';
import { ACTION_META } from '../engine/actions.js';
import { BUTTON, inputClass, LABEL, PANEL, SECTION_LABEL, STICKY_PANEL } from './shared/styles.js';
import { CharCount, FieldError, Kbd, StatusBadge } from './shared/ui.jsx';

const EXAMPLES = Object.freeze({
  manual: [
    { title: '  meeting notes  ', body: '' },
    { title: 'urgent client bug', body: '' },
    { title: 'weekly report', body: '' },
  ],
  sample_record: [
    { title: 'urgent: checkout is down', body: 'Customers see an error when they pay.' },
    { title: 'weekly report', body: 'Numbers for the Monday sync.' },
  ],
});

const SUMMARY_TONE = Object.freeze({
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  stopped: 'border-amber-200 bg-amber-50 text-amber-900',
  failed: 'border-rose-200 bg-rose-50 text-rose-900',
});

function haltIndex(run) {
  if (run.status === 'failed') return run.logs.findIndex((log) => log.status === 'failed');
  if (run.status === 'stopped') return run.logs.map((log) => log.status).lastIndexOf('passed');
  return -1;
}

function summarize(run) {
  const index = haltIndex(run);
  if (run.status === 'success') return `All ${run.logs.length} steps ran.`;
  if (run.status === 'stopped') return `Stopped at step ${index + 1}: the condition was not met.`;
  return `Failed at step ${index + 1}. Later steps were skipped.`;
}

function contextJson(ctx, showBody) {
  const { body, ...rest } = ctx;
  return JSON.stringify(showBody ? { ...rest, body } : rest, null, 2);
}

function LogCard({ log, index, halted, showBody }) {
  const label = ACTION_META[log.actionType]?.label ?? 'Unknown action';
  const badge = halted && log.status === 'passed' ? 'stopped' : log.status;
  const titleChanged = log.output && log.input.title !== log.output.title;

  return (
    <li
      className={`rounded-lg border p-2.5 ${
        log.status === 'failed'
          ? 'border-rose-200'
          : halted
            ? 'border-amber-200'
            : 'border-slate-200'
      } ${log.status === 'skipped' ? 'bg-slate-50' : 'bg-white'}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-900">
          {index + 1}. {label}
        </span>
        <StatusBadge status={badge} />
      </div>
      <p className="mt-1 text-xs break-words text-slate-700">{log.message}</p>

      {titleChanged && (
        <p className="mt-1.5 flex flex-wrap items-center gap-1 text-xs">
          <span className="sr-only">Title changed from</span>
          <code className="rounded bg-slate-100 px-1 py-0.5 whitespace-pre-wrap text-slate-700">
            {log.input.title || '(empty)'}
          </code>
          <ArrowRight className="h-3 w-3 text-slate-500" aria-hidden="true" />
          <span className="sr-only">to</span>
          <code className="rounded bg-emerald-50 px-1 py-0.5 font-semibold whitespace-pre-wrap text-emerald-900">
            {log.output.title}
          </code>
        </p>
      )}

      {log.status !== 'skipped' && (
        <details className="mt-1.5" open={log.status === 'failed'}>
          <summary className="cursor-pointer text-xs text-slate-600 hover:text-slate-900">
            Input and output
          </summary>
          <div className="mt-1.5 grid gap-1.5">
            {[
              ['Input', contextJson(log.input, showBody)],
              [
                'Output',
                log.output ? contextJson(log.output, showBody) : 'None, because the step failed.',
              ],
            ].map(([heading, text]) => (
              <div key={heading} className="rounded-md bg-slate-50 p-2">
                <p className="text-[11px] font-semibold tracking-wide text-slate-600 uppercase">
                  {heading}
                </p>
                <pre className="mt-1 overflow-x-auto text-[11px] leading-snug whitespace-pre-wrap break-words text-slate-800">
                  {text}
                </pre>
              </div>
            ))}
          </div>
        </details>
      )}
    </li>
  );
}

function Outputs({ finalContext, tasks, showBody, runId, onToggleTask }) {
  return (
    <section aria-labelledby="outputs-heading" className="rounded-lg border border-slate-200 p-3">
      <h3 id="outputs-heading" className={SECTION_LABEL}>
        Output <span className="font-normal normal-case">(simulated, only inside this app)</span>
      </h3>
      <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
        <dt className="text-slate-600">Title</dt>
        <dd className="font-medium break-words whitespace-pre-wrap text-slate-900">
          {finalContext.title || '(empty)'}
        </dd>
        {showBody && (
          <>
            <dt className="text-slate-600">Body</dt>
            <dd className="break-words whitespace-pre-wrap text-slate-900">
              {finalContext.body || '(empty)'}
            </dd>
          </>
        )}
      </dl>

      <h4 className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
        <CheckSquare className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        Tasks
      </h4>
      {tasks.length === 0 ? (
        <p className="mt-1 text-xs text-slate-600">No tasks were created.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {tasks.map((task, index) => (
            <li key={`${runId}-task-${index}`}>
              <label className="flex items-start gap-2 rounded-md px-1 py-0.5 text-xs text-slate-900 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => onToggleTask(index)}
                  className="mt-px h-3.5 w-3.5 accent-emerald-600"
                />
                <span className={`break-words ${task.done ? 'text-slate-500 line-through' : ''}`}>
                  {task.name}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}

      <h4 className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
        <Bell className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
        Notifications
      </h4>
      {finalContext.notifications.length === 0 ? (
        <p className="mt-1 text-xs text-slate-600">No notifications were shown.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {finalContext.notifications.map((message, index) => (
            <li
              key={`${runId}-note-${index}`}
              className="rounded-md border border-sky-200 bg-sky-50 px-2 py-1.5 text-xs break-words text-sky-950"
            >
              {message}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function RunPanel({
  workflow,
  sampleInput,
  errors,
  lastRun,
  stale,
  tasks,
  onChangeInput,
  onRun,
  onRunExample,
  onToggleTask,
  onFocusError,
}) {
  const isRecord = workflow.triggerType === 'sample_record';
  const inputError = (field) =>
    errors.find((error) => error.scope === 'input' && error.field === field)?.message;
  const titleError = inputError('title');
  const bodyError = inputError('body');
  const run = lastRun?.run;
  const halted = run ? haltIndex(run) : -1;
  const passed = run ? run.logs.filter((log) => log.status === 'passed').length : 0;

  let announcement = '';
  if (errors.length > 0)
    announcement = `Nothing ran. Fix ${errors.length} ${errors.length === 1 ? 'issue' : 'issues'}.`;
  else if (run) announcement = `Run ${run.status}. ${summarize(run)}`;

  return (
    <section id="run-panel" aria-labelledby="run-heading" className={`${PANEL} ${STICKY_PANEL}`}>
      <h2 id="run-heading" className="text-sm font-semibold text-slate-900">
        Test run
      </h2>

      <div className="space-y-3">
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="sample-title" className={LABEL}>
              {isRecord ? 'Record title' : 'Input text'}{' '}
              <span className="font-normal text-slate-600">(becomes {'{{title}}'})</span>
            </label>
            <CharCount value={sampleInput.title} />
          </div>
          <input
            id="sample-title"
            type="text"
            value={sampleInput.title}
            onChange={(event) => onChangeInput({ title: event.target.value })}
            placeholder="e.g. meeting notes"
            aria-invalid={Boolean(titleError)}
            aria-describedby={titleError ? 'sample-title-error' : undefined}
            className={inputClass(titleError, 'mt-1')}
          />
          <FieldError id="sample-title-error" message={titleError} />
        </div>

        {isRecord && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sample-body" className={LABEL}>
                Record body{' '}
                <span className="font-normal text-slate-600">(becomes {'{{body}}'})</span>
              </label>
              <CharCount value={sampleInput.body} />
            </div>
            <textarea
              id="sample-body"
              rows={3}
              value={sampleInput.body}
              onChange={(event) => onChangeInput({ body: event.target.value })}
              placeholder="e.g. Customers see an error when they pay."
              aria-invalid={Boolean(bodyError)}
              aria-describedby={bodyError ? 'sample-body-error' : undefined}
              className={inputClass(bodyError, 'mt-1 resize-y')}
            />
            <FieldError id="sample-body-error" message={bodyError} />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
          <span>Try:</span>
          {EXAMPLES[workflow.triggerType]?.map((example) => (
            <button
              key={example.title}
              type="button"
              onClick={() => onRunExample(example)}
              aria-label={`Run with "${example.title}"`}
              className="rounded-md border border-slate-300 bg-white px-2 py-0.5 whitespace-pre text-slate-800 transition hover:border-indigo-300 hover:text-indigo-800"
            >
              “{example.title}”
            </button>
          ))}
        </div>

        {!workflow.enabled && (
          <p className="flex items-center gap-1.5 text-xs text-amber-800">
            <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            This workflow is paused. Test runs still work.
          </p>
        )}

        <button
          type="button"
          onClick={onRun}
          aria-keyshortcuts="Control+Enter"
          title="Run (Ctrl+Enter)"
          className={BUTTON.run}
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          Run workflow
          <Kbd>Ctrl ↵</Kbd>
        </button>
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {errors.length > 0 && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-rose-900">
            <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Nothing ran. Fix {errors.length} {errors.length === 1 ? 'issue' : 'issues'}:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-rose-900">
            {errors.map((error) => (
              <li key={`${error.scope}-${error.stepId ?? ''}-${error.field}`}>
                <button
                  type="button"
                  onClick={() => onFocusError(error)}
                  className="text-left underline decoration-rose-300 underline-offset-2 hover:decoration-rose-700"
                >
                  {error.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!run && errors.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-600">
          Run the workflow to see what each step receives and produces.
        </p>
      )}

      {run && (
        <div className="space-y-3">
          <div
            className={`rounded-lg border p-3 ${SUMMARY_TONE[run.status] ?? SUMMARY_TONE.failed}`}
          >
            <div className="flex items-center justify-between gap-2">
              <StatusBadge status={run.status} />
              <span className="text-xs">
                {passed} of {run.logs.length} {run.logs.length === 1 ? 'step' : 'steps'} passed
              </span>
            </div>
            <p className="mt-1.5 text-sm">{summarize(run)}</p>
            {stale && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-md bg-white/80 px-2 py-1.5 text-xs text-slate-800">
                <span className="flex items-center gap-1.5">
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Steps or input changed since this run.
                </span>
                <button
                  type="button"
                  onClick={onRun}
                  className="font-semibold text-indigo-700 underline"
                >
                  Run again
                </button>
              </div>
            )}
          </div>

          <section aria-labelledby="log-heading">
            <h3 id="log-heading" className={SECTION_LABEL}>
              Step log
            </h3>
            <ol className="mt-1.5 space-y-2">
              {run.logs.map((log, index) => (
                <LogCard
                  key={`${run.id}-${log.stepId}`}
                  log={log}
                  index={index}
                  halted={index === halted}
                  showBody={isRecord}
                />
              ))}
            </ol>
          </section>

          <Outputs
            finalContext={lastRun.finalContext}
            tasks={tasks}
            showBody={isRecord}
            runId={run.id}
            onToggleTask={onToggleTask}
          />
        </div>
      )}
    </section>
  );
}
