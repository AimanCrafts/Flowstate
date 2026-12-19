import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { AlertTriangle, Workflow } from 'lucide-react';
import Builder from './components/Builder.jsx';
import { ExportModal, ImportModal } from './components/JsonModal.jsx';
import RunPanel from './components/RunPanel.jsx';
import Sidebar from './components/Sidebar.jsx';
import Toast from './components/Toast.jsx';
import { createBlankWorkflow, instantiateTemplate } from './data/templates.js';
import { ACTION_META } from './engine/actions.js';
import { createId } from './utils/ids.js';
import {
  createInitialState,
  isDirty,
  isRunStale,
  isSaved,
  selectErrors,
  workflowReducer,
} from './state/workflowReducer.js';
import {
  STORAGE_KEY,
  loadLastOpenedId,
  loadWorkflows,
  saveLastOpenedId,
  saveWorkflows,
} from './storage.js';

const WORKFLOW_ERROR_TARGETS = Object.freeze({
  name: 'wf-name',
  description: 'wf-description',
  triggerType: 'trigger-manual',
  steps: 'add-step-format_title',
});

const SECTIONS = [
  ['workflows-panel', 'Workflows'],
  ['builder-panel', 'Build'],
  ['run-panel', 'Run'],
];

function errorTarget(error) {
  if (error.scope === 'step') {
    return error.field === 'actionType'
      ? `step-card-${error.stepId}`
      : `step-${error.stepId}-${error.field}`;
  }
  if (error.scope === 'input') return `sample-${error.field}`;
  return Object.hasOwn(WORKFLOW_ERROR_TARGETS, error.field)
    ? WORKFLOW_ERROR_TARGETS[error.field]
    : null;
}

function focusLater(id, block = 'center') {
  requestAnimationFrame(() => {
    const element = document.getElementById(id);
    if (!element) return;
    element.focus({ preventScroll: true });
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollIntoView({ block, behavior: reduceMotion ? 'auto' : 'smooth' });
  });
}

const isStackedLayout = () => window.matchMedia('(max-width: 1023px)').matches;

function initState() {
  return createInitialState(loadWorkflows(), createBlankWorkflow(), loadLastOpenedId());
}

export default function App() {
  const [state, dispatch] = useReducer(workflowReducer, undefined, initState);
  const [modal, setModal] = useState(null);
  const initialSaved = useRef(state.savedWorkflows);
  const syncedSaved = useRef(null);

  const { draft, savedWorkflows } = state;
  const dirty = isDirty(state);
  const saved = isSaved(state);
  const errors = selectErrors(state);

  useEffect(() => {
    if (savedWorkflows === initialSaved.current || savedWorkflows === syncedSaved.current) return;
    const { error } = saveWorkflows(savedWorkflows);
    dispatch({ type: 'STORAGE_RESULT', error });
  }, [savedWorkflows]);

  useEffect(() => {
    if (saved) saveLastOpenedId(draft.id);
  }, [saved, draft.id]);

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== null && event.key !== STORAGE_KEY) return;
      const { workflows, warning } = loadWorkflows();
      if (warning) return;
      syncedSaved.current = workflows;
      dispatch({ type: 'SYNC_SAVED', workflows });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const run = useCallback(() => dispatch({ type: 'RUN_WORKFLOW', runId: createId('run') }), []);
  const dismissNotice = useCallback(() => dispatch({ type: 'DISMISS_NOTICE' }), []);

  useEffect(() => {
    if (modal) return undefined;
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.repeat)
        return;
      if (event.key === 's' || event.key === 'S') {
        event.preventDefault();
        dispatch({ type: 'SAVE_WORKFLOW' });
      } else if (event.key === 'Enter') {
        event.preventDefault();
        run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, run]);

  const confirmDiscard = () =>
    !dirty || window.confirm('Discard your unsaved changes to this workflow?');

  const revealBuilder = () => {
    if (isStackedLayout()) focusLater('builder-panel', 'start');
  };

  const openWorkflow = (workflowId) => {
    if (workflowId !== draft.id || dirty) {
      if (!confirmDiscard()) return;
      dispatch({ type: 'SELECT_WORKFLOW', workflowId });
    }
    revealBuilder();
  };

  const newWorkflow = () => {
    if (!confirmDiscard()) return;
    dispatch({ type: 'NEW_WORKFLOW', workflow: createBlankWorkflow() });
    focusLater('wf-name');
  };

  const loadTemplate = (template) => {
    if (!confirmDiscard()) return;
    dispatch({ type: 'LOAD_TEMPLATE', template, workflow: instantiateTemplate(template) });
    revealBuilder();
  };

  const importWorkflow = (workflow) => {
    if (!confirmDiscard()) return;
    dispatch({ type: 'IMPORT_WORKFLOW', workflow });
    setModal(null);
    revealBuilder();
  };

  const deleteWorkflow = (workflowId) =>
    dispatch({ type: 'DELETE_WORKFLOW', workflowId, fallback: createBlankWorkflow() });

  // Safari does not focus a clicked button, so do it here: closing the dialog restores this focus.
  const openModal = (name) => (event) => {
    event.currentTarget.focus();
    setModal(name);
  };

  const addStep = (actionType) => {
    const stepId = createId('step');
    dispatch({ type: 'ADD_STEP', actionType, stepId });
    focusLater(`step-${stepId}-${ACTION_META[actionType].primaryField}`, 'nearest');
  };

  const moveStep = (stepId, direction) => {
    const index = draft.steps.findIndex((step) => step.id === stepId);
    const target = index + direction;
    if (index === -1 || target < 0 || target >= draft.steps.length) return;
    dispatch({ type: 'MOVE_STEP', stepId, direction });
    const atTop = target === 0;
    const atBottom = target === draft.steps.length - 1;
    const button = direction < 0 ? (atTop ? 'down' : 'up') : atBottom ? 'up' : 'down';
    focusLater(`step-${stepId}-move-${button}`, 'nearest');
  };

  const removeStep = (stepId) => {
    const index = draft.steps.findIndex((step) => step.id === stepId);
    const remaining = draft.steps.filter((step) => step.id !== stepId);
    dispatch({ type: 'REMOVE_STEP', stepId });
    const neighbor = remaining[Math.min(index, remaining.length - 1)];
    focusLater(neighbor ? `step-card-${neighbor.id}` : 'add-step-format_title', 'nearest');
  };

  const runExample = (example) => {
    dispatch({ type: 'UPDATE_SAMPLE_INPUT', patch: example });
    run();
  };

  const focusError = (error) => {
    const target = errorTarget(error);
    if (target) focusLater(target);
  };

  return (
    <div className="min-h-dvh">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center gap-2.5 px-4 py-3 sm:px-6">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Workflow className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <h1 className="text-base font-bold tracking-tight text-slate-900">FlowState</h1>
          <span className="text-sm text-slate-600">Workflow builder</span>
        </div>
      </header>

      <nav
        aria-label="Sections"
        className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden"
      >
        <ul className="mx-auto flex max-w-[1440px] gap-1 px-4 py-2 text-xs font-medium sm:px-6">
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="block rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-slate-100"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {state.storageWarning && (
        <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6">
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {state.storageWarning}
          </p>
        </div>
      )}

      <main className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-4 px-4 py-4 sm:px-6 lg:grid-cols-[210px_minmax(0,1fr)_320px] xl:grid-cols-[250px_minmax(0,1fr)_380px]">
        <Sidebar
          workflows={savedWorkflows}
          activeId={draft.id}
          onSelect={openWorkflow}
          onNew={newWorkflow}
          onLoadTemplate={loadTemplate}
          onDelete={deleteWorkflow}
          onImport={openModal('import')}
        />
        <Builder
          workflow={draft}
          saved={saved}
          dirty={dirty}
          errors={errors.filter((error) => error.scope !== 'input')}
          onChange={(patch) => dispatch({ type: 'UPDATE_WORKFLOW', patch })}
          onAddStep={addStep}
          onUpdateStep={(stepId, patch) => dispatch({ type: 'UPDATE_STEP_CONFIG', stepId, patch })}
          onMoveStep={moveStep}
          onRemoveStep={removeStep}
          onSave={() => dispatch({ type: 'SAVE_WORKFLOW' })}
          onDelete={() => deleteWorkflow(draft.id)}
          onExport={openModal('export')}
        />
        <RunPanel
          workflow={draft}
          sampleInput={state.sampleInput}
          errors={state.validation === 'run' ? errors : []}
          lastRun={state.lastRun}
          stale={isRunStale(state)}
          tasks={state.tasks}
          onChangeInput={(patch) => dispatch({ type: 'UPDATE_SAMPLE_INPUT', patch })}
          onRun={run}
          onRunExample={runExample}
          onToggleTask={(index) => dispatch({ type: 'TOGGLE_TASK', index })}
          onFocusError={focusError}
        />
      </main>

      <Toast
        notice={state.notice}
        onUndo={() => dispatch({ type: 'UNDO_DELETE' })}
        onDismiss={dismissNotice}
      />

      {modal === 'export' && <ExportModal workflow={draft} onClose={() => setModal(null)} />}
      {modal === 'import' && (
        <ImportModal onImport={importWorkflow} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
