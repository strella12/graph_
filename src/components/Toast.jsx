import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export default function Toast({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error' || t.type === 'warning'
              ? AlertCircle
              : Info;
        const iconColor =
          t.type === 'success'
            ? '#2F5D3E'
            : t.type === 'error'
              ? '#8F3B3B'
              : t.type === 'warning'
                ? '#7A5320'
                : '#263B35';

        return (
          <div key={t.id} className={`toast ${t.type || 'info'}`}>
            <Icon size={17} style={{ color: iconColor, marginTop: 1, flexShrink: 0 }} />
            <div className="toast-body">
              {t.title && <div className="toast-title">{t.title}</div>}
              <div className="toast-msg">{t.message}</div>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ height: 24, width: 24, padding: 0 }}
              onClick={() => onDismiss(t.id)}
              aria-label="Tutup notifikasi"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
