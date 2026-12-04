import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const TONES = Object.freeze({
  success: { Icon: CheckCircle2, className: 'border-emerald-200 bg-emerald-50 text-emerald-900' },
  info: { Icon: Info, className: 'border-slate-300 bg-white text-slate-900' },
  error: { Icon: AlertCircle, className: 'border-rose-200 bg-rose-50 text-rose-900' },
});

function durationFor(notice) {
  if (notice.undo) return 8000;
  return notice.type === 'error' ? 7000 : 3500;
}

function ToastMessage({ notice, onUndo, onDismiss }) {
  const [paused, setPaused] = useState(false);
  const { Icon, className } = Object.hasOwn(TONES, notice.type) ? TONES[notice.type] : TONES.info;

  useEffect(() => {
    if (paused) return undefined;
    const timer = setTimeout(onDismiss, durationFor(notice));
    return () => clearTimeout(timer);
  }, [notice, paused, onDismiss]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-lg border px-3 py-2.5 text-sm shadow-lg ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 break-words">{notice.text}</p>
      {notice.undo && (
        <button type="button" onClick={onUndo} className="shrink-0 font-semibold underline">
          Undo
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export default function Toast({ notice, onUndo, onDismiss }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 sm:justify-end sm:px-6"
    >
      {notice && (
        <ToastMessage
          key={`${notice.type}:${notice.text}`}
          notice={notice}
          onUndo={onUndo}
          onDismiss={onDismiss}
        />
      )}
    </div>
  );
}
