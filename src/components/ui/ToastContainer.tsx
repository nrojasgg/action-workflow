import { useToastStore } from '../../store/toastStore';
import { IconAlert, IconCheck, IconClose } from './Icons';
import './ToastContainer.css';

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="toast-stack"
      data-export-ignore="true"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.kind === 'error' ? 'alert' : 'status'}
          className={`toast-item toast-item--${toast.kind}`}
        >
          <span className="toast-icon" aria-hidden="true">
            {toast.kind === 'loading' && <span className="toast-spinner" />}
            {toast.kind === 'success' && <IconCheck size={15} />}
            {toast.kind === 'error' && <IconAlert size={15} />}
            {toast.kind === 'info' && <IconAlert size={15} />}
          </span>
          <span className="toast-message">{toast.message}</span>
          {toast.kind !== 'loading' && (
            <button
              type="button"
              className="toast-dismiss"
              onClick={() => dismissToast(toast.id)}
              aria-label="Cerrar notificación"
            >
              <IconClose size={13} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
