/**
 * PropertiesPanel.tsx
 *
 * Inspector contextual para editar en tiempo real un ciclo, figura o conexión.
 * - Desktop (>=1024px): panel lateral derecho.
 * - Tablet (768–1023px): drawer derecho con fondo atenuado.
 * - Móvil (<768px): hoja inferior (bottom sheet) con inputs de 16px para evitar zoom iOS.
 */
import { useCallback, useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useWorkflowStore } from '../../store/workflowStore';
import { useToastStore } from '../../store/toastStore';
import {
  PHASES,
  isWorkflowNode,
  isShapeNode,
  type AppNode,
  type WorkflowEdge,
  type ActionWorkflowNodeData,
  type ShapeNodeData,
  type WorkflowEdgeData,
  type ShapeKind,
  type ArrowDirection,
  type EdgeStrokeStyle,
} from '../../types/workflow.types';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { IconClose, IconCopy, IconSplineReset, IconTrash } from '../ui/Icons';
import './PropertiesPanel.css';

interface PropertiesPanelProps {
  node: AppNode | null;
  edge: WorkflowEdge | null;
  isMobile: boolean;
  isTablet: boolean;
}

export function PropertiesPanel({
  node,
  edge,
  isMobile,
  isTablet,
}: PropertiesPanelProps) {
  const {
    updateNodeData,
    deleteNode,
    duplicateNode,
    setSelectedNodeId,
    updateEdgeData,
    deleteEdge,
    setSelectedEdgeId,
  } = useWorkflowStore(
    useShallow((s) => ({
      updateNodeData: s.updateNodeData,
      deleteNode: s.deleteNode,
      duplicateNode: s.duplicateNode,
      setSelectedNodeId: s.setSelectedNodeId,
      updateEdgeData: s.updateEdgeData,
      deleteEdge: s.deleteEdge,
      setSelectedEdgeId: s.setSelectedEdgeId,
    }))
  );

  const showToast = useToastStore((s) => s.showToast);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const isOpen = node !== null || edge !== null;
  const needsOverlay = (isMobile || isTablet) && isOpen;

  const handleClose = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }, [setSelectedNodeId, setSelectedEdgeId]);

  // Cerrar inspector con Escape si no hay diálogo abierto
  useEffect(() => {
    if (!isOpen || confirmDeleteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, confirmDeleteOpen, handleClose]);

  const handleWorkflowField = useCallback(
    (field: keyof ActionWorkflowNodeData, value: string) => {
      if (!node || !isWorkflowNode(node)) return;
      updateNodeData(
        node.id,
        { [field]: value },
        { coalesceKey: `node-${node.id}-${String(field)}` }
      );
    },
    [node, updateNodeData]
  );

  const handleShapeField = useCallback(
    <K extends keyof ShapeNodeData>(field: K, value: ShapeNodeData[K]) => {
      if (!node || !isShapeNode(node)) return;
      updateNodeData(
        node.id,
        { [field]: value },
        { coalesceKey: field === 'shapeType' ? undefined : `shape-${node.id}-${String(field)}` }
      );
    },
    [node, updateNodeData]
  );

  const handleEdgeField = useCallback(
    <K extends keyof WorkflowEdgeData>(
      field: K,
      value: WorkflowEdgeData[K],
      coalesce = false
    ) => {
      if (!edge) return;
      updateEdgeData(
        edge.id,
        { [field]: value },
        coalesce ? { coalesceKey: `edge-${edge.id}-${String(field)}` } : undefined
      );
    },
    [edge, updateEdgeData]
  );

  const handleResetCurve = useCallback(() => {
    if (!edge) return;
    updateEdgeData(edge.id, { midOffsetX: 0, midOffsetY: 0 });
  }, [edge, updateEdgeData]);

  const handleDuplicate = useCallback(() => {
    if (!node) return;
    duplicateNode(node.id);
    showToast(
      isShapeNode(node) ? 'Figura duplicada' : 'Ciclo duplicado',
      'info',
      2500
    );
  }, [node, duplicateNode, showToast]);

  const handleConfirmDeleteNode = useCallback(() => {
    if (!node) return;
    const isShape = isShapeNode(node);
    setConfirmDeleteOpen(false);
    deleteNode(node.id);
    showToast(isShape ? 'Figura eliminada' : 'Ciclo eliminado', 'info', 3000);
  }, [node, deleteNode, showToast]);

  const handleDeleteEdge = useCallback(() => {
    if (!edge) return;
    deleteEdge(edge.id);
    showToast('Conexión eliminada', 'info', 2500);
  }, [edge, deleteEdge, showToast]);

  const subtitle = node
    ? isWorkflowNode(node)
      ? `Ciclo ${node.data.code || ''}`.trim()
      : `Figura ${node.data.code || ''}`.trim()
    : edge
      ? 'Conexión seleccionada'
      : '';

  const entityNoun = node && isShapeNode(node) ? 'figura' : 'ciclo';

  return (
    <>
      {needsOverlay && (
        <div
          className="props-overlay"
          data-export-ignore="true"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`props-panel${isOpen ? ' props-panel--open' : ''}${isMobile ? ' props-panel--mobile' : ''}`}
        data-export-ignore="true"
        aria-label="Inspector de propiedades"
        aria-hidden={!isOpen}
      >
        {isMobile && (
          <div className="props-drag-handle" aria-hidden="true">
            <div className="props-drag-bar" />
          </div>
        )}

        <div className="props-header">
          <div className="props-header-text">
            <h2 className="props-title">Propiedades</h2>
            <p className="props-subtitle">{subtitle}</p>
          </div>
          <button
            type="button"
            className="props-close"
            onClick={handleClose}
            aria-label="Cerrar panel de propiedades"
            title="Cerrar (Esc)"
          >
            <IconClose size={16} />
          </button>
        </div>

        <div className="props-body">
          {node && isWorkflowNode(node) && (
            <>
              <div className="props-field">
                <label className="props-label" htmlFor="prop-code">
                  Código del Ciclo
                </label>
                <input
                  id="prop-code"
                  className="props-input props-input--mono"
                  type="text"
                  value={node.data.code}
                  onChange={(e) => handleWorkflowField('code', e.target.value)}
                  placeholder="Ej: C-001"
                  maxLength={20}
                />
              </div>

              <div className="props-field">
                <label className="props-label" htmlFor="prop-label">
                  Nombre del Ciclo
                </label>
                <input
                  id="prop-label"
                  className="props-input"
                  type="text"
                  value={node.data.label}
                  onChange={(e) => handleWorkflowField('label', e.target.value)}
                  placeholder="Ej: Ciclo de Entrega"
                  maxLength={150}
                />
              </div>

              <div className="props-field">
                <label className="props-label" htmlFor="prop-client">
                  <span
                    className="props-label-dot"
                    style={{ background: 'var(--color-prep)' }}
                    aria-hidden="true"
                  />
                  <span>Cliente</span>
                  <span className="props-label-hint">izquierda</span>
                </label>
                <input
                  id="prop-client"
                  className="props-input"
                  type="text"
                  value={node.data.client}
                  onChange={(e) => handleWorkflowField('client', e.target.value)}
                  placeholder="Ej: Departamento de TI"
                  maxLength={40}
                />
              </div>

              <div className="props-field">
                <label className="props-label" htmlFor="prop-performer">
                  <span
                    className="props-label-dot"
                    style={{ background: 'var(--color-neg)' }}
                    aria-hidden="true"
                  />
                  <span>Realizador</span>
                  <span className="props-label-hint">derecha</span>
                </label>
                <input
                  id="prop-performer"
                  className="props-input"
                  type="text"
                  value={node.data.performer}
                  onChange={(e) => handleWorkflowField('performer', e.target.value)}
                  placeholder="Ej: Equipo de Desarrollo"
                  maxLength={40}
                />
              </div>

              <div className="props-divider" />

              <div className="props-field">
                <span className="props-label">Fases del Ciclo</span>
                <div className="props-phases">
                  {PHASES.map((phase, idx) => (
                    <div key={phase.id} className="props-phase-item">
                      <span
                        className="props-phase-num"
                        style={{ background: phase.color }}
                        aria-hidden="true"
                      >
                        {idx + 1}
                      </span>
                      <div className="props-phase-meta">
                        <div className="props-phase-name">{phase.label}</div>
                        <div className="props-phase-range">
                          {phase.startDeg}° → {phase.endDeg}°
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="props-field">
                <span className="props-label">ID interno</span>
                <div className="props-id" title={node.id}>
                  {node.id}
                </div>
              </div>
            </>
          )}

          {node && isShapeNode(node) && (
            <>
              <div className="props-field">
                <label className="props-label" htmlFor="prop-shape-code">
                  Código de Figura
                </label>
                <input
                  id="prop-shape-code"
                  className="props-input props-input--mono"
                  type="text"
                  value={node.data.code}
                  onChange={(e) => handleShapeField('code', e.target.value)}
                  placeholder="Ej: F-001"
                  maxLength={20}
                />
              </div>

              <div className="props-field">
                <label className="props-label" htmlFor="prop-shape-type">
                  Tipo de Figura
                </label>
                <select
                  id="prop-shape-type"
                  className="props-input props-select"
                  value={node.data.shapeType}
                  onChange={(e) =>
                    handleShapeField('shapeType', e.target.value as ShapeKind)
                  }
                >
                  <option value="circle">Círculo con cruz (+)</option>
                  <option value="rhombus">Rombo</option>
                </select>
              </div>

              <div className="props-field">
                <label className="props-label" htmlFor="prop-shape-label">
                  Etiqueta inferior (opcional)
                </label>
                <input
                  id="prop-shape-label"
                  className="props-input"
                  type="text"
                  value={node.data.label}
                  onChange={(e) => handleShapeField('label', e.target.value)}
                  placeholder="Ej: Decisión"
                  maxLength={150}
                />
              </div>

              <div className="props-divider" />

              <div className="props-field">
                <span className="props-label">ID interno</span>
                <div className="props-id" title={node.id}>
                  {node.id}
                </div>
              </div>
            </>
          )}

          {!node && edge && (
            <>
              <div className="props-field">
                <label className="props-label" htmlFor="prop-edge-dir">
                  Dirección de las flechas
                </label>
                <select
                  id="prop-edge-dir"
                  className="props-input props-select"
                  value={edge.data?.arrowDirection ?? 'none'}
                  onChange={(e) =>
                    handleEdgeField(
                      'arrowDirection',
                      e.target.value as ArrowDirection
                    )
                  }
                >
                  <option value="forward">Hacia adelante (Destino)</option>
                  <option value="backward">Hacia atrás (Origen)</option>
                  <option value="both">Ambas direcciones</option>
                  <option value="none">Sin flechas</option>
                </select>
              </div>

              <div className="props-field">
                <label className="props-label" htmlFor="prop-edge-style">
                  Estilo de línea
                </label>
                <select
                  id="prop-edge-style"
                  className="props-input props-select"
                  value={edge.data?.strokeStyle ?? 'solid'}
                  onChange={(e) =>
                    handleEdgeField(
                      'strokeStyle',
                      e.target.value as EdgeStrokeStyle
                    )
                  }
                >
                  <option value="solid">Línea continua</option>
                  <option value="dashed">Línea punteada</option>
                </select>
              </div>

              <div className="props-field">
                <label className="props-label" htmlFor="prop-edge-label">
                  Texto sobre la conexión
                </label>
                <input
                  id="prop-edge-label"
                  className="props-input"
                  type="text"
                  placeholder="Ej: Autoriza"
                  value={edge.data?.label ?? ''}
                  onChange={(e) => handleEdgeField('label', e.target.value, true)}
                  maxLength={40}
                />
              </div>

              <div className="props-divider" />

              <div className="props-field">
                <span className="props-label">Curvatura manual</span>
                <p className="props-helper">
                  Arrastra el punto central sobre la flecha en el lienzo para
                  ajustar su curva.
                </p>
                <button
                  type="button"
                  className="props-btn props-btn--secondary"
                  onClick={handleResetCurve}
                  disabled={
                    (edge.data?.midOffsetX ?? 0) === 0 &&
                    (edge.data?.midOffsetY ?? 0) === 0
                  }
                >
                  <IconSplineReset size={15} />
                  <span>Resetear curva (recta)</span>
                </button>
              </div>

              <div className="props-field">
                <span className="props-label">ID interno</span>
                <div className="props-id" title={edge.id}>
                  {edge.id}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="props-footer">
          {node && (
            <div className="props-footer-actions">
              <button
                type="button"
                className="props-btn props-btn--secondary"
                onClick={handleDuplicate}
                title="Duplicar elemento (Ctrl+D)"
              >
                <IconCopy size={15} />
                <span>Duplicar</span>
              </button>
              <button
                type="button"
                id="btn-delete-node"
                className="props-btn props-btn--danger"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <IconTrash size={15} />
                <span>
                  {isShapeNode(node) ? 'Eliminar Figura' : 'Eliminar Ciclo'}
                </span>
              </button>
            </div>
          )}

          {!node && edge && (
            <button
              type="button"
              id="btn-delete-edge"
              className="props-btn props-btn--danger"
              onClick={handleDeleteEdge}
            >
              <IconTrash size={15} />
              <span>Eliminar Conexión</span>
            </button>
          )}
        </div>
      </aside>

      <ConfirmDialog
        isOpen={confirmDeleteOpen && node !== null}
        title={`¿Eliminar ${entityNoun}?`}
        description={`Se eliminará "${node?.data.label || node?.data.code || entityNoun}" junto con sus conexiones asociadas. Puedes deshacerlo con Ctrl+Z.`}
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={handleConfirmDeleteNode}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
