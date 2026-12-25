import type {
  Edge,
  Node,
  OnNodesChange,
  OnEdgesChange,
  OnConnect,
  XYPosition,
} from '@xyflow/react';

// ─── Constantes de Fase ───────────────────────────────────────────────────────

export type PhaseId =
  | 'preparation'
  | 'negotiation'
  | 'execution'
  | 'acceptance';

export interface PhaseDefinition {
  id: PhaseId;
  label: string;
  color: string;
  textColor: string;
  /** Ángulo de inicio del arco en grados (0° = derecha, sentido horario) */
  startDeg: number;
  /** Ángulo de fin del arco en grados */
  endDeg: number;
}

/**
 * Definición canónica de las 4 fases en sentido horario.
 * Arranca en la parte superior (270°) y gira en sentido horario.
 */
export const PHASES: PhaseDefinition[] = [
  {
    id: 'preparation',
    label: 'Preparación',
    color: '#6C8EBF',
    textColor: '#d0e4ff',
    startDeg: 270,
    endDeg: 360,
  },
  {
    id: 'negotiation',
    label: 'Negociación',
    color: '#82B366',
    textColor: '#d4f5c4',
    startDeg: 0,
    endDeg: 90,
  },
  {
    id: 'execution',
    label: 'Ejecución',
    color: '#D6B656',
    textColor: '#fff3c4',
    startDeg: 90,
    endDeg: 180,
  },
  {
    id: 'acceptance',
    label: 'Aceptación',
    color: '#AE4132',
    textColor: '#ffd5cf',
    startDeg: 180,
    endDeg: 270,
  },
];

// ─── Datos de Nodos y Aristas ────────────────────────────────────────────────

export interface ActionWorkflowNodeData extends Record<string, unknown> {
  code: string;
  label: string;
  client: string;
  performer: string;
}

export type WorkflowNode = Node<ActionWorkflowNodeData, 'actionWorkflow'>;

export type ShapeKind = 'circle' | 'rhombus';

export interface ShapeNodeData extends Record<string, unknown> {
  code: string;
  shapeType: ShapeKind;
  label: string;
}

export type ShapeNode = Node<ShapeNodeData, 'shapeNode'>;

export type AppNode = WorkflowNode | ShapeNode;

export function isWorkflowNode(node: AppNode): node is WorkflowNode {
  return node.type === 'actionWorkflow';
}

export function isShapeNode(node: AppNode): node is ShapeNode {
  return node.type === 'shapeNode';
}

export type ArrowDirection = 'forward' | 'backward' | 'both' | 'none';
export type EdgeStrokeStyle = 'solid' | 'dashed';

export interface WorkflowEdgeData extends Record<string, unknown> {
  arrowDirection: ArrowDirection;
  strokeStyle: EdgeStrokeStyle;
  midOffsetX?: number;
  midOffsetY?: number;
  label?: string;
}

export type WorkflowEdge = Edge<WorkflowEdgeData, 'workflow'>;

// ─── Esquema de Exportación / Importación ────────────────────────────────────

export const SCHEMA_VERSION = 1 as const;

export interface WorkflowExportSchema {
  schemaVersion: typeof SCHEMA_VERSION;
  exportedAt: string;
  nodes: AppNode[];
  edges: WorkflowEdge[];
}

export interface HistorySnapshot {
  nodes: AppNode[];
  edges: WorkflowEdge[];
}

export interface UpdateOptions {
  recordHistory?: boolean;
  coalesceKey?: string;
}

// ─── Forma del Store Zustand ──────────────────────────────────────────────────

export interface WorkflowState {
  nodes: AppNode[];
  edges: WorkflowEdge[];
  nodeCount: number;
  shapeCount: number;

  showPhaseLabels: boolean;
  bwMode: boolean;
  fileName: string;

  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  graphVersion: number;

  undoStack: HistorySnapshot[];
  redoStack: HistorySnapshot[];
  copiedNode: AppNode | null;

  onNodesChange: OnNodesChange<AppNode>;
  onEdgesChange: OnEdgesChange<WorkflowEdge>;
  onConnect: OnConnect;

  pushHistory: () => void;

  addNode: (position: XYPosition) => void;
  addShape: (position: XYPosition) => void;
  updateNodeData: (
    id: string,
    data: Partial<ActionWorkflowNodeData> | Partial<ShapeNodeData>,
    options?: UpdateOptions
  ) => void;
  deleteNode: (id: string) => void;
  duplicateNode: (id: string) => void;

  setSelectedNodeId: (id: string | null) => void;
  setSelectedEdgeId: (id: string | null) => void;
  updateEdgeData: (
    id: string,
    data: Partial<WorkflowEdgeData>,
    options?: UpdateOptions
  ) => void;
  deleteEdge: (id: string) => void;

  setShowPhaseLabels: (show: boolean) => void;
  setBwMode: (bw: boolean) => void;
  setFileName: (name: string) => void;

  importGraph: (schema: WorkflowExportSchema) => void;
  exportGraph: () => WorkflowExportSchema;
  resetGraph: () => void;

  undo: () => void;
  redo: () => void;

  copyNode: (id: string) => void;
  pasteNode: () => void;
}
