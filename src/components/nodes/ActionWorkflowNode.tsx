/**
 * ActionWorkflowNode.tsx — Custom Node para React Flow
 *
 * Representa un ciclo de compromiso Action Workflow con 4 fases direccionales
 * (Preparación, Negociación, Ejecución, Aceptación), código de ciclo,
 * etiquetas de Cliente / Realizador y 40 handles perimetrales.
 */
import { memo, useMemo, useEffect } from 'react';
import {
  Handle,
  Position,
  type NodeProps,
  useConnection,
  useNodeConnections,
  useUpdateNodeInternals,
} from '@xyflow/react';
import type { WorkflowNode } from '../../types/workflow.types';
import { PHASES } from '../../types/workflow.types';
import { useWorkflowStore } from '../../store/workflowStore';
import './ActionWorkflowNode.css';

// ─── Constantes geométricas ───────────────────────────────────────────────────

const SVG_W = 220;
const SVG_H = 160;
const CX = SVG_W / 2;
const CY = SVG_H / 2;
const RX = 95;
const RY = 60;

const PHASE_GAP = 5;
const ARROW_SPACE = 7;
const LABEL_R = 0.6;
const ACTOR_W = 112;
const ACTOR_OFFSET = 10;

export const NODE_W = SVG_W;
export const NODE_H = SVG_H;

// ─── Helpers geométricos ──────────────────────────────────────────────────────

const toRad = (deg: number) => (deg * Math.PI) / 180;

const ept = (deg: number) => ({
  x: CX + RX * Math.cos(toRad(deg)),
  y: CY + RY * Math.sin(toRad(deg)),
});

function buildArcPath(startDeg: number, endDeg: number): string {
  const s = ept(startDeg + PHASE_GAP / 2);
  const e = ept(endDeg - PHASE_GAP / 2 - ARROW_SPACE);
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${RX} ${RY} 0 0 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

function getArrowTransform(endDeg: number): {
  tx: number;
  ty: number;
  rot: number;
} {
  const tipDeg = endDeg - PHASE_GAP / 2;
  const tip = ept(tipDeg);
  const tanX = -RX * Math.sin(toRad(tipDeg));
  const tanY = RY * Math.cos(toRad(tipDeg));
  const rot = Math.atan2(tanY, tanX) * (180 / Math.PI);
  return { tx: tip.x, ty: tip.y, rot };
}

function phaseLabelPos(startDeg: number, endDeg: number) {
  const mid = (startDeg + endDeg) / 2;
  return {
    x: CX + RX * LABEL_R * Math.cos(toRad(mid)),
    y: CY + RY * LABEL_R * Math.sin(toRad(mid)),
  };
}

function rfPositionFor(deg: number): Position {
  const n = ((deg % 360) + 360) % 360;
  if (n >= 315 || n < 45) return Position.Right;
  if (n >= 45 && n < 135) return Position.Bottom;
  if (n >= 135 && n < 225) return Position.Left;
  return Position.Top;
}

// Precomputar geometría estática de arcos, flechas, divisores y etiquetas
const PHASE_GEOMETRY = PHASES.map((phase) => ({
  phase,
  arcPath: buildArcPath(phase.startDeg, phase.endDeg),
  arrow: getArrowTransform(phase.endDeg),
  labelPos: phaseLabelPos(phase.startDeg, phase.endDeg),
}));

const CARDINAL_POINTS = ([0, 90, 180, 270] as const).map((deg) => ({
  deg,
  ...ept(deg),
}));

// 40 handles perimetrales distribuidos sobre los 4 arcos
const BASE_HANDLE_DEGREES: number[] = [];
PHASES.forEach((phase) => {
  const start = phase.startDeg + PHASE_GAP / 2;
  const end = phase.endDeg - PHASE_GAP / 2 - ARROW_SPACE;
  const step = (end - start) / 9;
  for (let i = 0; i < 10; i++) {
    const rawDeg = start + i * step;
    const deg = Number((((rawDeg % 360) + 360) % 360).toFixed(2));
    BASE_HANDLE_DEGREES.push(deg);
  }
});

// ─── Componente ───────────────────────────────────────────────────────────────

function ActionWorkflowNodeInner({ id, data, selected }: NodeProps<WorkflowNode>) {
  const showPhaseLabels = useWorkflowStore((s) => s.showPhaseLabels);
  const bwMode = useWorkflowStore((s) => s.bwMode);
  const isConnecting = useConnection((c) => c.inProgress);
  const connections = useNodeConnections({ id });
  const updateNodeInternals = useUpdateNodeInternals();

  const extraDegreesKey = useMemo(() => {
    const extra: number[] = [];
    const baseSet = new Set(BASE_HANDLE_DEGREES);
    connections.forEach((conn) => {
      const handleId =
        conn.source === id
          ? conn.sourceHandle
          : conn.target === id
            ? conn.targetHandle
            : null;
      if (!handleId) return;
      const match = handleId.match(/^[st]-(.+)$/);
      if (match) {
        const deg = parseFloat(match[1]);
        if (!Number.isNaN(deg) && !baseSet.has(deg)) {
          baseSet.add(deg);
          extra.push(deg);
        }
      }
    });
    return extra.sort((a, b) => a - b).join(',');
  }, [connections, id]);

  useEffect(() => {
    updateNodeInternals(id);
  }, [id, extraDegreesKey, updateNodeInternals]);

  const perimeterHandles = useMemo(() => {
    const extras = extraDegreesKey
      ? extraDegreesKey.split(',').map((v) => parseFloat(v))
      : [];
    const degrees = [...BASE_HANDLE_DEGREES, ...extras];
    return degrees.map((deg) => {
      const p = ept(deg);
      const rfPos = rfPositionFor(deg);
      return {
        deg,
        handleLeft: rfPos === Position.Right ? p.x - 8 : p.x,
        handleTop: rfPos === Position.Bottom ? p.y - 8 : p.y,
        rfPos,
      };
    });
  }, [extraDegreesKey]);

  const labelFontSize =
    data.label.length > 90
      ? '8.5px'
      : data.label.length > 60
        ? '9.5px'
        : data.label.length > 35
          ? '10.5px'
          : '12px';

  return (
    <div
      className={`awn-container${selected ? ' awn-selected' : ''}${isConnecting ? ' awn-connecting' : ''}`}
      style={{ width: NODE_W, height: NODE_H }}
    >
      {/* ══ Actor: Cliente (izquierda) ══ */}
      <div
        className="awn-actor awn-actor--client nodrag"
        style={{
          left: -(ACTOR_W + ACTOR_OFFSET),
          width: ACTOR_W,
        }}
      >
        {showPhaseLabels && <span className="awn-actor-role">Cliente</span>}
        <span className="awn-actor-name" title={data.client}>
          {data.client}
        </span>
      </div>

      {/* ══ Centro: SVG + Etiqueta central ══ */}
      <div className="awn-center" style={{ width: SVG_W, height: SVG_H }}>
        <svg
          className="awn-svg"
          width={SVG_W}
          height={SVG_H}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          aria-label={`Ciclo ${data.code}: ${data.label}`}
          overflow="visible"
        >
          {/* Hitbox interior */}
          <ellipse
            cx={CX}
            cy={CY}
            rx={RX}
            ry={RY}
            fill={bwMode ? 'rgba(255, 255, 255, 0.78)' : 'rgba(11, 17, 32, 0.62)'}
            stroke="transparent"
          />

          {/* Líneas divisoras cardinales */}
          {showPhaseLabels &&
            CARDINAL_POINTS.map((p) => (
              <line
                key={p.deg}
                x1={CX}
                y1={CY}
                x2={p.x}
                y2={p.y}
                stroke={bwMode ? '#94a3b8' : 'rgba(216, 228, 250, 0.11)'}
                strokeWidth={0.9}
                strokeDasharray="3 4"
              />
            ))}

          {/* 4 Arcos direccionales */}
          {PHASE_GEOMETRY.map(({ phase, arcPath }) => (
            <path
              key={`arc-${phase.id}`}
              d={arcPath}
              fill="none"
              stroke={bwMode ? '#0f172a' : phase.color}
              strokeWidth={bwMode ? 4 : 5.5}
              strokeLinecap="butt"
            />
          ))}

          {/* Flechas explícitas orientadas por tangente */}
          {PHASE_GEOMETRY.map(({ phase, arrow }) => (
            <g
              key={`arrow-${phase.id}`}
              transform={`translate(${arrow.tx.toFixed(2)},${arrow.ty.toFixed(2)}) rotate(${arrow.rot.toFixed(2)})`}
            >
              <polygon
                points="-10,-4.5 0,0 -10,4.5"
                fill={bwMode ? '#0f172a' : phase.color}
              />
            </g>
          ))}

          {/* Etiquetas de fase */}
          {showPhaseLabels &&
            PHASE_GEOMETRY.map(({ phase, labelPos }) => (
              <text
                key={`lbl-${phase.id}`}
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="8"
                fontFamily="IBM Plex Sans, system-ui, sans-serif"
                fontWeight="600"
                letterSpacing="0.015em"
                fill={bwMode ? '#334155' : phase.textColor}
                opacity={0.92}
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {phase.label}
              </text>
            ))}

          {/* Código del ciclo */}
          {data.code && (
            <text
              x="16"
              y="22"
              textAnchor="start"
              dominantBaseline="central"
              fontSize="10"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="700"
              letterSpacing="-0.02em"
              fill={bwMode ? '#0f172a' : '#dbe7fa'}
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              {data.code}
            </text>
          )}
        </svg>

        {/* Etiqueta central fuera del SVG para exportación PNG confiable */}
        <div
          className="awn-center-label"
          style={{
            left: CX - 64,
            top: CY - 34,
            width: 128,
            height: 68,
            fontSize: labelFontSize,
            color: bwMode ? '#0f172a' : '#f0f4fc',
          }}
        >
          {data.label}
        </div>
      </div>

      {/* ══ Actor: Realizador (derecha) ══ */}
      <div
        className="awn-actor awn-actor--performer nodrag"
        style={{
          left: SVG_W + ACTOR_OFFSET,
          width: ACTOR_W,
        }}
      >
        {showPhaseLabels && <span className="awn-actor-role">Realizador</span>}
        <span className="awn-actor-name" title={data.performer}>
          {data.performer}
        </span>
      </div>

      {/* ══ Handles perimetrales ══ */}
      {perimeterHandles.map(({ deg, handleLeft, handleTop, rfPos }) => [
        <Handle
          key={`s-${deg}`}
          id={`s-${deg}`}
          type="source"
          position={rfPos}
          style={{ left: handleLeft, top: handleTop }}
        />,
        <Handle
          key={`t-${deg}`}
          id={`t-${deg}`}
          type="target"
          position={rfPos}
          style={{ left: handleLeft, top: handleTop }}
        />,
      ])}
    </div>
  );
}

export const ActionWorkflowNode = memo(ActionWorkflowNodeInner);
