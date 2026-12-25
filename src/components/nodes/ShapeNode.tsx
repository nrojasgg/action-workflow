import { memo } from 'react';
import {
  Handle,
  Position,
  type NodeProps,
  useConnection,
} from '@xyflow/react';
import { useWorkflowStore } from '../../store/workflowStore';
import type { ShapeNode as ShapeNodeType } from '../../types/workflow.types';
import './ShapeNode.css';

const SHAPE_SIZE = 44;
const HALF = SHAPE_SIZE / 2;
const PAD = 4;

function ShapeNodeInner({ id, data, selected }: NodeProps<ShapeNodeType>) {
  const bwMode = useWorkflowStore((s) => s.bwMode);
  const isConnecting = useConnection((c) => c.inProgress);
  const activeNodeId = useConnection((c) => c.fromNode?.id ?? null);
  const activeHandleId = useConnection((c) => c.fromHandle?.id ?? null);
  const isCircle = data.shapeType === 'circle';

  const getSourceStyle = (handleId: string): React.CSSProperties => {
    const isActive =
      isConnecting && activeNodeId === id && activeHandleId === handleId;
    return {
      pointerEvents: isConnecting ? (isActive ? 'auto' : 'none') : 'auto',
    };
  };

  const targetPointerEvents: React.CSSProperties = {
    pointerEvents: isConnecting ? 'auto' : 'none',
  };

  const strokeColor = bwMode ? '#0f172a' : 'rgba(240, 244, 252, 0.92)';
  const fillColor = bwMode ? '#ffffff' : 'rgba(108, 142, 191, 0.16)';
  const selectedStroke = bwMode ? '#1e3a8a' : '#9ec0f0';

  const strokeW = selected ? 3.2 : 2;
  const currentStrokeColor = selected ? selectedStroke : strokeColor;

  return (
    <div
      className={`shape-node-container${selected ? ' shape-selected' : ''}${isConnecting ? ' shape-connecting' : ''}`}
    >
      <div
        className="shape-svg-wrapper"
        style={{ width: SHAPE_SIZE, height: SHAPE_SIZE }}
      >
        <svg
          width={SHAPE_SIZE}
          height={SHAPE_SIZE}
          viewBox={`0 0 ${SHAPE_SIZE} ${SHAPE_SIZE}`}
          overflow="visible"
          aria-label={`Figura ${data.code}${data.label ? `: ${data.label}` : ''}`}
        >
          {isCircle ? (
            <>
              <circle
                cx={HALF}
                cy={HALF}
                r={HALF - PAD}
                fill={fillColor}
                stroke={currentStrokeColor}
                strokeWidth={strokeW}
              />
              <path
                d={`M ${HALF - 11} ${HALF} L ${HALF + 11} ${HALF} M ${HALF} ${HALF - 11} L ${HALF} ${HALF + 11}`}
                stroke={currentStrokeColor}
                strokeWidth={strokeW}
                strokeLinecap="round"
              />
            </>
          ) : (
            <polygon
              points={`${HALF},${PAD} ${SHAPE_SIZE - PAD},${HALF} ${HALF},${SHAPE_SIZE - PAD} ${PAD},${HALF}`}
              fill={fillColor}
              stroke={currentStrokeColor}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
          )}

          {data.code && (
            <text
              x="-2"
              y="0"
              textAnchor="start"
              dominantBaseline="central"
              fontSize="8.5"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="700"
              fill={bwMode ? '#0f172a' : '#dbe7fa'}
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              {data.code}
            </text>
          )}
        </svg>

        {/* 4 handles cardinales centrados en los vértices exactos de la figura */}
        <Handle
          type="source"
          id="top-source"
          position={Position.Top}
          style={{ left: HALF, top: PAD, ...getSourceStyle('top-source') }}
        />
        <Handle
          type="target"
          id="top-target"
          position={Position.Top}
          style={{ left: HALF, top: PAD, ...targetPointerEvents }}
        />

        <Handle
          type="source"
          id="right-source"
          position={Position.Right}
          style={{
            left: SHAPE_SIZE - PAD,
            top: HALF,
            ...getSourceStyle('right-source'),
          }}
        />
        <Handle
          type="target"
          id="right-target"
          position={Position.Right}
          style={{
            left: SHAPE_SIZE - PAD,
            top: HALF,
            ...targetPointerEvents,
          }}
        />

        <Handle
          type="source"
          id="bottom-source"
          position={Position.Bottom}
          style={{
            left: HALF,
            top: SHAPE_SIZE - PAD,
            ...getSourceStyle('bottom-source'),
          }}
        />
        <Handle
          type="target"
          id="bottom-target"
          position={Position.Bottom}
          style={{
            left: HALF,
            top: SHAPE_SIZE - PAD,
            ...targetPointerEvents,
          }}
        />

        <Handle
          type="source"
          id="left-source"
          position={Position.Left}
          style={{ left: PAD, top: HALF, ...getSourceStyle('left-source') }}
        />
        <Handle
          type="target"
          id="left-target"
          position={Position.Left}
          style={{ left: PAD, top: HALF, ...targetPointerEvents }}
        />
      </div>

      {data.label && (
        <div
          className="shape-node-label"
          style={{ color: bwMode ? '#0f172a' : '#f0f4fc' }}
        >
          {data.label}
        </div>
      )}
    </div>
  );
}

export const ShapeNode = memo(ShapeNodeInner);
