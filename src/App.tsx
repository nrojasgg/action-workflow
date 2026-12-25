/**
 * App.tsx — Lienzo interactivo de Action Workflow (ddd.nrojasgg.cl)
 */
import { useCallback, useMemo, useEffect, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  ReactFlowProvider,
  BackgroundVariant,
  useReactFlow,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { toPng } from 'html-to-image';
import { useShallow } from 'zustand/react/shallow';

import { useWorkflowStore } from './store/workflowStore';
import { useToastStore } from './store/toastStore';
import { useBreakpoint } from './hooks/useBreakpoint';
import type { AppNode, WorkflowEdge as WorkflowEdgeType } from './types/workflow.types';

import { ActionWorkflowNode } from './components/nodes/ActionWorkflowNode';
import { ShapeNode } from './components/nodes/ShapeNode';
import { WorkflowEdge } from './components/edges/WorkflowEdge';
import { ControlPanel } from './components/panels/ControlPanel';
import { TopToolbar } from './components/panels/TopToolbar';
import { PropertiesPanel } from './components/panels/PropertiesPanel';
import { ToastContainer } from './components/ui/ToastContainer';

import './App.css';

const nodeTypes = {
  actionWorkflow: ActionWorkflowNode,
  shapeNode: ShapeNode,
} as const;

const edgeTypes = {
  workflow: WorkflowEdge,
} as const;

const defaultEdgeOptions = {
  type: 'workflow',
  animated: false,
  style: { stroke: '#6C8EBF', strokeWidth: 2 },
};

const connectionLineStyle: React.CSSProperties = {
  stroke: '#6C8EBF',
  strokeWidth: 2,
  strokeDasharray: '6 4',
};

const FIT_VIEW_OPTIONS = {
  padding: 0.32,
  maxZoom: 1.05,
};

const DELETE_KEYS = ['Delete', 'Backspace'];

function WorkflowCanvas() {
  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    pushHistory,
    selectedNodeId,
    setSelectedNodeId,
    selectedEdgeId,
    setSelectedEdgeId,
    addNode,
    addShape,
    duplicateNode,
    bwMode,
    fileName,
    graphVersion,
    undo,
    redo,
    copyNode,
    pasteNode,
    canUndo,
    canRedo,
  } = useWorkflowStore(
    useShallow((s) => ({
      nodes: s.nodes,
      edges: s.edges,
      onNodesChange: s.onNodesChange,
      onEdgesChange: s.onEdgesChange,
      onConnect: s.onConnect,
      pushHistory: s.pushHistory,
      selectedNodeId: s.selectedNodeId,
      setSelectedNodeId: s.setSelectedNodeId,
      selectedEdgeId: s.selectedEdgeId,
      setSelectedEdgeId: s.setSelectedEdgeId,
      addNode: s.addNode,
      addShape: s.addShape,
      duplicateNode: s.duplicateNode,
      bwMode: s.bwMode,
      fileName: s.fileName,
      graphVersion: s.graphVersion,
      undo: s.undo,
      redo: s.redo,
      copyNode: s.copyNode,
      pasteNode: s.pasteNode,
      canUndo: s.undoStack.length > 0,
      canRedo: s.redoStack.length > 0,
    }))
  );

  const showToast = useToastStore((s) => s.showToast);
  const updateToast = useToastStore((s) => s.updateToast);

  const { isMobile, isTablet, isDesktop } = useBreakpoint();
  const [sidebarOpen, setSidebarOpen] = useState(() => isDesktop);

  // Al pasar a móvil/tablet colapsamos automáticamente para no tapar el lienzo
  const prevDesktopRef = useRef(isDesktop);
  useEffect(() => {
    if (prevDesktopRef.current !== isDesktop) {
      prevDesktopRef.current = isDesktop;
      setSidebarOpen(isDesktop);
    }
  }, [isDesktop]);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition, getNodes, getViewport, setViewport, fitView } =
    useReactFlow<AppNode, WorkflowEdgeType>();

  const handleFitView = useCallback(() => {
    fitView({ ...FIT_VIEW_OPTIONS, duration: 240 });
  }, [fitView]);

  const getSpawnPosition = useCallback(() => {
    const leftOffset = isDesktop && sidebarOpen ? 120 : 0;
    const centerX = window.innerWidth / 2 + leftOffset;
    const centerY = window.innerHeight / 2;
    return screenToFlowPosition({
      x: centerX + (Math.random() - 0.5) * 64,
      y: centerY + (Math.random() - 0.5) * 64,
    });
  }, [screenToFlowPosition, isDesktop, sidebarOpen]);

  const handleAddNode = useCallback(() => {
    addNode(getSpawnPosition());
  }, [addNode, getSpawnPosition]);

  const handleAddShape = useCallback(() => {
    addShape(getSpawnPosition());
  }, [addShape, getSpawnPosition]);

  const handleExportPng = useCallback(async () => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const allNodes = getNodes();
    if (allNodes.length === 0) {
      showToast(
        'El lienzo está vacío. Añade un ciclo o figura antes de exportar.',
        'info'
      );
      return;
    }

    const toastId = showToast('Generando imagen PNG…', 'loading');
    const originalViewport = getViewport();
    const originalWidth = wrapper.style.width;
    const originalHeight = wrapper.style.height;
    const originalOverflow = wrapper.style.overflow;

    try {
      const ACTOR_MARGIN = 128;
      const VERT_MARGIN = 36;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const node of allNodes) {
        const w = node.measured?.width ?? node.width ?? 220;
        const h = node.measured?.height ?? node.height ?? 160;
        const horizPad = node.type === 'actionWorkflow' ? ACTOR_MARGIN : 64;
        minX = Math.min(minX, node.position.x - horizPad);
        minY = Math.min(minY, node.position.y - VERT_MARGIN);
        maxX = Math.max(maxX, node.position.x + w + horizPad);
        maxY = Math.max(maxY, node.position.y + h + VERT_MARGIN);
      }

      const boxW = Math.max(maxX - minX, 320);
      const boxH = Math.max(maxY - minY, 240);
      const edgePad = 48;

      const wrapperW = Math.ceil(boxW + edgePad * 2);
      const wrapperH = Math.ceil(boxH + edgePad * 2);

      // Limitar pixelRatio para evitar desbordar el límite de canvas en diagramas grandes/móvil
      const maxDim = Math.max(wrapperW, wrapperH);
      const pixelRatio = Math.min(3, Math.max(1.5, Math.floor(4200 / maxDim) || 1.5));

      wrapper.style.width = `${wrapperW}px`;
      wrapper.style.height = `${wrapperH}px`;
      wrapper.style.overflow = 'visible';

      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve())
      );

      const zoom = Math.min(wrapperW / boxW, wrapperH / boxH) * 0.92;
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;
      const tx = wrapperW / 2 - centerX * zoom;
      const ty = wrapperH / 2 - centerY * zoom;

      setViewport({ x: tx, y: ty, zoom }, { duration: 0 });

      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      wrapper.classList.add('is-exporting');

      const dataUrl = await toPng(wrapper, {
        pixelRatio,
        backgroundColor: bwMode ? '#ffffff' : '#080d1a',
        filter: (el) => {
          if (!(el instanceof HTMLElement)) return true;
          if (el.dataset.exportIgnore === 'true') return false;
          const excluded = [
            'react-flow__controls',
            'react-flow__minimap',
            'react-flow__panel',
            'react-flow__attribution',
            'props-panel',
          ];
          return !excluded.some((cls) => el.classList.contains(cls));
        },
      });

      const baseName =
        fileName || `action-workflow-${new Date().toISOString().slice(0, 10)}`;
      const modeStr = bwMode ? '-bn' : '';
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${baseName}${modeStr}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      updateToast(toastId, `Imagen exportada (${a.download})`, 'success');
    } catch (err) {
      console.error('[ExportPNG]', err);
      updateToast(
        toastId,
        'No se pudo exportar la imagen PNG. Intenta nuevamente.',
        'error',
        5000
      );
    } finally {
      wrapper.classList.remove('is-exporting');
      wrapper.style.width = originalWidth;
      wrapper.style.height = originalHeight;
      wrapper.style.overflow = originalOverflow;
      setViewport(originalViewport, { duration: 0 });
    }
  }, [getNodes, getViewport, setViewport, bwMode, fileName, showToast, updateToast]);

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      setSelectedNodeId(node.id);
    },
    [setSelectedNodeId]
  );

  const handleEdgeClick = useCallback(
    (_: React.MouseEvent, edge: WorkflowEdgeType) => {
      setSelectedEdgeId(edge.id);
    },
    [setSelectedEdgeId]
  );

  const handlePaneClick = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }, [setSelectedNodeId, setSelectedEdgeId]);

  const handleNodesDelete = useCallback(() => {
    setSelectedNodeId(null);
  }, [setSelectedNodeId]);

  const handleEdgesDelete = useCallback(() => {
    setSelectedEdgeId(null);
  }, [setSelectedEdgeId]);

  const handleNodeDragStart = useCallback(() => {
    pushHistory();
  }, [pushHistory]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const selectedEdge = useMemo(
    () => edges.find((e) => e.id === selectedEdgeId) ?? null,
    [edges, selectedEdgeId]
  );

  // Atajos de teclado globales (case-insensitive para soportar Caps Lock y Shift+Z)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (mod && key === 'c' && selectedNodeId) {
        e.preventDefault();
        copyNode(selectedNodeId);
        showToast('Elemento copiado', 'info', 1800);
      } else if (mod && key === 'v') {
        e.preventDefault();
        pasteNode();
      } else if (mod && key === 'd' && selectedNodeId) {
        e.preventDefault();
        duplicateNode(selectedNodeId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, copyNode, pasteNode, duplicateNode, selectedNodeId, showToast]);

  return (
    <main
      ref={wrapperRef}
      className={`canvas-wrapper${bwMode ? ' bw-mode' : ''}`}
    >
      <ReactFlow<AppNode, WorkflowEdgeType>
        key={graphVersion}
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onPaneClick={handlePaneClick}
        onNodesDelete={handleNodesDelete}
        onEdgesDelete={handleEdgesDelete}
        onNodeDragStart={handleNodeDragStart}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        connectionLineStyle={connectionLineStyle}
        deleteKeyCode={DELETE_KEYS}
        multiSelectionKeyCode="Shift"
        fitView
        fitViewOptions={FIT_VIEW_OPTIONS}
        minZoom={0.15}
        maxZoom={3}
        snapToGrid={false}
        attributionPosition="bottom-left"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={22}
          size={1.2}
          color={bwMode ? 'rgba(15, 23, 42, 0.12)' : 'rgba(216, 228, 250, 0.08)'}
        />

        <Controls showInteractive={false} position="bottom-left" />

        {!isMobile && (
          <MiniMap
            nodeColor={() =>
              bwMode ? 'rgba(15, 23, 42, 0.25)' : 'rgba(108, 142, 191, 0.35)'
            }
            nodeStrokeColor={() =>
              bwMode ? '#0f172a' : 'rgba(127, 163, 214, 0.85)'
            }
            nodeStrokeWidth={2}
            maskColor={
              bwMode ? 'rgba(241, 245, 249, 0.72)' : 'rgba(4, 7, 15, 0.68)'
            }
            pannable
            zoomable
            position="bottom-right"
          />
        )}
      </ReactFlow>

      {/* Barra rápida superior (y dock inferior en móvil) */}
      <TopToolbar
        isMobile={isMobile}
        fileName={fileName}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        onAddNode={handleAddNode}
        onAddShape={handleAddShape}
        onFitView={handleFitView}
        onOpenMenu={() => setSidebarOpen(true)}
      />

      {/* Panel izquierdo de herramientas */}
      <ControlPanel
        isOpen={sidebarOpen}
        isMobile={isMobile}
        isTablet={isTablet}
        onToggle={() => setSidebarOpen((prev) => !prev)}
        onClose={() => setSidebarOpen(false)}
        onAddNode={handleAddNode}
        onAddShape={handleAddShape}
        onExportPng={handleExportPng}
      />

      {/* Inspector derecho / bottom sheet móvil */}
      <PropertiesPanel
        node={selectedNode}
        edge={selectedEdge}
        isMobile={isMobile}
        isTablet={isTablet}
      />

      {/* Notificaciones no bloqueantes */}
      <ToastContainer />
    </main>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <WorkflowCanvas />
    </ReactFlowProvider>
  );
}
