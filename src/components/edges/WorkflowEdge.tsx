import { memo, useState, useRef, useEffect, useCallback } from 'react';
import {
  EdgeLabelRenderer,
  useStore,
  type EdgeProps,
  type Edge,
} from '@xyflow/react';
import { useWorkflowStore } from '../../store/workflowStore';
import type { WorkflowEdgeData } from '../../types/workflow.types';
import './WorkflowEdge.css';

function WorkflowEdgeInner({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  style = {},
  data,
  selected,
}: EdgeProps<Edge<WorkflowEdgeData>>) {
  const updateEdgeData = useWorkflowStore((s) => s.updateEdgeData);
  const pushHistory = useWorkflowStore((s) => s.pushHistory);
  const bwMode = useWorkflowStore((s) => s.bwMode);
  const zoom = useStore((s) => s.transform[2] || 1);

  const [isDragging, setIsDragging] = useState(false);
  const activePointerIdRef = useRef<number | null>(null);
  const startPosRef = useRef({ x: 0, y: 0, mx: 0, my: 0 });

  const arrowDirection = data?.arrowDirection ?? 'none';
  const strokeStyle = data?.strokeStyle ?? 'solid';
  const midOffsetX = data?.midOffsetX ?? 0;
  const midOffsetY = data?.midOffsetY ?? 0;

  const baseMidX = (sourceX + targetX) / 2;
  const baseMidY = (sourceY + targetY) / 2;
  const controlX = baseMidX + midOffsetX;
  const controlY = baseMidY + midOffsetY;

  // Punto real sobre la curva Bézier cuadrática en t=0.5
  const curveMidX = 0.25 * sourceX + 0.5 * controlX + 0.25 * targetX;
  const curveMidY = 0.25 * sourceY + 0.5 * controlY + 0.25 * targetY;

  const labelOffsetX = curveMidX - controlX;
  const labelOffsetY = curveMidY - controlY;

  const edgePath = `M ${sourceX},${sourceY} Q ${controlX},${controlY} ${targetX},${targetY}`;

  const angleStart =
    Math.atan2(controlY - sourceY, controlX - sourceX) * (180 / Math.PI);
  const angleEnd =
    Math.atan2(targetY - controlY, targetX - controlX) * (180 / Math.PI);

  const endDrag = useCallback((el?: HTMLDivElement | null, pointerId?: number) => {
    if (el && pointerId !== undefined) {
      try {
        if (el.hasPointerCapture(pointerId)) {
          el.releasePointerCapture(pointerId);
        }
      } catch {
        // ignore if already released
      }
    }
    activePointerIdRef.current = null;
    setIsDragging(false);
  }, []);

  // Limpiar estado de arrastre si la ventana pierde el foco en medio del gesto
  useEffect(() => {
    if (!isDragging) return;
    const handleBlur = () => endDrag();
    window.addEventListener('blur', handleBlur);
    return () => window.removeEventListener('blur', handleBlur);
  }, [isDragging, endDrag]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignorar segundos dedos mientras hay un arrastre activo
    if (activePointerIdRef.current !== null) return;
    e.stopPropagation();
    pushHistory();
    activePointerIdRef.current = e.pointerId;
    setIsDragging(true);
    startPosRef.current = {
      x: e.clientX,
      y: e.clientY,
      mx: midOffsetX,
      my: midOffsetY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - startPosRef.current.x;
    const dy = e.clientY - startPosRef.current.y;

    updateEdgeData(
      id,
      {
        midOffsetX: startPosRef.current.mx + dx / zoom,
        midOffsetY: startPosRef.current.my + dy / zoom,
      },
      { recordHistory: false }
    );
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    endDrag(e.currentTarget, e.pointerId);
  };

  const showStartArrow = arrowDirection === 'backward' || arrowDirection === 'both';
  const showEndArrow = arrowDirection === 'forward' || arrowDirection === 'both';

  const baseColor = bwMode
    ? '#0f172a'
    : (style.stroke as string | undefined) || '#6C8EBF';
  const strokeColor = selected
    ? bwMode
      ? '#1e3a8a'
      : '#a8c8f5'
    : baseColor;
  const actualStrokeWidth = Number(style.strokeWidth ?? 2);

  const finalStyle: React.CSSProperties = {
    ...style,
    stroke: strokeColor,
    strokeWidth: selected ? actualStrokeWidth * 1.45 : actualStrokeWidth,
    strokeDasharray: strokeStyle === 'dashed' ? '8 6' : 'none',
  };

  return (
    <>
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={22}
        className="react-flow__edge-interaction"
      />

      <path
        id={id}
        d={edgePath}
        style={finalStyle}
        fill="none"
        className="react-flow__edge-path"
      />

      {showStartArrow && (
        <polygon
          points="0,0 -12,-5.5 -12,5.5"
          fill={strokeColor}
          transform={`translate(${sourceX}, ${sourceY}) rotate(${angleStart + 180})`}
        />
      )}
      {showEndArrow && (
        <polygon
          points="0,0 -12,-5.5 -12,5.5"
          fill={strokeColor}
          transform={`translate(${targetX}, ${targetY}) rotate(${angleEnd})`}
        />
      )}

      <EdgeLabelRenderer>
        <div
          className="edge-overlay-anchor"
          style={{
            transform: `translate(-50%, -50%) translate(${controlX}px, ${controlY}px)`,
            zIndex: isDragging ? 100 : 10,
          }}
        >
          <div
            className={`edge-control-point nodrag nopan${selected ? ' visible' : ''}${isDragging ? ' dragging' : ''}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onLostPointerCapture={onPointerEnd}
            title="Arrastra para curvar la línea"
            role="slider"
            aria-label="Punto de control de curva"
            aria-valuenow={Math.round(Math.hypot(midOffsetX, midOffsetY))}
            tabIndex={selected ? 0 : -1}
          >
            <div
              className="control-point-inner"
              style={{
                borderColor: strokeColor,
                backgroundColor: bwMode ? '#ffffff' : '#0b1120',
              }}
            />
          </div>

          {data?.label && (
            <div
              className={`edge-label-text nodrag${bwMode ? ' edge-label-text--bw' : ''}`}
              style={{
                left: `${labelOffsetX}px`,
                top: `${labelOffsetY}px`,
              }}
            >
              {data.label}
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

export const WorkflowEdge = memo(WorkflowEdgeInner);
