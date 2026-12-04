import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Copy, Download, Upload, X } from 'lucide-react';
import { MAX_IMPORT_BYTES } from '../utils/limits.js';
import { exportWorkflowJson, parseImportedWorkflowJson } from '../storage.js';
import { BUTTON, LABEL } from './shared/styles.js';
import { FieldError } from './shared/ui.jsx';

function Modal({ titleId, title, onClose, children }) {
  const dialogRef = useRef(null);
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (!dialogRef.current?.open) onClose();
      }}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function fileNameFor(name) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');
  return `${slug || 'workflow'}.json`;
}

export function ExportModal({ workflow, onClose }) {
  const json = useMemo(() => exportWorkflowJson(workflow), [workflow]);
  const [copyState, setCopyState] = useState('idle');

  useEffect(() => {
    if (copyState !== 'copied') return undefined;
    const timer = setTimeout(() => setCopyState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [copyState]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileNameFor(workflow.name);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <Modal titleId="export-title" title="Export workflow" onClose={onClose}>
      <pre
        tabIndex={0}
        aria-label="Workflow JSON"
        className="mt-3 max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800"
      >
        {json}
      </pre>
      <FieldError
        message={
          copyState === 'failed' ? 'Copy failed. Select the text above and copy it manually.' : null
        }
      />
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={copy} className={BUTTON.secondary}>
          {copyState === 'copied' ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {copyState === 'copied' ? 'Copied' : 'Copy'}
        </button>
        <button type="button" onClick={download} className={BUTTON.primary}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download .json
        </button>
      </div>
    </Modal>
  );
}

export function ImportModal({ onImport, onClose }) {
  const [text, setText] = useState('');
  const [error, setError] = useState(null);

  const readFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setError(
        `That file is ${(file.size / 1024).toFixed(1)} KB, over the ${MAX_IMPORT_BYTES / 1024} KB import limit.`
      );
      return;
    }
    try {
      setText(await file.text());
      setError(null);
    } catch {
      setError('Could not read that file.');
    }
  };

  const submit = (event) => {
    event.preventDefault();
    const result = parseImportedWorkflowJson(text);
    if (result.ok) onImport(result.workflow);
    else setError(result.error);
  };

  return (
    <Modal titleId="import-title" title="Import workflow" onClose={onClose}>
      <form onSubmit={submit} className="mt-3 space-y-3" noValidate>
        <div>
          <label htmlFor="import-file" className={LABEL}>
            JSON file (up to {MAX_IMPORT_BYTES / 1024} KB)
          </label>
          <input
            id="import-file"
            type="file"
            accept=".json,application/json"
            onChange={readFile}
            className="mt-1 block w-full text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-800 hover:file:bg-indigo-100"
          />
        </div>
        <div>
          <label htmlFor="import-text" className={LABEL}>
            Or paste JSON
          </label>
          <textarea
            id="import-text"
            rows={8}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
            spellCheck={false}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'import-error' : undefined}
            placeholder='{"name": "My workflow", "triggerType": "manual", "steps": []}'
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 focus:outline-hidden"
          />
          <div role="alert">
            <FieldError id="import-error" message={error} />
          </div>
        </div>
        <p className="text-xs text-slate-600">
          Invalid JSON is rejected and your saved workflows stay unchanged.
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={BUTTON.secondary}>
            Cancel
          </button>
          <button type="submit" className={BUTTON.primary}>
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import
          </button>
        </div>
      </form>
    </Modal>
  );
}
