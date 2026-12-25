import { useState, useEffect, useId, useRef } from 'react';
import './ExportModal.css';

interface ExportModalProps {
  isOpen: boolean;
  target: 'local' | 'drive';
  defaultName: string;
  onConfirm: (name: string) => void;
  onCancel: () => void;
}

interface ExportModalFormProps {
  target: 'local' | 'drive';
  defaultName: string;
  onConfirm: (name: string) => void;
  onCancel: () => void;
}

function ExportModalForm({
  target,
  defaultName,
  onConfirm,
  onCancel,
}: ExportModalFormProps) {
  const [name, setName] = useState(defaultName);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const inputId = useId();

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onCancel]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed) onConfirm(trimmed);
  };

  return (
    <div
      className="export-modal-overlay"
      data-export-ignore="true"
      onClick={onCancel}
    >
      <div
        className="export-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id={titleId} className="export-modal-title">
          {target === 'drive' ? 'Guardar en Google Drive' : 'Exportar diagrama JSON'}
        </h3>
        <form onSubmit={handleSubmit}>
          <label htmlFor={inputId} className="export-modal-label">
            Nombre del archivo
          </label>
          <div className="export-modal-input-wrap">
            <input
              ref={inputRef}
              id={inputId}
              className="export-modal-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="mi-diagrama-ddd"
              maxLength={100}
              required
            />
            <span className="export-modal-ext" aria-hidden="true">
              .json
            </span>
          </div>
          <div className="export-modal-actions">
            <button
              type="button"
              className="export-modal-btn export-modal-btn--cancel"
              onClick={onCancel}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="export-modal-btn export-modal-btn--confirm"
              disabled={!name.trim()}
            >
              {target === 'drive' ? 'Guardar en Drive' : 'Descargar JSON'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ExportModal({
  isOpen,
  target,
  defaultName,
  onConfirm,
  onCancel,
}: ExportModalProps) {
  if (!isOpen) return null;
  return (
    <ExportModalForm
      key={`${target}-${defaultName}`}
      target={target}
      defaultName={defaultName}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
