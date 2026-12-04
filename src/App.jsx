import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ShieldCheck, Workflow } from 'lucide-react';
import Builder from './components/Builder.jsx';
import { ExportModal, ImportModal } from './components/JsonModal.jsx';
import RunPanel from './components/RunPanel.jsx';
import Sidebar from './components/Sidebar.jsx';
import { createBlankWorkflow, instantiateTemplate } from './data/templates.js';
import { ACTION_META } from './engine/actions.js';
import { executeWorkflow } from './engine/run.js';
import { loadWorkflows, saveWorkflows } from './storage.js';
import { MAX_STEPS } from './limits.js';

function createStepId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `step_${crypto.randomUUID()}`;
  }
  return `step_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const initialLoad = useMemo(() => loadWorkflows(), []);

  const [savedWorkflows, setSavedWorkflows] = useState(initialLoad.workflows);
  const [storageWarning, setStorageWarning] = useState(initialLoad.warning);
  const [draftWorkflow, setDraftWorkflow] = useState(() =>
    initialLoad.workflows.length > 0 ? structuredClone(initialLoad.workflows[0]) : createBlankWorkflow()
  );

  const [sampleInput, setSampleInput] = useState({ title: '', body: '' });
  const [validationErrors, setValidationErrors] = useState([]);
  const [lastRunResult, setLastRunResult] = useState(null);
  const [simulatedTasks, setSimulatedTasks] = useState([]);
  const [saveNotice, setSaveNotice] = useState(null);

  const [showExportModal, setShowExportModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  useEffect(() => {
    if (!saveNotice) return undefined;
    const timer = setTimeout(() => setSaveNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [saveNotice]);

  const savedMatch = savedWorkflows.find((wf) => wf.id === draftWorkflow.id);
  const isSavedInStorage = Boolean(savedMatch);
  const hasUnsavedChanges = savedMatch
    ? JSON.stringify(savedMatch) !== JSON.stringify(draftWorkflow)
    : draftWorkflow.name.trim() !== '' ||
      draftWorkflow.description.trim() !== '' ||
      draftWorkflow.steps.length > 0;

  const resetRunState = () => {
    setValidationErrors([]);
    setLastRunResult(null);
    setSimulatedTasks([]);
  };

  const handleSelectWorkflow = (workflowId) => {
    const found = savedWorkflows.find((wf) => wf.id === workflowId);
    if (!found) return;
    setDraftWorkflow(structuredClone(found));
    setSaveNotice(null);
    resetRunState();
  };

  const handleNewWorkflow = () => {
    setDraftWorkflow(createBlankWorkflow());
    setSampleInput({ title: '', body: '' });
    setSaveNotice(null);
    resetRunState();
  };

  const handleLoadTemplate = (template) => {
    const wf = instantiateTemplate(template);
    setDraftWorkflow(wf);
    setSampleInput({ ...(template.defaultSampleInput || { title: '', body: '' }) });
    setSaveNotice({
      type: 'success',
      text: `Loaded "${template.name}" template. Edit, save, or click Run workflow to test it.`,
    });
    resetRunState();
  };

  const handleChangeWorkflow = (patch) => {
    setDraftWorkflow((prev) => ({ ...prev, ...patch }));
    setValidationErrors([]);
  };

  const handleAddStep = (actionType) => {
    const meta = Object.hasOwn(ACTION_META, actionType) ? ACTION_META[actionType] : null;
    if (!meta) return;
    if (draftWorkflow.steps.length >= MAX_STEPS) {
      setSaveNotice({ type: 'error', text: `A workflow can contain up to ${MAX_STEPS} steps.` });
      return;
    }
    setDraftWorkflow((prev) => {
      const nextStep = {
        id: createStepId(),
        workflowId: prev.id,
        order: prev.steps.length,
        actionType,
        config: { ...meta.defaultConfig },
      };
      return {
        ...prev,
        steps: [...prev.steps, nextStep],
      };
    });
    setValidationErrors([]);
  };

  const handleUpdateStepConfig = (stepId, configPatch) => {
    setDraftWorkflow((prev) => ({
      ...prev,
      steps: prev.steps.map((step) =>
        step.id === stepId
          ? { ...step, config: { ...step.config, ...configPatch } }
          : step
      ),
    }));
    setValidationErrors([]);
  };

  const handleMoveStep = (index, direction) => {
    setDraftWorkflow((prev) => {
      const ordered = [...prev.steps].sort((a, b) => a.order - b.order);
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= ordered.length) return prev;
      const [moved] = ordered.splice(index, 1);
      ordered.splice(targetIndex, 0, moved);
      const reindexed = ordered.map((step, idx) => ({ ...step, order: idx }));
      return { ...prev, steps: reindexed };
    });
    setValidationErrors([]);
  };

  const handleRemoveStep = (stepId) => {
    setDraftWorkflow((prev) => {
      const remaining = prev.steps
        .filter((step) => step.id !== stepId)
        .sort((a, b) => a.order - b.order)
        .map((step, idx) => ({ ...step, order: idx }));
      return { ...prev, steps: remaining };
    });
    setValidationErrors([]);
  };

  const handleSaveWorkflow = () => {
    if (!draftWorkflow.name.trim()) {
      setValidationErrors([
        {
          scope: 'workflow',
          field: 'name',
          message: 'Workflow name is required before saving.',
        },
      ]);
      setSaveNotice({ type: 'error', text: 'Enter a workflow name before saving.' });
      return;
    }

    const normalizedToSave = {
      ...draftWorkflow,
      steps: [...draftWorkflow.steps]
        .sort((a, b) => a.order - b.order)
        .map((step, idx) => ({ ...step, workflowId: draftWorkflow.id, order: idx })),
    };

    const exists = savedWorkflows.some((wf) => wf.id === normalizedToSave.id);
    const nextList = exists
      ? savedWorkflows.map((wf) => (wf.id === normalizedToSave.id ? normalizedToSave : wf))
      : [normalizedToSave, ...savedWorkflows];

    const result = saveWorkflows(nextList);
    if (!result.ok) {
      setSaveNotice({ type: 'error', text: result.error });
      return;
    }

    setSavedWorkflows(nextList);
    setDraftWorkflow(structuredClone(normalizedToSave));
    setStorageWarning(null);
    setSaveNotice({ type: 'success', text: `Saved "${normalizedToSave.name}" to browser storage.` });
  };

  const handleDeleteWorkflow = (workflowId) => {
    const nextList = savedWorkflows.filter((wf) => wf.id !== workflowId);
    const result = saveWorkflows(nextList);
    if (!result.ok) {
      setSaveNotice({ type: 'error', text: result.error });
      return;
    }

    setSavedWorkflows(nextList);
    if (draftWorkflow.id === workflowId) {
      setDraftWorkflow(nextList.length > 0 ? structuredClone(nextList[0]) : createBlankWorkflow());
      resetRunState();
    }
    setSaveNotice({ type: 'success', text: 'Workflow deleted.' });
  };

  const handleRunWorkflow = () => {
    const result = executeWorkflow(draftWorkflow, sampleInput);
    if (!result.ok) {
      setValidationErrors(result.errors);
      setLastRunResult(null);
      setSimulatedTasks([]);
      return;
    }

    setValidationErrors([]);
    setLastRunResult(result);
    setSimulatedTasks(result.finalContext.tasks.map((t) => ({ ...t })));
  };

  const handleToggleTask = (index) => {
    setSimulatedTasks((prev) =>
      prev.map((task, i) => (i === index ? { ...task, done: !task.done } : task))
    );
  };

  const handleImportWorkflow = (importedWorkflow) => {
    const nextList = [importedWorkflow, ...savedWorkflows];
    const saveResult = saveWorkflows(nextList);
    setDraftWorkflow(structuredClone(importedWorkflow));
    setShowImportModal(false);
    resetRunState();
    if (saveResult.ok) {
      setSavedWorkflows(nextList);
      setSaveNotice({ type: 'success', text: `Imported and saved "${importedWorkflow.name}".` });
    } else {
      setSaveNotice({ type: 'error', text: `${saveResult.error} The imported workflow is open as an unsaved draft.` });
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
                Lightweight browser workflow builder — connect triggers and actions in plain English
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Sandboxed built-in actions • Local storage only
          </div>
        </div>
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
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[270px_minmax(0,1fr)_390px]">
          <Sidebar
            workflows={savedWorkflows}
            activeWorkflowId={draftWorkflow.id}
            onSelectWorkflow={handleSelectWorkflow}
            onNewWorkflow={handleNewWorkflow}
            onLoadTemplate={handleLoadTemplate}
            onDeleteWorkflow={handleDeleteWorkflow}
            onOpenImport={() => setShowImportModal(true)}
          />

          <Builder
            workflow={draftWorkflow}
            isSavedInStorage={isSavedInStorage}
            hasUnsavedChanges={hasUnsavedChanges}
            saveNotice={saveNotice}
            errors={validationErrors}
            onChangeWorkflow={handleChangeWorkflow}
            onAddStep={handleAddStep}
            onUpdateStepConfig={handleUpdateStepConfig}
            onMoveStep={handleMoveStep}
            onRemoveStep={handleRemoveStep}
            onSave={handleSaveWorkflow}
            onDelete={() => handleDeleteWorkflow(draftWorkflow.id)}
            onOpenExport={() => setShowExportModal(true)}
          />

          <RunPanel
            workflow={draftWorkflow}
            sampleInput={sampleInput}
            onChangeSampleInput={(patch) => setSampleInput((prev) => ({ ...prev, ...patch }))}
            onRun={handleRunWorkflow}
            validationErrors={validationErrors}
            lastRunResult={lastRunResult}
            simulatedTasks={simulatedTasks}
            onToggleTask={handleToggleTask}
          />
        </div>
      </main>

      {showExportModal && (
        <ExportModal workflow={draftWorkflow} onClose={() => setShowExportModal(false)} />
      )}

      {showImportModal && (
        <ImportModal
          onImport={handleImportWorkflow}
          onClose={() => setShowImportModal(false)}
        />
      )}
    </div>
  );
}
