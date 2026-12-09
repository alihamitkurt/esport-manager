import React from 'react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useEsports } from '../context/EsportsContext';

export const ToastContainer: React.FC<{ includeUndo?: boolean }> = ({ includeUndo = true }) => {
  const { toasts, undoAction, dismissToast, dismissUndo, undoLastDelete } = useEsports();

  if (toasts.length === 0 && (!includeUndo || !undoAction)) return null;

  return (
    <div className="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2">
      {includeUndo && undoAction && (
        <div
          key={undoAction.id}
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-lg border border-amber-700/70 bg-[#211b10]/95 px-3.5 py-3 text-sm text-amber-50 shadow-xl"
        >
          <span className="min-w-0 flex-1">{undoAction.message}</span>
          <button
            type="button"
            onClick={undoLastDelete}
            className="shrink-0 rounded-md bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-amber-400"
          >
            Geri Al
          </button>
          <button
            type="button"
            onClick={dismissUndo}
            className="shrink-0 rounded p-1 text-amber-200/70 hover:bg-amber-100/10 hover:text-amber-100"
            aria-label="Geri alma bildirimini kapat"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {toasts.map((toast) => {
        const styles =
          toast.type === 'error'
            ? 'border-bozok-primary/35 bg-bozok-primary/10 text-bozok-primary'
            : toast.type === 'info'
              ? 'border-zinc-700 bg-[#181b22]/95 text-zinc-100'
              : 'border-emerald-800/70 bg-emerald-950/95 text-emerald-100';

        const Icon =
          toast.type === 'error'
            ? AlertCircle
            : toast.type === 'info'
              ? Info
              : CheckCircle2;

        return (
          <div
            key={toast.id}
            className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm shadow-xl ${styles}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 opacity-70 hover:opacity-100"
              aria-label="Bildirimi kapat"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
