/**
 * ControlPanel.tsx
 *
 * Panel lateral de herramientas del editor Action Workflow.
 * - Desktop (>=1024px): panel flotante acoplado a la izquierda, colapsable desde su cabecera.
 * - Tablet (768–1023px): colapsado por defecto; se despliega como drawer lateral.
 * - Móvil (<768px): drawer deslizable abierto desde la barra superior.
 */
import { useRef, useState, useCallback, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useWorkflowStore } from '../../store/workflowStore';
import { useToastStore } from '../../store/toastStore';
import { PHASES } from '../../types/workflow.types';
import {
  importFromDrive,
  exportToDrive,
  disconnectDrive,
  isConnected,
  isDriveConfigured,
  parseWorkflowSchema,
  formatError,
} from '../../services/googleDrive';
import { ExportModal } from './ExportModal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import {
  IconActionLogo,
  IconClose,
  IconCloudDownload,
  IconCloudOff,
  IconCloudUpload,
  IconCycle,
  IconDownload,
  IconImage,
  IconPanelLeftClose,
  IconPanelLeftOpen,
  IconReset,
  IconShape,
  IconUpload,
} from '../ui/Icons';
import './ControlPanel.css';

interface ControlPanelProps {
  isOpen: boolean;
  isMobile: boolean;
  isTablet: boolean;
  onToggle: () => void;
  onClose: () => void;
  onAddNode: () => void;
  onAddShape: () => void;
  onExportPng: () => void;
}

export function ControlPanel({
  isOpen,
  isMobile,
  isTablet,
  onToggle,
  onClose,
  onAddNode,
  onAddShape,
  onExportPng,
}: ControlPanelProps) {
  const {
    exportGraph,
    importGraph,
    resetGraph,
    showPhaseLabels,
    setShowPhaseLabels,
    bwMode,
    setBwMode,
    fileName,
    setFileName,
  } = useWorkflowStore(
    useShallow((s) => ({
      exportGraph: s.exportGraph,
      importGraph: s.importGraph,
      resetGraph: s.resetGraph,
      showPhaseLabels: s.showPhaseLabels,
      setShowPhaseLabels: s.setShowPhaseLabels,
      bwMode: s.bwMode,
      setBwMode: s.setBwMode,
      fileName: s.fileName,
      setFileName: s.setFileName,
    }))
  );

  const showToast = useToastStore((s) => s.showToast);
  const updateToast = useToastStore((s) => s.updateToast);
  const dismissToast = useToastStore((s) => s.dismissToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveConnected, setDriveConnected] = useState(() => isConnected());
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportModalTarget, setExportModalTarget] = useState<'local' | 'drive'>('local');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const isDrawer = isMobile || isTablet;
  const driveAvailable = isDriveConfigured();

  // Cerrar drawer con Escape en móvil/tablet
  useEffect(() => {
    if (!isDrawer || !isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isDrawer, isOpen, onClose]);

  const closeIfDrawer = useCallback(() => {
    if (isDrawer) onClose();
  }, [isDrawer, onClose]);

  const handleDriveImport = useCallback(async () => {
    setDriveBusy(true);
    const toastId = showToast('Conectando con Google Drive…', 'loading');
    closeIfDrawer();

    try {
      const result = await importFromDrive();
      if (!result) {
        dismissToast(toastId);
        return;
      }

      importGraph(result.schema);
      setFileName(result.fileName);
      setDriveConnected(true);
      updateToast(
        toastId,
        `Importado "${result.fileName}.json" desde Drive`,
        'success'
      );
    } catch (err) {
      updateToast(toastId, `Error en Drive: ${formatError(err)}`, 'error', 5500);
    } finally {
      setDriveBusy(false);
    }
  }, [importGraph, setFileName, closeIfDrawer, showToast, updateToast, dismissToast]);

  const handleDriveDisconnect = useCallback(() => {
    disconnectDrive();
    setDriveConnected(false);
    showToast('Sesión de Google Drive desconectada', 'info');
  }, [showToast]);

  const handleExportLocalClick = () => {
    setExportModalTarget('local');
    setExportModalOpen(true);
    closeIfDrawer();
  };

  const handleDriveExportClick = () => {
    setExportModalTarget('drive');
    setExportModalOpen(true);
    closeIfDrawer();
  };

  const handleExportConfirm = useCallback(
    async (name: string) => {
      setExportModalOpen(false);
      setFileName(name);

      if (exportModalTarget === 'local') {
        const schema = exportGraph();
        const json = JSON.stringify(schema, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${name}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
        showToast(`Exportado "${name}.json"`, 'success');
        return;
      }

      setDriveBusy(true);
      const toastId = showToast('Subiendo diagrama a Google Drive…', 'loading');
      try {
        const schema = exportGraph();
        const fileId = await exportToDrive(schema, name);
        if (!fileId) {
          dismissToast(toastId);
          return;
        }
        setDriveConnected(true);
        updateToast(toastId, `Guardado "${name}.json" en Drive`, 'success');
      } catch (err) {
        updateToast(toastId, `Error en Drive: ${formatError(err)}`, 'error', 5500);
      } finally {
        setDriveBusy(false);
      }
    },
    [exportModalTarget, exportGraph, setFileName, showToast, updateToast, dismissToast]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const raw = String(ev.target?.result ?? '');
        const schema = parseWorkflowSchema(raw);
        importGraph(schema);
        const nameWithoutExt = file.name.replace(/\.json$/i, '');
        setFileName(nameWithoutExt);
        showToast(`Importado "${file.name}" correctamente`, 'success');
      } catch (err) {
        showToast(
          `No se pudo importar: ${formatError(err)}`,
          'error',
          6000
        );
      }
    };
    reader.onerror = () => {
      showToast('Error al leer el archivo local.', 'error', 5000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmReset = () => {
    setResetConfirmOpen(false);
    resetGraph();
    closeIfDrawer();
    showToast('Lienzo restablecido al diagrama inicial', 'info');
  };

  return (
    <>
      {/* Botón para expandir en desktop/tablet cuando el panel está cerrado */}
      {!isMobile && !isOpen && (
        <button
          type="button"
          className="ctrl-expand-btn"
          data-export-ignore="true"
          onClick={onToggle}
          aria-label="Abrir panel de herramientas"
          title="Abrir panel de herramientas"
        >
          <IconPanelLeftOpen size={18} />
        </button>
      )}

      {/* Backdrop cuando actúa como drawer (móvil o tablet) */}
      {isDrawer && isOpen && (
        <div
          className="ctrl-overlay"
          data-export-ignore="true"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Panel lateral */}
      {isOpen && (
        <nav
          className={`ctrl-panel${isDrawer ? ' ctrl-panel--drawer' : ''}`}
          data-export-ignore="true"
          aria-label="Panel de herramientas"
        >
          <header className="ctrl-header">
            <div className="ctrl-brand">
              <div className="ctrl-logo" aria-hidden="true">
                <IconActionLogo size={22} />
              </div>
              <div className="ctrl-brand-text">
                <h1 className="ctrl-title">Action Workflow</h1>
                <p className="ctrl-subtitle">Diagramas DDD</p>
              </div>
            </div>

            <button
              type="button"
              className="ctrl-collapse-btn"
              onClick={onClose}
              aria-label={isDrawer ? 'Cerrar menú' : 'Contraer panel'}
              title={isDrawer ? 'Cerrar menú' : 'Contraer panel'}
            >
              {isDrawer ? <IconClose size={17} /> : <IconPanelLeftClose size={17} />}
            </button>
          </header>

          <div className="ctrl-scroll">
            {/* Creación */}
            <section className="ctrl-section" aria-label="Elementos del diagrama">
              <h2 className="ctrl-section-title">Elementos</h2>
              <div className="ctrl-actions">
                <button
                  type="button"
                  className="ctrl-btn ctrl-btn--primary"
                  onClick={() => {
                    onAddNode();
                    closeIfDrawer();
                  }}
                >
                  <IconCycle size={16} />
                  <span>Nuevo Ciclo</span>
                </button>

                <button
                  type="button"
                  className="ctrl-btn ctrl-btn--primary"
                  onClick={() => {
                    onAddShape();
                    closeIfDrawer();
                  }}
                >
                  <IconShape size={16} />
                  <span>Nueva Figura</span>
                </button>
              </div>
            </section>

            <div className="ctrl-divider" />

            {/* Archivo local */}
            <section className="ctrl-section" aria-label="Archivo local">
              <h2 className="ctrl-section-title">Archivo</h2>
              <div className="ctrl-actions">
                <button
                  type="button"
                  className="ctrl-btn ctrl-btn--secondary"
                  onClick={() => {
                    fileInputRef.current?.click();
                    closeIfDrawer();
                  }}
                >
                  <IconUpload size={15} />
                  <span>Importar JSON</span>
                </button>

                <button
                  type="button"
                  className="ctrl-btn ctrl-btn--secondary"
                  onClick={handleExportLocalClick}
                >
                  <IconDownload size={15} />
                  <span>Exportar JSON</span>
                </button>

                <button
                  type="button"
                  className="ctrl-btn ctrl-btn--secondary"
                  onClick={() => {
                    closeIfDrawer();
                    onExportPng();
                  }}
                >
                  <IconImage size={15} />
                  <span>Exportar PNG</span>
                </button>
              </div>
            </section>

            <div className="ctrl-divider" />

            {/* Google Drive */}
            <section className="ctrl-section" aria-label="Google Drive">
              <h2 className="ctrl-section-title">Google Drive</h2>
              <div className="ctrl-actions">
                <button
                  type="button"
                  className="ctrl-btn ctrl-btn--drive"
                  onClick={handleDriveImport}
                  disabled={driveBusy || !driveAvailable}
                  title={
                    driveAvailable
                      ? 'Abrir archivo JSON desde Google Drive'
                      : 'Requiere VITE_GOOGLE_CLIENT_ID en el despliegue'
                  }
                >
                  <IconCloudDownload size={15} />
                  <span>Importar de Drive</span>
                </button>

                <button
                  type="button"
                  className="ctrl-btn ctrl-btn--drive"
                  onClick={handleDriveExportClick}
                  disabled={driveBusy || !driveAvailable}
                  title={
                    driveAvailable
                      ? 'Guardar diagrama JSON en Google Drive'
                      : 'Requiere VITE_GOOGLE_CLIENT_ID en el despliegue'
                  }
                >
                  <IconCloudUpload size={15} />
                  <span>Guardar en Drive</span>
                </button>

                {driveConnected && (
                  <button
                    type="button"
                    className="ctrl-btn ctrl-btn--secondary"
                    onClick={handleDriveDisconnect}
                  >
                    <IconCloudOff size={15} />
                    <span>Desconectar Drive</span>
                  </button>
                )}
              </div>
            </section>

            <div className="ctrl-divider" />

            {/* Configuración de vista */}
            <section className="ctrl-section" aria-label="Configuración de vista">
              <h2 className="ctrl-section-title">Vista</h2>
              <div className="ctrl-toggles">
                <label className="ctrl-toggle-row">
                  <span className="ctrl-toggle-label">Etiquetas de fase</span>
                  <input
                    type="checkbox"
                    className="ctrl-switch"
                    checked={showPhaseLabels}
                    onChange={(e) => setShowPhaseLabels(e.target.checked)}
                  />
                </label>

                <label className="ctrl-toggle-row">
                  <span className="ctrl-toggle-label">Modo Blanco y Negro</span>
                  <input
                    type="checkbox"
                    className="ctrl-switch"
                    checked={bwMode}
                    onChange={(e) => setBwMode(e.target.checked)}
                  />
                </label>
              </div>
            </section>

            <div className="ctrl-divider" />

            {/* Leyenda de fases */}
            <section className="ctrl-section" aria-label="Leyenda de fases">
              <h2 className="ctrl-section-title">Fases del Ciclo</h2>
              <ul className="ctrl-legend-list">
                {PHASES.map((phase) => (
                  <li key={phase.id} className="ctrl-legend-item">
                    <span
                      className="ctrl-legend-dot"
                      style={{ background: phase.color }}
                      aria-hidden="true"
                    />
                    <span className="ctrl-legend-label">{phase.label}</span>
                  </li>
                ))}
              </ul>
            </section>

            <div className="ctrl-divider" />

            {/* Restablecer */}
            <section className="ctrl-section">
              <button
                type="button"
                className="ctrl-btn ctrl-btn--danger"
                onClick={() => setResetConfirmOpen(true)}
              >
                <IconReset size={15} />
                <span>Restablecer lienzo</span>
              </button>
            </section>

            {/* Atajos (solo desktop) */}
            {!isDrawer && (
              <p className="ctrl-shortcuts">
                <span><kbd>Ctrl+Z</kbd> Deshacer</span>
                <span><kbd>Ctrl+C/V</kbd> Copiar</span>
                <span><kbd>Del</kbd> Borrar</span>
              </p>
            )}
          </div>
        </nav>
      )}

      {/* Input oculto para importar JSON local */}
      <input
        ref={fileInputRef}
        id="file-import-input"
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        style={{ display: 'none' }}
        aria-label="Seleccionar archivo JSON para importar"
      />

      {/* Modal para nombrar exportación JSON */}
      <ExportModal
        isOpen={exportModalOpen}
        target={exportModalTarget}
        defaultName={
          fileName || `action-workflow-${new Date().toISOString().slice(0, 10)}`
        }
        onConfirm={handleExportConfirm}
        onCancel={() => setExportModalOpen(false)}
      />

      {/* Diálogo accesible para confirmar restablecimiento */}
      <ConfirmDialog
        isOpen={resetConfirmOpen}
        title="¿Restablecer el lienzo?"
        description="Se restaurará el diagrama inicial con los dos ciclos de ejemplo. Podrás deshacer esta acción con Ctrl+Z si fue un error."
        confirmLabel="Restablecer"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={handleConfirmReset}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </>
  );
}
