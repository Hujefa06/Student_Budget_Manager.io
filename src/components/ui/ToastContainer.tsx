import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useFinance } from '../../context/useFinance';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useFinance();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-full max-w-sm flex-col gap-2.5 sm:bottom-5"
    >
      {toasts.map((toast) => {
        const iconMap = {
          success: <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />,
          error: <XCircle className="h-5 w-5 shrink-0 text-rose-400" />,
          warning: <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />,
          info: <Info className="h-5 w-5 shrink-0 text-cyan-400" />,
        };
        const borderMap = {
          success: 'border-emerald-500/35',
          error: 'border-rose-500/35',
          warning: 'border-amber-500/35',
          info: 'border-cyan-500/35',
        };

        return (
          <div
            key={toast.id}
            className={`glass-panel-strong pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-2xl transition-all ${borderMap[toast.variant]}`}
          >
            {iconMap[toast.variant]}
            <div className="min-w-0 flex-1">
              <p className="text-primary-theme text-sm font-semibold">{toast.title}</p>
              {toast.description && (
                <p className="text-muted-theme mt-0.5 text-xs">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-muted-theme hover:text-primary-theme rounded-lg p-1 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
