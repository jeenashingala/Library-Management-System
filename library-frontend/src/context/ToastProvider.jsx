import { useCallback, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { ToastContext } from './toastContext';

const VARIANT_STYLES = {
  success: {
    container: 'bg-slate-900/95 border-emerald-500/40 text-slate-100',
    icon: CheckCircle2,
    iconColor: 'text-emerald-400',
  },
  error: {
    container: 'bg-slate-900/95 border-rose-500/40 text-slate-100',
    icon: AlertCircle,
    iconColor: 'text-rose-400',
  },
  info: {
    container: 'bg-slate-900/95 border-indigo-500/40 text-slate-100',
    icon: Info,
    iconColor: 'text-indigo-400',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message, variant = 'info', duration = 4000) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
      return id;
    },
    [removeToast]
  );

  const toast = {
    success: (msg, duration) => addToast(msg, 'success', duration),
    error: (msg, duration) => addToast(msg, 'error', duration ?? 5500),
    info: (msg, duration) => addToast(msg, 'info', duration),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        className="fixed inset-x-3 bottom-20 lg:inset-x-auto lg:bottom-4 lg:right-4 z-50 flex flex-col gap-2.5 sm:max-w-sm sm:mx-auto lg:mx-0 sm:w-full pointer-events-none"
      >
        {toasts.map((item) => {
          const style = VARIANT_STYLES[item.variant] || VARIANT_STYLES.info;
          const Icon = style.icon;
          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md transition-all ${style.container}`}
            >
              <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${style.iconColor}`} />
              <p className="text-sm leading-snug flex-1">{item.message}</p>
              <button
                type="button"
                onClick={() => removeToast(item.id)}
                className="text-slate-400 hover:text-slate-200 transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
