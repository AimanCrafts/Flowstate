import { useEffect, useReducer, useState } from 'react';
import { AlertCircle, ShieldCheck, Workflow } from 'lucide-react';
import Builder from './components/Builder.jsx';
import { ExportModal, ImportModal } from './components/JsonModal.jsx';
import RunPanel from './components/RunPanel.jsx';
import Sidebar from './components/Sidebar.jsx';
import { createInitialState, workflowReducer } from './state/workflowReducer.js';
import { loadWorkflows } from './storage.js';

export default function App() {
  const [state, dispatch] = useReducer(workflowReducer, null, () =>
    createInitialState(loadWorkflows())
  );

  const [showExportModal, setShowExportModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  const {
    savedWorkflows,
    storageWarning,
    draftWorkflow,
    sampleInput,
    builderErrors,
    runErrors,
    lastRunResult,
    isResultStale,
    simulatedTasks,
    notice,
  } = state;

  useEffect(() => {
    if (!notice || notice.canUndoDelete) return undefined;
    const timer = setTimeout(() => dispatch({ type: 'DISMISS_NOTICE' }), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Keyboard shortcuts: Ctrl/Cmd+S to save, Ctrl/Cmd+Enter to run
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        dispatch({ type: 'SAVE_WORKFLOW' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        dispatch({ type: 'RUN_WORKFLOW' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const savedMatch = savedWorkflows.find((wf) => wf.id === draftWorkflow.id);
  const isSavedInStorage = Boolean(savedMatch);
  const hasUnsavedChanges = savedMatch
    ? JSON.stringify(savedMatch) !== JSON.stringify(draftWorkflow)
    : draftWorkflow.name.trim() !== '' ||
      draftWorkflow.description.trim() !== '' ||
      draftWorkflow.steps.length > 0;

  const handleFocusStep = (stepId, field) => {
    const targetInput = document.getElementById(`step-${stepId}-${field}`);
    const targetCard = document.getElementById(`step-card-${stepId}`);
    if (targetCard && typeof targetCard.scrollIntoView === 'function') {
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (targetInput && typeof targetInput.focus === 'function') {
      targetInput.focus();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Workflow className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900">FlowState</h1>
              <p className="text-xs text-slate-500">
                Lightweight browser workflow builder — connect triggers and actions without code
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden text-[11px] text-slate-400 sm:inline">
              Shortcuts: <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">Ctrl+S</kbd>{' '}
              save •{' '}
              <kbd className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">Ctrl+Enter</kbd>{' '}
              run
            </span>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              Sandboxed actions • Local storage only
            </div>
          </div>
        </div>

        {/* Mobile quick-jump navigation (stacked layout preserved) */}
        <nav
          aria-label="Quick section jump"
          className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-xs font-medium lg:hidden"
        >
          <a
            href="#sidebar-panel"
            className="rounded-lg bg-white px-2.5 py-1 text-slate-700 ring-1 ring-slate-200"
          >
            1. Workflows
          </a>
          <a
            href="#builder-panel"
            className="rounded-lg bg-white px-2.5 py-1 text-slate-700 ring-1 ring-slate-200"
          >
            2. Builder
          </a>
          <a
            href="#run-panel"
            className="rounded-lg bg-white px-2.5 py-1 text-slate-700 ring-1 ring-slate-200"
          >
            3. Test &amp; Run
          </a>
        </nav>
      </header>

      {storageWarning && (
        <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6">
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            {storageWarning}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[270px_minmax(0,1fr)_410px]">
          <Sidebar
            workflows={savedWorkflows}
            activeWorkflowId={draftWorkflow.id}
            onSelectWorkflow={(workflowId) =>
              dispatch({ type: 'SELECT_WORKFLOW', workflowId })
            }
            onNewWorkflow={() => dispatch({ type: 'NEW_WORKFLOW' })}
            onLoadTemplate={(template) => dispatch({ type: 'LOAD_TEMPLATE', template })}
            onDeleteWorkflow={(workflowId) =>
              dispatch({ type: 'DELETE_WORKFLOW', workflowId })
            }
            onOpenImport={() => setShowImportModal(true)}
          />

          <Builder
            workflow={draftWorkflow}
            isSavedInStorage={isSavedInStorage}
            hasUnsavedChanges={hasUnsavedChanges}
            notice={notice}
            errors={builderErrors}
            onChangeWorkflow={(patch) => dispatch({ type: 'UPDATE_WORKFLOW', patch })}
            onAddStep={(actionType) => dispatch({ type: 'ADD_STEP', actionType })}
            onUpdateStepConfig={(stepId, patch) =>
              dispatch({ type: 'UPDATE_STEP_CONFIG', stepId, patch })
            }
            onMoveStep={(index, direction) =>
              dispatch({ type: 'MOVE_STEP', index, direction })
            }
            onRemoveStep={(stepId) => dispatch({ type: 'REMOVE_STEP', stepId })}
            onSave={() => dispatch({ type: 'SAVE_WORKFLOW' })}
            onDelete={() =>
              dispatch({ type: 'DELETE_WORKFLOW', workflowId: draftWorkflow.id })
            }
            onUndoDelete={() => dispatch({ type: 'UNDO_DELETE' })}
            onDismissNotice={() => dispatch({ type: 'DISMISS_NOTICE' })}
            onOpenExport={() => setShowExportModal(true)}
          />

          <RunPanel
            workflow={draftWorkflow}
            sampleInput={sampleInput}
            onChangeSampleInput={(patch) =>
              dispatch({ type: 'UPDATE_SAMPLE_INPUT', patch })
            }
            onRun={() => dispatch({ type: 'RUN_WORKFLOW' })}
            validationErrors={runErrors}
            lastRunResult={lastRunResult}
            isResultStale={isResultStale}
            simulatedTasks={simulatedTasks}
            onToggleTask={(index) => dispatch({ type: 'TOGGLE_TASK', index })}
            onFocusStep={handleFocusStep}
          />
        </div>
      </main>

      {showExportModal && (
        <ExportModal workflow={draftWorkflow} onClose={() => setShowExportModal(false)} />
      )}

      {showImportModal && (
        <ImportModal
          onImport={(workflow) => {
            dispatch({ type: 'IMPORT_WORKFLOW', workflow });
            setShowImportModal(false);
          }}
          onClose={() => setShowImportModal(false)}
        />
      )}
    </div>
  );
}
