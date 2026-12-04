export const PANEL =
  'flex scroll-mt-16 flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs';

export const STICKY_PANEL = 'lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto';

export const LABEL = 'block text-xs font-medium text-slate-700';

export const SECTION_LABEL = 'text-xs font-semibold tracking-wide text-slate-500 uppercase';

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';

export const BUTTON = Object.freeze({
  primary: `${BUTTON_BASE} bg-indigo-600 px-3 py-2 text-white hover:bg-indigo-700`,
  secondary: `${BUTTON_BASE} border border-slate-300 bg-white px-3 py-2 text-slate-700 hover:bg-slate-50`,
  danger: `${BUTTON_BASE} border border-rose-200 bg-white px-3 py-2 text-rose-700 hover:bg-rose-50`,
  run: `${BUTTON_BASE} w-full bg-emerald-600 px-4 py-2.5 text-sm text-white hover:bg-emerald-700`,
});

export function inputClass(invalid, extra = '') {
  const state = invalid
    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
    : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200';
  return `w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:outline-hidden ${state} ${extra}`;
}
