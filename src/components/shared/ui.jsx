import { AlertCircle, CheckCircle2, MinusCircle, OctagonX, XCircle } from 'lucide-react';
import { MAX_INPUT_LENGTH, formatCount } from '../../utils/limits.js';

const STATUS = Object.freeze({
  success: {
    label: 'Success',
    Icon: CheckCircle2,
    className: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  },
  passed: {
    label: 'Passed',
    Icon: CheckCircle2,
    className: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  },
  stopped: {
    label: 'Stopped',
    Icon: OctagonX,
    className: 'bg-amber-50 text-amber-900 ring-amber-200',
  },
  skipped: {
    label: 'Skipped',
    Icon: MinusCircle,
    className: 'bg-slate-100 text-slate-700 ring-slate-200',
  },
  failed: { label: 'Failed', Icon: XCircle, className: 'bg-rose-50 text-rose-800 ring-rose-200' },
});

export function StatusBadge({ status }) {
  const { label, Icon, className } = Object.hasOwn(STATUS, status) ? STATUS[status] : STATUS.failed;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

export function FieldError({ id, message }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 flex items-start gap-1 text-xs font-medium text-rose-700">
      <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

export function CharCount({ value }) {
  if (value.length <= MAX_INPUT_LENGTH * 0.8) return null;
  const over = value.length > MAX_INPUT_LENGTH;
  return (
    <span className={`text-xs ${over ? 'font-semibold text-rose-700' : 'text-slate-500'}`}>
      {formatCount(value.length)} / {formatCount(MAX_INPUT_LENGTH)}
    </span>
  );
}

export function Required() {
  return (
    <span className="text-rose-700" aria-hidden="true">
      {' *'}
    </span>
  );
}

export function Kbd({ children }) {
  return (
    <kbd
      aria-hidden="true"
      className="ml-1 hidden rounded bg-black/15 px-1 py-px font-sans text-[10px] font-medium lg:inline"
    >
      {children}
    </kbd>
  );
}

export function IconButton({ id, label, onClick, disabled, tone = 'default', children }) {
  const color =
    tone === 'danger'
      ? 'text-slate-500 hover:bg-rose-50 hover:text-rose-700'
      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900';
  return (
    <button
      id={id}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`rounded-md p-1.5 transition disabled:cursor-not-allowed disabled:opacity-40 ${color}`}
    >
      {children}
    </button>
  );
}
