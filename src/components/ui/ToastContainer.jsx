import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(92vw,380px)] flex-col gap-2.5"
    >
      {toasts.map((toast) => {
        const styles =
          toast.type === 'success'
            ? {
                wrap: 'border-emerald-200 bg-white',
                iconWrap: 'bg-emerald-50 text-emerald-600',
                Icon: CheckCircle2,
              }
            : toast.type === 'error'
              ? {
                  wrap: 'border-rose-200 bg-white',
                  iconWrap: 'bg-rose-50 text-rose-600',
                  Icon: AlertCircle,
                }
              : toast.type === 'warning'
                ? {
                    wrap: 'border-amber-200 bg-white',
                    iconWrap: 'bg-amber-50 text-amber-600',
                    Icon: AlertTriangle,
                  }
                : {
                    wrap: 'border-blue-200 bg-white',
                    iconWrap: 'bg-blue-50 text-blue-600',
                    Icon: Info,
                  };

        const Icon = styles.Icon;
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-elevated transition ${styles.wrap}`}
          >
            <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${styles.iconWrap}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              {toast.title && <p className="text-xs font-bold text-navy-900">{toast.title}</p>}
              <p className="text-xs leading-relaxed text-slate-600">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
