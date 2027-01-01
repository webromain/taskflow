import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cx } from './cx';
import { StatusIcon } from './icons';
import { ToastContext, type ToastApi, type ToastType } from './toastContext';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

const styles: Record<ToastType, string> = {
  success: 'bg-ink-900 text-white',
  error: 'bg-red-700 text-white',
  info: 'bg-ink-900 text-white',
};

export interface ToastProps {
  message: string;
  type?: ToastType;
  onClose: () => void;
}

/** Une notification. Les erreurs sont annoncées immédiatement (role="alert"), les autres poliment. */
export function Toast({ message, type = 'info', onClose }: ToastProps) {
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      data-type={type}
      className={cx(
        'pointer-events-auto flex w-full items-start gap-3 rounded-2xl px-4 ring-1 ring-white/20 py-3 text-sm shadow-lg sm:w-80',
        styles[type],
      )}
    >
      {type === 'success' && <StatusIcon status="DONE" className="mt-0.5 text-done" />}
      <p className="min-w-0 flex-1 break-words">{message}</p>
      <button
        type="button"
        onClick={onClose}
        aria-label="Fermer la notification"
        className="-m-1 rounded p-1.5 opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-white"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

export interface ToastProviderProps {
  children: ReactNode;
  /** Durée d'affichage en ms (0 = jusqu'à fermeture manuelle). */
  duration?: number;
}

/** Fournit useToast() à l'application et affiche la pile de notifications. */
export function ToastProvider({ children, duration = 4000 }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const show = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = nextId.current++;
      setToasts((list) => [...list, { id, message, type }]);
      if (duration > 0)
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), duration),
        );
    },
    [duration, dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      dismiss,
      success: (m) => show(m, 'success'),
      error: (m) => show(m, 'error'),
      info: (m) => show(m, 'info'),
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-4 top-4 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:top-auto sm:right-4 sm:bottom-4"
      >
        {toasts.map((t) => (
          <Toast key={t.id} message={t.message} type={t.type} onClose={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
