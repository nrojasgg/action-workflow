import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  applyNodeChanges,
  applyEdgeChanges,
  addEdge as rfAddEdge,
} from '@xyflow/react';
import type { XYPosition } from '@xyflow/react';
import type {
  WorkflowState,
  WorkflowNode,
  ShapeNode,
  AppNode,
  ShapeNodeData,
  WorkflowEdge,
  ActionWorkflowNodeData,
  WorkflowEdgeData,
  WorkflowExportSchema,
  HistorySnapshot,
  UpdateOptions,
} from '../types/workflow.types';
import { SCHEMA_VERSION } from '../types/workflow.types';

// ─── Nodos y aristas iniciales de ejemplo ────────────────────────────────────

const INITIAL_NODES: WorkflowNode[] = [
  {
    id: 'node-1',
    type: 'actionWorkflow',
    position: { x: 100, y: 180 },
    data: {
      code: 'C-001',
      label: 'Ciclo Inicial',
      client: 'Cliente A',
      performer: 'Realizador A',
    },
  },
  {
    id: 'node-2',
    type: 'actionWorkflow',
    position: { x: 580, y: 180 },
    data: {
      code: 'C-002',
      label: 'Sub-ciclo',
      client: 'Cliente B',
      performer: 'Realizador B',
    },
  },
];

const INITIAL_EDGES: WorkflowEdge[] = [
  {
    id: 'edge-1-2',
    source: 'node-1',
    target: 'node-2',
    sourceHandle: 's-0',
    targetHandle: 't-180',
    type: 'workflow',
    animated: false,
    style: { stroke: '#6C8EBF', strokeWidth: 2 },
    data: {
      arrowDirection: 'forward',
      strokeStyle: 'solid',
    },
  },
];

const INITIAL_NODE_COUNT = 2;
const INITIAL_SHAPE_COUNT = 0;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const generateId = (prefix: 'node' | 'shape' | 'edge'): string => {
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return `${prefix}-${suffix}`;
};

const formatCode = (n: number): string => `C-${String(n).padStart(3, '0')}`;
const formatShapeCode = (n: number): string => `F-${String(n).padStart(3, '0')}`;

/** Normaliza una arista importada o restaurada eliminando markers legacy */
export function sanitizeEdge(edge: WorkflowEdge): WorkflowEdge {
  const record = edge as WorkflowEdge & { markerEnd?: unknown; markerStart?: unknown };
  const clean: WorkflowEdge = {
    ...edge,
    type: 'workflow',
    animated: false,
    sourceHandle: edge.sourceHandle ?? 's-0',
    targetHandle: edge.targetHandle ?? 't-180',
    style: { stroke: '#6C8EBF', strokeWidth: 2, ...edge.style },
    data: {
      arrowDirection: edge.data?.arrowDirection ?? 'none',
      strokeStyle: edge.data?.strokeStyle ?? 'solid',
      midOffsetX: edge.data?.midOffsetX,
      midOffsetY: edge.data?.midOffsetY,
      label: edge.data?.label,
    },
  };
  if ('markerEnd' in record) {
    delete (clean as unknown as Record<string, unknown>).markerEnd;
  }
  if ('markerStart' in record) {
    delete (clean as unknown as Record<string, unknown>).markerStart;
  }
  return clean;
}

function cloneSnapshot(nodes: AppNode[], edges: WorkflowEdge[]): HistorySnapshot {
  return {
    nodes: nodes.map((n) => ({
      ...n,
      position: { ...n.position },
      data: { ...n.data },
    })) as AppNode[],
    edges: edges.map((e) => ({
      ...e,
      data: e.data ? { ...e.data } : undefined,
      style: e.style ? { ...e.style } : undefined,
    })),
  };
}

// ─── Historial con coalescencia para ediciones rápidas de texto ──────────────

const MAX_HISTORY = 50;
const COALESCE_WINDOW_MS = 650;

let lastCoalesceKey: string | null = null;
let lastCoalesceTime = 0;

function recordUndoSnapshot(
  get: () => WorkflowState,
  set: (partial: Partial<WorkflowState>) => void,
  coalesceKey?: string
) {
  const now = Date.now();
  if (
    coalesceKey &&
    coalesceKey === lastCoalesceKey &&
    now - lastCoalesceTime < COALESCE_WINDOW_MS
  ) {
    lastCoalesceTime = now;
    return;
  }

  lastCoalesceKey = coalesceKey ?? null;
  lastCoalesceTime = coalesceKey ? now : 0;

  const { nodes, edges, undoStack } = get();
  const snapshot = cloneSnapshot(nodes, edges);
  set({
    undoStack: [...undoStack, snapshot].slice(-MAX_HISTORY),
    redoStack: [],
  });
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useWorkflowStore = create<WorkflowState>()(
  persist(
    (set, get) => ({
      nodes: INITIAL_NODES,
      edges: INITIAL_EDGES,
      nodeCount: INITIAL_NODE_COUNT,
      shapeCount: INITIAL_SHAPE_COUNT,
      showPhaseLabels: true,
      bwMode: false,
      fileName: '',
      selectedNodeId: null,
      selectedEdgeId: null,
      graphVersion: 0,
      undoStack: [],
      redoStack: [],
      copiedNode: null,

      pushHistory: () => {
        recordUndoSnapshot(get, set);
      },

      // Solo grabamos historial en eliminaciones directas; el drag graba 1 snapshot en onNodeDragStart
      onNodesChange: (changes) => {
        const hasRemoval = changes.some((c) => c.type === 'remove');
        if (hasRemoval) {
          recordUndoSnapshot(get, set);
        }
        const nextNodes = applyNodeChanges(changes, get().nodes);
        const currentSelected = get().selectedNodeId;
        const stillExists =
          currentSelected !== null && nextNodes.some((n) => n.id === currentSelected);

        set({
          nodes: nextNodes,
          selectedNodeId: stillExists ? currentSelected : null,
        });
      },

      onEdgesChange: (changes) => {
        const hasRemoval = changes.some((c) => c.type === 'remove');
        if (hasRemoval) {
          recordUndoSnapshot(get, set);
        }
        const nextEdges = applyEdgeChanges(changes, get().edges);
        const currentSelected = get().selectedEdgeId;
        const stillExists =
          currentSelected !== null && nextEdges.some((e) => e.id === currentSelected);

        set({
          edges: nextEdges,
          selectedEdgeId: stillExists ? currentSelected : null,
        });
      },

      onConnect: (connection) => {
        if (!connection.source || !connection.target) return;
        recordUndoSnapshot(get, set);
        const newEdge: WorkflowEdge = {
          ...connection,
          id: generateId('edge'),
          type: 'workflow',
          animated: false,
          style: { stroke: '#6C8EBF', strokeWidth: 2 },
          data: {
            arrowDirection: 'none',
            strokeStyle: 'solid',
          },
        };
        set({
          edges: rfAddEdge(newEdge, get().edges),
          selectedNodeId: null,
          selectedEdgeId: newEdge.id,
        });
      },

      addNode: (position: XYPosition) => {
        recordUndoSnapshot(get, set);
        const count = (get().nodeCount ?? INITIAL_NODE_COUNT) + 1;
        const newNode: WorkflowNode = {
          id: generateId('node'),
          type: 'actionWorkflow',
          position,
          data: {
            code: formatCode(count),
            label: 'Nuevo Ciclo',
            client: 'Cliente',
            performer: 'Realizador',
          },
        };
        set({
          nodes: [...get().nodes, newNode],
          nodeCount: count,
          selectedNodeId: newNode.id,
          selectedEdgeId: null,
        });
      },

      addShape: (position: XYPosition) => {
        recordUndoSnapshot(get, set);
        const count = (get().shapeCount ?? INITIAL_SHAPE_COUNT) + 1;
        const newShape: ShapeNode = {
          id: generateId('shape'),
          type: 'shapeNode',
          position,
          data: {
            code: formatShapeCode(count),
            shapeType: 'circle',
            label: 'Nueva Figura',
          },
        };
        set({
          nodes: [...get().nodes, newShape],
          shapeCount: count,
          selectedNodeId: newShape.id,
          selectedEdgeId: null,
        });
      },

      updateNodeData: (
        id: string,
        data: Partial<ActionWorkflowNodeData> | Partial<ShapeNodeData>,
        options?: UpdateOptions
      ) => {
        if (options?.recordHistory !== false) {
          recordUndoSnapshot(get, set, options?.coalesceKey);
        }
        set({
          nodes: get().nodes.map((n) =>
            n.id === id ? { ...n, data: { ...n.data, ...data } } : n
          ) as AppNode[],
        });
      },

      deleteNode: (id: string) => {
        recordUndoSnapshot(get, set);
        const removedEdgeIds = new Set(
          get()
            .edges.filter((e) => e.source === id || e.target === id)
            .map((e) => e.id)
        );
        const currentEdge = get().selectedEdgeId;
        set({
          nodes: get().nodes.filter((n) => n.id !== id),
          edges: get().edges.filter((e) => !removedEdgeIds.has(e.id)),
          selectedNodeId: get().selectedNodeId === id ? null : get().selectedNodeId,
          selectedEdgeId:
            currentEdge && removedEdgeIds.has(currentEdge) ? null : currentEdge,
        });
      },

      duplicateNode: (id: string) => {
        const source = get().nodes.find((n) => n.id === id);
        if (!source) return;

        recordUndoSnapshot(get, set);

        const isShape = source.type === 'shapeNode';
        const newId = generateId(isShape ? 'shape' : 'node');
        let newNodeCount = get().nodeCount;
        let newShapeCount = get().shapeCount;
        let newCode: string;

        if (isShape) {
          newShapeCount = (newShapeCount ?? INITIAL_SHAPE_COUNT) + 1;
          newCode = formatShapeCode(newShapeCount);
        } else {
          newNodeCount = (newNodeCount ?? INITIAL_NODE_COUNT) + 1;
          newCode = formatCode(newNodeCount);
        }

        const duplicated: AppNode = {
          ...source,
          id: newId,
          selected: true,
          position: {
            x: source.position.x + 40,
            y: source.position.y + 40,
          },
          data: { ...source.data, code: newCode },
        } as AppNode;

        set({
          nodes: [
            ...get().nodes.map((n) => (n.selected ? { ...n, selected: false } : n)),
            duplicated,
          ] as AppNode[],
          selectedNodeId: newId,
          selectedEdgeId: null,
          nodeCount: newNodeCount,
          shapeCount: newShapeCount,
        });
      },

      setSelectedNodeId: (id: string | null) => {
        set({ selectedNodeId: id, ...(id !== null ? { selectedEdgeId: null } : {}) });
      },

      setSelectedEdgeId: (id: string | null) => {
        set({ selectedEdgeId: id, ...(id !== null ? { selectedNodeId: null } : {}) });
      },

      updateEdgeData: (
        id: string,
        data: Partial<WorkflowEdgeData>,
        options?: UpdateOptions
      ) => {
        if (options?.recordHistory !== false) {
          recordUndoSnapshot(get, set, options?.coalesceKey);
        }
        set({
          edges: get().edges.map((e) =>
            e.id === id
              ? {
                  ...e,
                  data: {
                    arrowDirection: e.data?.arrowDirection ?? 'none',
                    strokeStyle: e.data?.strokeStyle ?? 'solid',
                    ...e.data,
                    ...data,
                  },
                }
              : e
          ),
        });
      },

      deleteEdge: (id: string) => {
        recordUndoSnapshot(get, set);
        set({
          edges: get().edges.filter((e) => e.id !== id),
          selectedEdgeId: get().selectedEdgeId === id ? null : get().selectedEdgeId,
        });
      },

      setShowPhaseLabels: (show: boolean) => {
        set({ showPhaseLabels: show });
      },

      setBwMode: (bw: boolean) => {
        set({ bwMode: bw });
      },

      setFileName: (name: string) => {
        set({ fileName: name });
      },

      undo: () => {
        const { undoStack, nodes, edges, selectedNodeId, selectedEdgeId } = get();
        if (undoStack.length === 0) return;
        lastCoalesceKey = null;
        const prev = undoStack[undoStack.length - 1];
        set({
          undoStack: undoStack.slice(0, -1),
          redoStack: [...get().redoStack, cloneSnapshot(nodes, edges)].slice(-MAX_HISTORY),
          nodes: prev.nodes,
          edges: prev.edges,
          selectedNodeId:
            selectedNodeId && prev.nodes.some((n) => n.id === selectedNodeId)
              ? selectedNodeId
              : null,
          selectedEdgeId:
            selectedEdgeId && prev.edges.some((e) => e.id === selectedEdgeId)
              ? selectedEdgeId
              : null,
        });
      },

      redo: () => {
        const { redoStack, nodes, edges, selectedNodeId, selectedEdgeId } = get();
        if (redoStack.length === 0) return;
        lastCoalesceKey = null;
        const next = redoStack[redoStack.length - 1];
        set({
          redoStack: redoStack.slice(0, -1),
          undoStack: [...get().undoStack, cloneSnapshot(nodes, edges)].slice(-MAX_HISTORY),
          nodes: next.nodes,
          edges: next.edges,
          selectedNodeId:
            selectedNodeId && next.nodes.some((n) => n.id === selectedNodeId)
              ? selectedNodeId
              : null,
          selectedEdgeId:
            selectedEdgeId && next.edges.some((e) => e.id === selectedEdgeId)
              ? selectedEdgeId
              : null,
        });
      },

      copyNode: (id: string) => {
        const node = get().nodes.find((n) => n.id === id);
        if (node) {
          set({
            copiedNode: {
              ...node,
              position: { ...node.position },
              data: { ...node.data },
            } as AppNode,
          });
        }
      },

      pasteNode: () => {
        const { copiedNode, nodes, shapeCount, nodeCount } = get();
        if (!copiedNode) return;

        recordUndoSnapshot(get, set);

        const isShape = copiedNode.type === 'shapeNode';
        const newId = generateId(isShape ? 'shape' : 'node');

        let newCode: string;
        let newNodeCount = nodeCount;
        let newShapeCount = shapeCount;

        if (isShape) {
          newShapeCount = (shapeCount ?? INITIAL_SHAPE_COUNT) + 1;
          newCode = formatShapeCode(newShapeCount);
        } else {
          newNodeCount = (nodeCount ?? INITIAL_NODE_COUNT) + 1;
          newCode = formatCode(newNodeCount);
        }

        const newNode: AppNode = {
          ...copiedNode,
          id: newId,
          selected: true,
          position: {
            x: copiedNode.position.x + 36,
            y: copiedNode.position.y + 36,
          },
          data: { ...copiedNode.data, code: newCode },
        } as AppNode;

        set({
          nodes: [
            ...nodes.map((n) => (n.selected ? { ...n, selected: false } : n)),
            newNode,
          ] as AppNode[],
          copiedNode: newNode,
          selectedNodeId: newId,
          selectedEdgeId: null,
          nodeCount: newNodeCount,
          shapeCount: newShapeCount,
        });
      },

      exportGraph: (): WorkflowExportSchema => ({
        schemaVersion: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        nodes: get().nodes,
        edges: get().edges.map(sanitizeEdge),
      }),

      importGraph: (schema: WorkflowExportSchema) => {
        if (schema.schemaVersion !== SCHEMA_VERSION) {
          console.warn(
            `[WorkflowStore] Versión de esquema desconocida: ${String(schema.schemaVersion)}.`
          );
        }

        recordUndoSnapshot(get, set);

        const maxCode = schema.nodes.reduce((max, n) => {
          if (n.type === 'shapeNode') return max;
          const match = String(n.data?.code ?? '').match(/\d+$/);
          return match ? Math.max(max, parseInt(match[0], 10)) : max;
        }, INITIAL_NODE_COUNT);

        const maxShapeCode = schema.nodes.reduce((max, n) => {
          if (n.type !== 'shapeNode') return max;
          const match = String(n.data?.code ?? '').match(/\d+$/);
          return match ? Math.max(max, parseInt(match[0], 10)) : max;
        }, INITIAL_SHAPE_COUNT);

        set({
          nodes: schema.nodes,
          edges: schema.edges.map(sanitizeEdge),
          selectedNodeId: null,
          selectedEdgeId: null,
          nodeCount: maxCode,
          shapeCount: maxShapeCode,
          graphVersion: get().graphVersion + 1,
        });
      },

      resetGraph: () => {
        recordUndoSnapshot(get, set);
        set({
          nodes: INITIAL_NODES,
          edges: INITIAL_EDGES,
          selectedNodeId: null,
          selectedEdgeId: null,
          nodeCount: INITIAL_NODE_COUNT,
          shapeCount: INITIAL_SHAPE_COUNT,
          showPhaseLabels: true,
          bwMode: false,
          fileName: '',
          graphVersion: get().graphVersion + 1,
        });
      },
    }),
    {
      name: 'action-workflow-v2',
      storage: createJSONStorage(() => ({
        getItem: (name) => {
          try {
            return localStorage.getItem(name);
          } catch {
            return null;
          }
        },
        setItem: (name, value) => {
          try {
            localStorage.setItem(name, value);
          } catch {
            console.warn(
              '[WorkflowStore] No se pudo guardar en localStorage (cuota excedida). Los cambios solo persisten en memoria.'
            );
          }
        },
        removeItem: (name) => {
          try {
            localStorage.removeItem(name);
          } catch {
            // ignore
          }
        },
      })),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<WorkflowState> | undefined;
        if (!persisted) return currentState;
        return {
          ...currentState,
          ...persisted,
          edges: Array.isArray(persisted.edges)
            ? persisted.edges.map(sanitizeEdge)
            : currentState.edges,
        };
      },
      partialize: (state) => ({
        nodes: state.nodes,
        edges: state.edges,
        nodeCount: state.nodeCount,
        shapeCount: state.shapeCount,
        showPhaseLabels: state.showPhaseLabels,
        bwMode: state.bwMode,
        fileName: state.fileName,
        graphVersion: state.graphVersion,
      }),
    }
  )
);
