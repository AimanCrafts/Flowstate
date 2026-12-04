import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  MinusCircle,
  Play,
  RefreshCw,
  Square,
  Terminal,
  XCircle,
} from 'lucide-react';
import { ACTION_META } from '../engine/actions.js';
import { MAX_INPUT_LENGTH } from '../limits.js';

function StatusBadge({ status }) {
  if (status === 'success' || status === 'passed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        {status === 'success' ? 'Success' : 'Passed'}
      </span>
    );
  }
  if (status === 'stopped') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        Stopped
      </span>
    );
  }
  if (status === 'skipped') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
        <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Skipped
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
      Failed
    </span>
  );
}

function formatContextJson(ctx) {
  if (!ctx) return 'None';
  return JSON.stringify(
    {
      title: ctx.title,
      ...(ctx.body ? { body: ctx.body } : {}),
      tasks: ctx.tasks ?? [],
      notifications: ctx.notifications ?? [],
    },
    null,
    2
  );
}

function StepChangeSummary({ log }) {
  if (log.status === 'skipped' || !log.output) return null;

  const titleChanged = log.input?.title !== log.output?.title;
  const addedTasks = (log.output?.tasks?.length || 0) - (log.input?.tasks?.length || 0);
  const addedNotes =
    (log.output?.notifications?.length || 0) - (log.input?.notifications?.length || 0);

  if (!titleChanged && addedTasks <= 0 && addedNotes <= 0) {
    return null;
  }

  return (
    <div className="mt-2.5 space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/80 p-2.5 text-xs">
      {titleChanged && (
        <div className="flex flex-wrap items-center gap-1.5 text-slate-700">
          <span className="font-semibold text-slate-500">Title:</span>
          <code className="rounded bg-white px-1.5 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200">
            {log.input?.title || '(empty)'}
          </code>
          <ArrowRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
          <code className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
            {log.output?.title}
          </code>
        </div>
      )}
      {addedTasks > 0 && (
        <div className="text-slate-700">
          <span className="font-semibold text-slate-500">Task added:</span>{' '}
          <span className="font-medium text-slate-900">
            {log.output.tasks[log.output.tasks.length - 1]?.name}
          </span>
        </div>
      )}
      {addedNotes > 0 && (
        <div className="text-slate-700">
          <span className="font-semibold text-slate-500">Notification queued:</span>{' '}
          <span className="font-medium text-slate-900">
            {log.output.notifications[log.output.notifications.length - 1]}
          </span>
        </div>
      )}
    </div>
  );
}

export default function RunPanel({
  workflow,
  sampleInput,
  onChangeSampleInput,
  onRun,
  validationErrors,
  lastRunResult,
  isResultStale,
  simulatedTasks,
  onToggleTask,
  onFocusStep,
}) {
  const stepLabelById = new Map();
  [...workflow.steps]
    .sort((a, b) => a.order - b.order)
    .forEach((step, idx) => {
      const label = ACTION_META[step.actionType]?.label || step.actionType;
      stepLabelById.set(step.id, `Step ${idx + 1}: ${label}`);
    });

  const titleTooLong = sampleInput.title.length > MAX_INPUT_LENGTH;
  const bodyTooLong =
    workflow.triggerType === 'sample_record' && sampleInput.body.length > MAX_INPUT_LENGTH;

  const passedCount =
    lastRunResult?.run.logs.filter((l) => l.status === 'passed').length || 0;
  const totalCount = lastRunResult?.run.logs.length || 0;

  return (
    <aside
      id="run-panel"
      aria-label="Test and Run Workflow"
      className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">Test &amp; Run</h2>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Test with sample input and inspect each step&apos;s output in real time.
        </p>
      </div>

      {/* Sample Input Form */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="sample-title" className="block text-xs font-semibold text-slate-700">
              {workflow.triggerType === 'manual' ? 'Sample input (title)' : 'Sample record title'}
            </label>
            {sampleInput.title.length > MAX_INPUT_LENGTH * 0.8 && (
              <span
                className={`text-[11px] ${
                  titleTooLong ? 'font-semibold text-rose-600' : 'text-slate-500'
                }`}
              >
                {sampleInput.title.length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()}
              </span>
            )}
          </div>
          <input
            id="sample-title"
            type="text"
            value={sampleInput.title}
            onChange={(e) => onChangeSampleInput({ title: e.target.value })}
            placeholder="e.g.   meeting notes  "
            className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
              titleTooLong
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
            }`}
          />

          {/* Quick sample chips */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
            <span>Quick fill:</span>
            <button
              type="button"
              onClick={() => onChangeSampleInput({ title: '  meeting notes  ' })}
              className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
            >
              &quot;  meeting notes  &quot;
            </button>
            <button
              type="button"
              onClick={() => onChangeSampleInput({ title: 'urgent client bug' })}
              className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
            >
              &quot;urgent client bug&quot;
            </button>
            <button
              type="button"
              onClick={() => onChangeSampleInput({ title: 'weekly report' })}
              className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
            >
              &quot;weekly report&quot;
            </button>
          </div>
        </div>

        {workflow.triggerType === 'sample_record' && (
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sample-body" className="block text-xs font-semibold text-slate-700">
                Sample record body
              </label>
              {sampleInput.body.length > MAX_INPUT_LENGTH * 0.8 && (
                <span
                  className={`text-[11px] ${
                    bodyTooLong ? 'font-semibold text-rose-600' : 'text-slate-500'
                  }`}
                >
                  {sampleInput.body.length.toLocaleString()} / {MAX_INPUT_LENGTH.toLocaleString()}
                </span>
              )}
            </div>
            <textarea
              id="sample-body"
              rows={3}
              value={sampleInput.body}
              onChange={(e) => onChangeSampleInput({ body: e.target.value })}
              placeholder="Optional record body text..."
              className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                bodyTooLong
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
              }`}
            />
          </div>
        )}

        {!workflow.enabled && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            This workflow is currently <strong>Paused</strong>, but you can still test-run it here.
          </p>
        )}

        <button
          type="button"
          onClick={onRun}
          title="Run workflow (Ctrl+Enter)"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 focus:ring-2 focus:ring-emerald-300 focus:outline-none"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          Run workflow
        </button>
      </div>

      {/* Validation Errors */}
      {validationErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900"
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase">
            <XCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
            Fix {validationErrors.length} {validationErrors.length === 1 ? 'issue' : 'issues'}{' '}
            before running
          </div>
          <p className="mt-1 text-xs text-rose-700">
            Nothing was executed because the configuration needs attention:
          </p>
          <ul className="mt-2 space-y-1.5 text-xs font-medium text-rose-800">
            {validationErrors.map((err, i) => (
              <li key={`${err.scope}-${err.stepId || 'wf'}-${err.field}-${i}`}>
                {err.stepId && onFocusStep ? (
                  <button
                    type="button"
                    onClick={() => onFocusStep(err.stepId, err.field)}
                    className="text-left underline decoration-rose-300 underline-offset-2 hover:text-rose-950"
                  >
                    {err.message}
                  </button>
                ) : (
                  <span>{err.message}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Empty Run State */}
      {!lastRunResult && validationErrors.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
          <p className="text-sm font-semibold text-slate-700">Ready to run</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Enter sample input (or click a quick-fill example above) and click{' '}
            <strong>Run workflow</strong> to inspect each step.
          </p>
        </div>
      )}

      {/* Run Results */}
      {lastRunResult && (
        <div className="space-y-4">
          {isResultStale && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
            >
              <span className="flex items-center gap-1.5 font-medium">
                <RefreshCw className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                Workflow edited since this run.
              </span>
              <button
                type="button"
                onClick={onRun}
                className="rounded-md bg-white px-2 py-1 font-semibold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100"
              >
                Re-run
              </button>
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div>
              <span className="block text-xs font-semibold text-slate-700">Run status</span>
              <span className="text-[11px] text-slate-500">
                {passedCount} of {totalCount} {totalCount === 1 ? 'step' : 'steps'} passed
              </span>
            </div>
            <StatusBadge status={lastRunResult.run.status} />
          </div>

          {/* Final Output Title / Body Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Final output values
            </span>
            <div className="mt-1.5 space-y-1 text-xs text-slate-700">
              <div>
                <span className="font-semibold text-slate-600">Title:</span>{' '}
                <span className="font-medium text-slate-900">
                  {lastRunResult.finalContext.title || '(empty)'}
                </span>
              </div>
              {workflow.triggerType === 'sample_record' && (
                <div>
                  <span className="font-semibold text-slate-600">Body:</span>{' '}
                  <span className="font-medium text-slate-900">
                    {lastRunResult.finalContext.body || '(empty)'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Simulated Notifications */}
          {lastRunResult.finalContext.notifications.length > 0 && (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-900">
                  <Bell className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                  Notifications
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-sky-700 ring-1 ring-sky-200">
                  Simulated
                </span>
              </div>
              <ul className="mt-2 space-y-1.5">
                {lastRunResult.finalContext.notifications.map((note, idx) => (
                  <li
                    key={`${lastRunResult.run.id}-note-${idx}`}
                    className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-2xs ring-1 ring-sky-100"
                  >
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Simulated Tasks */}
          {simulatedTasks.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                  <CheckSquare className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Created tasks
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-200">
                  Simulated (session)
                </span>
              </div>
              <ul className="mt-2 space-y-1.5">
                {simulatedTasks.map((task, idx) => (
                  <li key={`${lastRunResult.run.id}-task-${idx}`}>
                    <button
                      type="button"
                      onClick={() => onToggleTask(idx)}
                      className="flex w-full items-center gap-2 rounded-lg bg-white px-3 py-2 text-left text-xs font-medium text-slate-800 shadow-2xs ring-1 ring-emerald-100 hover:bg-emerald-50/40"
                    >
                      {task.done ? (
                        <CheckSquare
                          className="h-4 w-4 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      )}
                      <span className={task.done ? 'text-slate-400 line-through' : ''}>
                        {task.name}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Step-by-step Execution Log */}
          <div>
            <h3 className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Step-by-step execution log
            </h3>
            <div className="space-y-2.5">
              {lastRunResult.run.logs.map((log, idx) => (
                <div
                  key={log.stepId}
                  className="rounded-xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {stepLabelById.get(log.stepId) || `Step ${idx + 1}`}
                    </span>
                    <StatusBadge status={log.status} />
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-700">{log.message}</p>

                  <StepChangeSummary log={log} />

                  <details className="mt-2.5 group">
                    <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800">
                      <ChevronRight
                        className="h-3.5 w-3.5 transition-transform group-open:rotate-90"
                        aria-hidden="true"
                      />
                      Inspect step input / output
                    </summary>
                    <div className="mt-2 grid grid-cols-1 gap-2">
                      <div className="rounded-lg bg-slate-50 p-2">
                        <span className="block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                          Input
                        </span>
                        <pre className="mt-1 overflow-x-auto text-[11px] leading-snug text-slate-700">
                          {formatContextJson(log.input)}
                        </pre>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2">
                        <span className="block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                          Output
                        </span>
                        <pre className="mt-1 overflow-x-auto text-[11px] leading-snug text-slate-700">
                          {log.output ? formatContextJson(log.output) : 'None (not produced)'}
                        </pre>
                      </div>
                    </div>
                  </details>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
