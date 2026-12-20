import { AlertCircle, Inbox, Loader2 } from 'lucide-react';

export const PageLoader = ({ label = 'Loading...' }) => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-950 text-slate-300">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/10">
      <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
    </div>
    <p className="text-sm font-medium text-slate-400">{label}</p>
  </div>
);

export const ErrorAlert = ({ message, onDismiss }) => {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium text-rose-300 transition hover:text-rose-100"
        >
          Dismiss
        </button>
      )}
    </div>
  );
};

export const EmptyState = ({ icon: Icon = Inbox, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-14 text-center">
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 text-slate-400">
      <Icon className="h-6 w-6" />
    </div>
    <h3 className="text-base font-semibold text-slate-100">{title}</h3>
    <p className="mt-1.5 max-w-sm text-sm text-slate-400">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);
