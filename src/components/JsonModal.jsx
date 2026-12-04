import { useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, Download, Upload, X } from 'lucide-react';
import { MAX_IMPORT_BYTES } from '../limits.js';
import { exportWorkflowJson, parseImportedWorkflowJson } from '../storage.js';

export function ExportModal({ workflow, onClose }) {
  const [copied, setCopied] = useState(false);
  const jsonText = exportWorkflowJson(workflow);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const slug = (workflow.name || 'flowstate-workflow')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'workflow'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 id="export-modal-title" className="text-sm font-bold text-slate-900">
            Export workflow JSON
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <pre className="mt-4 max-h-72 overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
          {jsonText}
        </pre>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copied ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy JSON
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download .json
          </button>
        </div>
      </div>
    </div>
  );
}

export function ImportModal({ onImport, onClose }) {
  const [jsonText, setJsonText] = useState('');
  const [error, setError] = useState(null);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setError(
        `File "${file.name}" is ${(file.size / 1024).toFixed(1)} KB, exceeding the ${MAX_IMPORT_BYTES / 1024} KB limit.`
      );
      return;
    }
    try {
      const text = await file.text();
      setJsonText(text);
      setError(null);
    } catch {
      setError('Could not read the selected file.');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = parseImportedWorkflowJson(jsonText);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onImport(result.workflow);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 id="import-modal-title" className="text-sm font-bold text-slate-900">
              Import workflow JSON
            </h3>
            <p className="text-[11px] text-slate-500">
              Max {MAX_IMPORT_BYTES / 1024} KB per import. Invalid files keep your existing data
              safe.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="import-file" className="block text-xs font-semibold text-slate-700">
              Upload a .json file
            </label>
            <input
              id="import-file"
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
            />
          </div>

          <div>
            <label htmlFor="import-json-text" className="block text-xs font-semibold text-slate-700">
              Or paste workflow JSON
            </label>
            <textarea
              id="import-json-text"
              rows={7}
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value);
                setError(null);
              }}
              placeholder='{"name": "My Workflow", "triggerType": "manual", "steps": [...]}'
              className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import workflow
          </button>
        </div>
      </form>
    </div>
  );
}
