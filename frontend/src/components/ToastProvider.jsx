
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';

import '../styles/toast.css';

const ToastContext = createContext(null);

const toastConfig = {
  success: {
    title: 'Berhasil!',
    icon: CheckCircle2,
  },
  error: {
    title: 'Gagal!',
    icon: AlertTriangle,
  },
  warning: {
    title: 'Perhatian!',
    icon: AlertTriangle,
  },
  info: {
    title: 'Informasi',
    icon: Info,
  },
};

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);
  const nextIdRef = useRef(0);

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setToast(null);
  }, []);

  const showToast = useCallback((message, type = 'info') => {
    const cleanMessage = String(message || '')
      .trim()
      .replace(/[.!?…]+$/, '');

    if (!cleanMessage) return;

    const normalizedType = toastConfig[type] ? type : 'info';
    const duration = ['error', 'warning'].includes(normalizedType)
      ? 5000
      : 3500;

    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }

    setToast({
      id: ++nextIdRef.current,
      message: cleanMessage,
      type: normalizedType,
      duration,
    });

    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, duration);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const config = toast
    ? toastConfig[toast.type]
    : null;

  const ToastIcon = config?.icon;

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}

      {toast && (
        <div
          className={`app-toast app-toast--${toast.type}`}
          style={{
            '--toast-duration': `${toast.duration}ms`,
          }}
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
          key={toast.id}
        >
          <span className="app-toast-icon">
            <ToastIcon size={21} />
          </span>

          <span className="app-toast-copy">
            <b>{config.title}</b>
            <small>{toast.message}</small>
          </span>

          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={dismissToast}
          >
            <X size={15} />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error(
      'useToast harus digunakan di dalam ToastProvider.'
    );
  }

  return context;
}
