import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CheckSquare,
  MinusCircle,
  Play,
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

function formatContextSummary(ctx) {
  if (!ctx) return 'None';
  return JSON.stringify(
    {
      title: ctx.title,
      ...(ctx.body ? { body: ctx.body } : {}),
      tasks: ctx.tasks?.length ?? 0,
      notifications: ctx.notifications?.length ?? 0,
    },
    null,
    2
  );
}

export default function RunPanel({
  workflow,
  sampleInput,
  onChangeSampleInput,
  onRun,
  validationErrors,
  lastRunResult,
  simulatedTasks,
  onToggleTask,
}) {
  const stepLabelById = new Map();
  [...workflow.steps]
    .sort((a, b) => a.order - b.order)
    .forEach((step, idx) => {
      const label = Object.hasOwn(ACTION_META, step.actionType)
        ? ACTION_META[step.actionType].label
        : step.actionType;
      stepLabelById.set(step.id, `Step ${idx + 1}: ${label}`);
    });

  return (
    <aside className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900">Test &amp; Run</h2>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Run your workflow on sample input and inspect each step&apos;s output.
        </p>
      </div>

      {/* Sample Input Form */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
        <div>
          <label htmlFor="sample-title" className="block text-xs font-semibold text-slate-700">
            {workflow.triggerType === 'manual' ? 'Sample input (title)' : 'Sample record title'}
          </label>
          <input
            id="sample-title"
            type="text"
            maxLength={MAX_INPUT_LENGTH}
            value={sampleInput.title}
            onChange={(e) => onChangeSampleInput({ title: e.target.value })}
            placeholder="e.g.   meeting notes  "
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
          <p className="mt-1 text-right text-[10px] text-slate-500">{sampleInput.title.length}/{MAX_INPUT_LENGTH}</p>
        </div>

        {workflow.triggerType === 'sample_record' && (
          <div>
            <label htmlFor="sample-body" className="block text-xs font-semibold text-slate-700">
              Sample record body
            </label>
            <textarea
              id="sample-body"
              rows={3}
              maxLength={MAX_INPUT_LENGTH}
              value={sampleInput.body}
              onChange={(e) => onChangeSampleInput({ body: e.target.value })}
              placeholder="Optional record body text..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
            <p className="mt-1 text-right text-[10px] text-slate-500">{sampleInput.body.length}/{MAX_INPUT_LENGTH}</p>
          </div>
        )}

        {!workflow.enabled && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            This workflow is marked <strong>Paused</strong>, but you can still test-run it here.
          </p>
        )}

        <button
          type="button"
          onClick={onRun}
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
            Fix configuration errors before running
          </div>
          <p className="mt-1 text-xs text-rose-700">
            Nothing was executed because the workflow has invalid settings:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs font-medium text-rose-800">
            {validationErrors.map((err, i) => (
              <li key={`${err.scope}-${err.stepId || 'wf'}-${err.field}-${i}`}>{err.message}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Run Results */}
      {!lastRunResult && validationErrors.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
          <p className="text-sm font-medium text-slate-700">Ready to run</p>
          <p className="mt-1 text-xs text-slate-500">
            Enter sample input above and click <strong>Run workflow</strong> to inspect step-by-step
            execution logs.
          </p>
        </div>
      )}

      {lastRunResult && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-slate-700">Run status</span>
            <StatusBadge status={lastRunResult.run.status} />
          </div>

          {/* Simulated Notifications */}
          {lastRunResult.finalContext.notifications.length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
                <Bell className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                Notifications (simulated)
              </div>
              <ul className="mt-2 space-y-1.5">
                {lastRunResult.finalContext.notifications.map((note, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-2xs ring-1 ring-indigo-100"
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
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                <CheckSquare className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Created tasks (simulated)
              </div>
              <ul className="mt-2 space-y-1.5">
                {simulatedTasks.map((task, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => onToggleTask(idx)}
                      className="flex w-full items-center gap-2 rounded-lg bg-white px-3 py-2 text-left text-xs font-medium text-slate-800 shadow-2xs ring-1 ring-emerald-100 hover:bg-emerald-50/40"
                    >
                      {task.done ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      )}
                      <span className={task.done ? 'line-through text-slate-400' : ''}>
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
                  key={`${log.stepId}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {stepLabelById.get(log.stepId) || `Step ${idx + 1}`}
                    </span>
                    <StatusBadge status={log.status} />
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-700">{log.message}</p>

                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-2">
                      <span className="block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                        Input
                      </span>
                      <pre className="mt-1 overflow-x-auto text-[11px] leading-snug text-slate-700">
                        {formatContextSummary(log.input)}
                      </pre>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2">
                      <span className="block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                        Output
                      </span>
                      <pre className="mt-1 overflow-x-auto text-[11px] leading-snug text-slate-700">
                        {log.output ? formatContextSummary(log.output) : 'None (not produced)'}
                      </pre>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
