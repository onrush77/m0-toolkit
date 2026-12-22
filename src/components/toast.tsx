import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { reportError } from '../utils/errors';

interface ToastAction {
  label: string;
  run: () => Promise<unknown>;
}
interface Toast {
  id: number;
  text: string;
  tone: 'success' | 'error';
  action?: ToastAction;
}
export interface Toaster {
  show: (text: string, tone?: Toast['tone'], action?: ToastAction) => void;
  /** Esegue un'azione; mostra l'esito e restituisce true se è riuscita. */
  run: (task: () => Promise<unknown>, success?: string, action?: ToastAction) => Promise<boolean>;
}

const ToastContext = createContext<Toaster | null>(null);

export function useToast(): Toaster {
  const toaster = useContext(ToastContext);
  if (!toaster) throw new Error('useToast richiede ToastProvider');
  return toaster;
}

export function ToastProvider({ position = 'bottom-4', children }: { position?: string; children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback<Toaster['show']>((text, tone = 'success', action) => {
    setToast({ id: Date.now() + Math.random(), text, tone, action });
  }, []);
  const run = useCallback<Toaster['run']>(
    async (task, success, action) => {
      try {
        await task();
        if (success) show(success, 'success', action);
        return true;
      } catch (error) {
        show(reportError(error).message, 'error');
        return false;
      }
    },
    [show],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.tone === 'error' || toast.action ? 7000 : 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  const value = useMemo(() => ({ show, run }), [show, run]);
  const action = toast?.action;
  return (
    <ToastContext value={value}>
      {children}
      <div role="status" className={`fixed ${position} left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2`}>
        {toast && (
          <div key={toast.id} className={`m0t-toast ${toast.tone}`}>
            {toast.text}
            {action && (
              <button
                type="button"
                className="ml-4 text-sun underline"
                onClick={() => {
                  setToast(null);
                  void run(action.run);
                }}
              >
                {action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
