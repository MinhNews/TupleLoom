import dagre from '@dagrejs/dagre';
import type {
  DiagramDocument,
  DiagramEdgeDef,
  DiagramNodeDef,
  DiagramNodeStyle,
  DiagramPage,
  DiagramShapeKind,
} from '@tupleloom/shared';
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  ConnectionMode,
  EdgeLabelRenderer,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import { toPng, toSvg } from 'html-to-image';
import mermaid from 'mermaid';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { ShortcutsModal } from '@/components/layout/ShortcutsModal';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { AuthModal } from '@/features/auth/AuthModal';
import { CommentsPanel } from '@/features/collaboration/CommentsPanel';
import { MultiplayerCursorsOverlay } from '@/features/collaboration/MultiplayerCursorsOverlay';
import { ShareModal } from '@/features/collaboration/ShareModal';
import { SettingsModal } from '@/features/settings/SettingsModal';
import { VersionsModal } from '@/features/versions/VersionsModal';
import { useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { AiDiagramPanel } from './AiDiagramPanel';
import { CodeDiagramModal } from './CodeDiagramModal';
import { DiagramBottomBar } from './DiagramBottomBar';
import { DiagramFormattingBar, type AlignKind } from './DiagramFormattingBar';
import { DiagramHeader } from './DiagramHeader';
import { DiagramInspector } from './DiagramInspector';
import { DiagramNodeRenderer, type DiagramFlowNodeData } from './DiagramNodeRenderer';
import {
  CONNECTOR_PRESETS,
  createDiagramNodeFromKind,
  type ConnectorPreset,
} from './shapeCatalog';
import { ShapeLibrarySidebar } from './ShapeLibrarySidebar';

const nodeTypes = {
  diagramNode: DiagramNodeRenderer,
};

function SelfLoopEdge({
  id,
  sourceX,
  sourceY,
  style,
  markerEnd,
  label,
}: EdgeProps) {
  const loopW = 54;
  const loopH = 44;
  const edgePath = `M ${sourceX} ${sourceY - 10} C ${sourceX + loopW} ${sourceY - 10}, ${sourceX + loopW} ${sourceY + loopH}, ${sourceX} ${sourceY + loopH}`;
  return (
    <>
      <BaseEdge id={id} path={edgePath} style={style} markerEnd={markerEnd} />
      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${sourceX + loopW + 18}px, ${sourceY + loopH / 2 - 4}px)`,
              pointerEvents: 'all',
            }}
            className="rounded border border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--tl-text)] shadow-sm"
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const edgeTypes = {
  selfLoop: SelfLoopEdge,
};

function getUmlMarkerId(kind: DiagramEdgeDef['endArrow']): string | undefined {
  if (!kind || kind === 'none') return undefined;
  return `tl-marker-${kind}`;
}

function ensureDoc(doc?: DiagramDocument): DiagramDocument {
  if (doc && doc.pages.length > 0) return doc;
  return {
    activePageId: 'page_1',
    pages: [{ id: 'page_1', name: 'Page 1', nodes: [], edges: [] }],
  };
}

function DiagramWorkspaceInner() {
  const schema = useSchemaStore((s) => s.schema);
  const updateDiagram = useSchemaStore((s) => s.updateDiagram);
  const pastStates = useStore(useSchemaStore.temporal, (s) => s.pastStates);
  const futureStates = useStore(useSchemaStore.temporal, (s) => s.futureStates);

  const canvasSettings = useSettingsStore((s) => s.settings.canvas);
  const themeMode = useSettingsStore((s) => s.settings.general.theme);
  const lang = useSettingsStore((s) => s.settings.general.language);
  const activeModal = useUiStore((s) => s.activeModal);
  const openModal = useUiStore((s) => s.openModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const pushToast = useUiStore((s) => s.pushToast);

  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');
  const emitCursor = useCollabStore((s) => s.emitCursor);

  const { screenToFlowPosition, fitView, zoomIn, zoomOut, getViewport } = useReactFlow();

  const [isShapesOpen, setIsShapesOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 768,
  );
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(false);
  const [editingCodeNodeId, setEditingCodeNodeId] = useState<string | null>(null);
  const [activeConnector, setActiveConnector] = useState<ConnectorPreset>(CONNECTOR_PRESETS[0]!);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [copiedStyle, setCopiedStyle] = useState<DiagramNodeStyle | null>(null);
  const [zoomPercent, setZoomPercent] = useState(100);
  const canvasWrapperRef = useRef<HTMLDivElement | null>(null);

  const doc = ensureDoc(schema.diagram);
  const activePage: DiagramPage =
    doc.pages.find((p) => p.id === doc.activePageId) ?? doc.pages[0]!;

  const mutateActivePage = useCallback(
    (updater: (page: DiagramPage) => DiagramPage) => {
      updateDiagram((prev) => ({
        ...prev,
        pages: prev.pages.map((p) => (p.id === activePage.id ? updater(p) : p)),
      }));
    },
    [activePage.id, updateDiagram],
  );

  const handleLabelChange = useCallback(
    (nodeId: string, label: string) => {
      mutateActivePage((page) => ({
        ...page,
        nodes: page.nodes.map((n) => (n.id === nodeId ? { ...n, label } : n)),
      }));
    },
    [mutateActivePage],
  );

  const handleOpenCodeEditor = useCallback(
    (nodeId?: string) => {
      setEditingCodeNodeId(nodeId ?? null);
      openModal('codeDiagram');
    },
    [openModal],
  );

  const editingCodeNode = useMemo(
    () => (editingCodeNodeId ? activePage.nodes.find((n) => n.id === editingCodeNodeId) ?? null : null),
    [activePage.nodes, editingCodeNodeId],
  );

  const handleInsertSvgBlock = useCallback(
    (payload: {
      language: 'mermaid' | 'plantuml';
      code: string;
      svg: string;
      editingNodeId?: string;
    }) => {
      if (payload.editingNodeId) {
        mutateActivePage((page) => ({
          ...page,
          nodes: page.nodes.map((n) =>
            n.id === payload.editingNodeId
              ? {
                  ...n,
                  codeLanguage: payload.language,
                  codeSource: payload.code,
                  renderedSvg: payload.svg,
                }
              : n,
          ),
        }));
        return;
      }

      const newNode: DiagramNodeDef = {
        id: `dn_code_${Date.now().toString(36)}`,
        kind: 'codeBlock',
        label: payload.language.toUpperCase(),
        codeLanguage: payload.language,
        codeSource: payload.code,
        renderedSvg: payload.svg,
        position: { x: 140, y: 100 },
        size: { width: 520, height: 340 },
        zIndex: 0,
        style: {
          fill: '#161b29',
          stroke: payload.language === 'mermaid' ? '#06b6d4' : '#8b5cf6',
          strokeWidth: 2,
          strokeStyle: 'solid',
          opacity: 1,
        },
      };
      mutateActivePage((page) => ({ ...page, nodes: [...page.nodes, newNode] }));
      setSelectedNodeIds([newNode.id]);
      setSelectedEdgeId(null);
      window.setTimeout(() => void fitView({ padding: 0.16, duration: 220 }), 50);
    },
    [fitView, mutateActivePage],
  );

  const handleInsertMermaidFromAi = useCallback(
    async (mermaidCode: string) => {
      mermaid.initialize({
        startOnLoad: false,
        theme: themeMode === 'light' ? 'default' : 'dark',
        securityLevel: 'strict',
      });
      const { svg } = await mermaid.render(`tl_ai_${Date.now().toString(36)}`, mermaidCode);
      handleInsertSvgBlock({ language: 'mermaid', code: mermaidCode, svg });
    },
    [handleInsertSvgBlock, themeMode],
  );

  const flowNodes: Node<DiagramFlowNodeData>[] = useMemo(
    () =>
      activePage.nodes.map((n) => ({
        id: n.id,
        type: 'diagramNode',
        position: n.position,
        width: n.size.width,
        height: n.size.height,
        style: { width: n.size.width, height: n.size.height },
        zIndex: n.zIndex ?? 0,
        draggable: !isReadOnly && !n.locked,
        selected: selectedNodeIds.includes(n.id),
        data: {
          node: n,
          isReadOnly,
          onLabelChange: handleLabelChange,
          onOpenCodeEditor: handleOpenCodeEditor,
        },
      })),
    [activePage.nodes, handleLabelChange, handleOpenCodeEditor, isReadOnly, selectedNodeIds],
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      activePage.edges.map((e) => {
        const stroke = e.stroke ?? '#6366f1';
        const isSelf = e.source === e.target;
        return {
          id: e.id,
          source: e.source,
          sourceHandle: e.sourceHandle,
          target: e.target,
          targetHandle: e.targetHandle,
          type: isSelf ? 'selfLoop' : (e.edgeType ?? canvasSettings.edgeStyle),
          label: e.label,
          animated: Boolean(e.animated),
          selected: e.id === selectedEdgeId,
          markerStart: getUmlMarkerId(e.startArrow),
          markerEnd: getUmlMarkerId(e.endArrow ?? 'arrow'),
          style: {
            stroke,
            strokeWidth: e.strokeWidth ?? 2,
            strokeDasharray:
              e.lineStyle === 'dashed' ? '6 4' : e.lineStyle === 'dotted' ? '2 3' : undefined,
          },
          labelStyle: {
            fill: 'var(--tl-text)',
            fontSize: 11,
            fontWeight: 500,
          },
          labelBgStyle: {
            fill: 'var(--tl-bg-elevated)',
            fillOpacity: 0.92,
          },
          labelBgPadding: [6, 3] as [number, number],
          labelBgBorderRadius: 4,
        };
      }),
    [activePage.edges, canvasSettings.edgeStyle, selectedEdgeId],
  );

  const selectedNodes = useMemo(
    () => activePage.nodes.filter((n) => selectedNodeIds.includes(n.id)),
    [activePage.nodes, selectedNodeIds],
  );

  const selectedSingleNode = selectedNodes.length === 1 ? selectedNodes[0]! : null;
  const selectedEdge = useMemo(
    () => activePage.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [activePage.edges, selectedEdgeId],
  );

  const handleAddShape = useCallback(
    (kind: DiagramShapeKind, pos?: { x: number; y: number }) => {
      if (isReadOnly) return;
      const offset = (activePage.nodes.length % 6) * 28;
      const position = pos ?? { x: 160 + offset, y: 120 + offset };
      const node = createDiagramNodeFromKind(kind, position);
      mutateActivePage((page) => ({ ...page, nodes: [...page.nodes, node] }));
      setSelectedNodeIds([node.id]);
      setSelectedEdgeId(null);
    },
    [activePage.nodes.length, isReadOnly, mutateActivePage],
  );

  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      const posUpdates = new Map<string, { x: number; y: number }>();
      const sizeUpdates = new Map<string, { width: number; height: number }>();
      let selectionChanged = false;
      const nextSelected = new Set(selectedNodeIds);

      for (const ch of changes) {
        if (ch.type === 'position' && ch.position) {
          posUpdates.set(ch.id, ch.position);
        } else if (ch.type === 'dimensions' && ch.dimensions && ch.resizing !== undefined) {
          sizeUpdates.set(ch.id, {
            width: Math.max(20, Math.round(ch.dimensions.width)),
            height: Math.max(12, Math.round(ch.dimensions.height)),
          });
        } else if (ch.type === 'select') {
          selectionChanged = true;
          if (ch.selected) nextSelected.add(ch.id);
          else nextSelected.delete(ch.id);
        }
      }

      if (selectionChanged) {
        const arr = [...nextSelected];
        setSelectedNodeIds(arr);
        if (arr.length > 0) setSelectedEdgeId(null);
      }

      if (posUpdates.size > 0 || sizeUpdates.size > 0) {
        mutateActivePage((page) => ({
          ...page,
          nodes: page.nodes.map((n) => {
            const p = posUpdates.get(n.id);
            const s = sizeUpdates.get(n.id);
            if (!p && !s) return n;
            return {
              ...n,
              position: p ?? n.position,
              size: s ?? n.size,
            };
          }),
        }));
      }
    },
    [mutateActivePage, selectedNodeIds],
  );

  const handleConnect = useCallback(
    (conn: Connection) => {
      if (isReadOnly || !conn.source || !conn.target) return;
      const edge: DiagramEdgeDef = {
        id: `de_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        source: conn.source,
        sourceHandle: conn.sourceHandle ?? undefined,
        target: conn.target,
        targetHandle: conn.targetHandle ?? undefined,
        label: activeConnector.defaultLabel,
        edgeType: activeConnector.edgeType ?? canvasSettings.edgeStyle,
        lineStyle: activeConnector.lineStyle,
        stroke: activeConnector.stroke,
        strokeWidth: 2,
        startArrow: activeConnector.startArrow,
        endArrow: activeConnector.endArrow,
      };
      mutateActivePage((page) => ({ ...page, edges: [...page.edges, edge] }));
      setSelectedEdgeId(edge.id);
      setSelectedNodeIds([]);
    },
    [activeConnector, canvasSettings.edgeStyle, isReadOnly, mutateActivePage],
  );

  const handleAddSelfMessage = useCallback(() => {
    if (isReadOnly || !selectedSingleNode) return;
    const edge: DiagramEdgeDef = {
      id: `de_self_${Date.now().toString(36)}`,
      source: selectedSingleNode.id,
      sourceHandle: 'right',
      target: selectedSingleNode.id,
      targetHandle: 'right',
      label: 'selfCall()',
      edgeType: 'smoothstep',
      lineStyle: 'solid',
      stroke: '#3b82f6',
      strokeWidth: 2,
      startArrow: 'none',
      endArrow: 'arrow',
    };
    mutateActivePage((page) => ({ ...page, edges: [...page.edges, edge] }));
    setSelectedEdgeId(edge.id);
    setSelectedNodeIds([]);
  }, [isReadOnly, mutateActivePage, selectedSingleNode]);

  const handlePatchSelectedStyle = useCallback(
    (patch: Partial<DiagramNodeStyle>) => {
      if (selectedNodeIds.length === 0) return;
      const idSet = new Set(selectedNodeIds);
      mutateActivePage((page) => ({
        ...page,
        nodes: page.nodes.map((n) =>
          idSet.has(n.id) ? { ...n, style: { ...(n.style ?? {}), ...patch } } : n,
        ),
      }));
    },
    [mutateActivePage, selectedNodeIds],
  );

  const handleBringToFront = useCallback(() => {
    const maxZ = activePage.nodes.reduce((m, n) => Math.max(m, n.zIndex ?? 0), 0);
    const idSet = new Set(selectedNodeIds);
    mutateActivePage((page) => ({
      ...page,
      nodes: page.nodes.map((n) => (idSet.has(n.id) ? { ...n, zIndex: maxZ + 1 } : n)),
    }));
  }, [activePage.nodes, mutateActivePage, selectedNodeIds]);

  const handleSendToBack = useCallback(() => {
    const minZ = activePage.nodes.reduce((m, n) => Math.min(m, n.zIndex ?? 0), 0);
    const idSet = new Set(selectedNodeIds);
    mutateActivePage((page) => ({
      ...page,
      nodes: page.nodes.map((n) => (idSet.has(n.id) ? { ...n, zIndex: minZ - 1 } : n)),
    }));
  }, [activePage.nodes, mutateActivePage, selectedNodeIds]);

  const handleAlign = useCallback(
    (kind: AlignKind) => {
      if (selectedNodes.length < 2) return;
      const minX = Math.min(...selectedNodes.map((n) => n.position.x));
      const maxX = Math.max(...selectedNodes.map((n) => n.position.x + n.size.width));
      const midX = (minX + maxX) / 2;
      const minY = Math.min(...selectedNodes.map((n) => n.position.y));
      const maxY = Math.max(...selectedNodes.map((n) => n.position.y + n.size.height));
      const idSet = new Set(selectedNodeIds);

      mutateActivePage((page) => ({
        ...page,
        nodes: page.nodes.map((n) => {
          if (!idSet.has(n.id) || n.locked) return n;
          if (kind === 'left') return { ...n, position: { ...n.position, x: minX } };
          if (kind === 'right')
            return { ...n, position: { ...n.position, x: maxX - n.size.width } };
          if (kind === 'centerX')
            return { ...n, position: { ...n.position, x: Math.round(midX - n.size.width / 2) } };
          if (kind === 'top') return { ...n, position: { ...n.position, y: minY } };
          return { ...n, position: { ...n.position, y: maxY - n.size.height } };
        }),
      }));
    },
    [mutateActivePage, selectedNodeIds, selectedNodes],
  );

  const handleDuplicateSelected = useCallback(() => {
    if (isReadOnly || selectedNodes.length === 0) return;
    const clones: DiagramNodeDef[] = selectedNodes.map((n) => ({
      ...structuredClone(n),
      id: `dn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      position: { x: n.position.x + 28, y: n.position.y + 28 },
      locked: false,
    }));
    mutateActivePage((page) => ({ ...page, nodes: [...page.nodes, ...clones] }));
    setSelectedNodeIds(clones.map((c) => c.id));
  }, [isReadOnly, mutateActivePage, selectedNodes]);

  const handleDeleteSelected = useCallback(() => {
    if (isReadOnly) return;
    if (selectedNodeIds.length > 0) {
      const idSet = new Set(selectedNodeIds);
      mutateActivePage((page) => ({
        ...page,
        nodes: page.nodes.filter((n) => !idSet.has(n.id)),
        edges: page.edges.filter((e) => !idSet.has(e.source) && !idSet.has(e.target)),
      }));
      setSelectedNodeIds([]);
    } else if (selectedEdgeId) {
      mutateActivePage((page) => ({
        ...page,
        edges: page.edges.filter((e) => e.id !== selectedEdgeId),
      }));
      setSelectedEdgeId(null);
    }
  }, [isReadOnly, mutateActivePage, selectedEdgeId, selectedNodeIds]);

  // Keyboard shortcuts for Diagram Canvas (Del / Ctrl+D)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !isReadOnly) {
        if (selectedNodeIds.length > 0 || selectedEdgeId) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedNodeIds.length > 0) {
        e.preventDefault();
        handleDuplicateSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteSelected, handleDuplicateSelected, isReadOnly, selectedEdgeId, selectedNodeIds.length]);

  const handleAutoLayout = useCallback(() => {
    if (activePage.nodes.length === 0) return;
    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({
      rankdir: canvasSettings.autoLayoutDirection,
      nodesep: 56,
      ranksep: 80,
    });
    for (const n of activePage.nodes) {
      if ((n.zIndex ?? 0) < 0) continue; // Keep background frames untouched
      g.setNode(n.id, { width: n.size.width, height: n.size.height });
    }
    for (const e of activePage.edges) {
      if (g.hasNode(e.source) && g.hasNode(e.target)) {
        g.setEdge(e.source, e.target);
      }
    }
    dagre.layout(g);
    mutateActivePage((page) => ({
      ...page,
      nodes: page.nodes.map((n) => {
        const laid = g.node(n.id) as { x: number; y: number } | undefined;
        if (!laid || n.locked) return n;
        return {
          ...n,
          position: {
            x: Math.round(laid.x - n.size.width / 2),
            y: Math.round(laid.y - n.size.height / 2),
          },
        };
      }),
    }));
    window.setTimeout(() => void fitView({ padding: 0.16, duration: 220 }), 30);
    pushToast(lang === 'vi' ? 'Đã tự động dàn trang sơ đồ.' : 'Auto-layout applied.', 'info');
  }, [activePage.edges, activePage.nodes, canvasSettings.autoLayoutDirection, fitView, lang, mutateActivePage, pushToast]);

  const handleExportImage = useCallback(
    async (format: 'png' | 'svg') => {
      const viewportEl = document.querySelector<HTMLElement>('.react-flow__viewport');
      if (!viewportEl || activePage.nodes.length === 0) {
        pushToast(
          lang === 'vi' ? 'Hãy thêm ít nhất 1 khối trước khi xuất ảnh.' : 'Add at least one shape to export.',
          'warning',
        );
        return;
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const n of activePage.nodes) {
        minX = Math.min(minX, n.position.x);
        minY = Math.min(minY, n.position.y);
        maxX = Math.max(maxX, n.position.x + n.size.width);
        maxY = Math.max(maxY, n.position.y + n.size.height);
      }

      const padding = 56;
      const width = Math.max(400, Math.ceil(maxX - minX + padding * 2));
      const height = Math.max(300, Math.ceil(maxY - minY + padding * 2));
      const offsetX = Math.round(-minX + padding);
      const offsetY = Math.round(-minY + padding);

      const bgColor =
        getComputedStyle(document.documentElement).getPropertyValue('--tl-bg').trim() || '#0b0d12';

      try {
        const opts = {
          backgroundColor: bgColor,
          width,
          height,
          pixelRatio: format === 'png' ? 2 : 1,
          style: {
            width: `${width}px`,
            height: `${height}px`,
            transform: `translate(${offsetX}px, ${offsetY}px) scale(1)`,
            transformOrigin: 'top left',
          },
        };
        const dataUrl = format === 'png' ? await toPng(viewportEl, opts) : await toSvg(viewportEl, opts);
        const a = document.createElement('a');
        const safeName = `${schema.name}_${activePage.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '_');
        a.href = dataUrl;
        a.download = `${safeName}.${format}`;
        a.click();
        pushToast(
          lang === 'vi' ? `Đã xuất sơ đồ ${format.toUpperCase()}.` : `Exported ${format.toUpperCase()}.`,
          'success',
        );
      } catch (err: unknown) {
        pushToast(err instanceof Error ? err.message : 'Export failed', 'warning');
      }
    },
    [activePage.name, activePage.nodes, lang, pushToast, schema.name],
  );

  const handleAddPage = useCallback(() => {
    const newId = `page_${Date.now().toString(36)}`;
    updateDiagram((prev) => ({
      activePageId: newId,
      pages: [
        ...prev.pages,
        { id: newId, name: `Page ${prev.pages.length + 1}`, nodes: [], edges: [] },
      ],
    }));
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
  }, [updateDiagram]);

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-[var(--tl-bg)] text-[var(--tl-text)]">
      <DiagramHeader
        isShapesOpen={isShapesOpen}
        onToggleShapes={() => setIsShapesOpen((o) => !o)}
        onOpenCodeModal={() => handleOpenCodeEditor()}
        onToggleAiPanel={() => setIsAiPanelOpen((o) => !o)}
        onAddPage={handleAddPage}
        onAutoLayout={handleAutoLayout}
        onExportImage={(fmt) => void handleExportImage(fmt)}
      />

      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <ShapeLibrarySidebar
          isOpen={isShapesOpen}
          onCloseMobile={() => {
            if (window.innerWidth < 768) setIsShapesOpen(false);
          }}
          onToggleOpen={() => setIsShapesOpen((o) => !o)}
          onAddShape={(kind) => handleAddShape(kind)}
          activeConnectorId={activeConnector.id}
          onSelectConnector={(preset) => {
            setActiveConnector(preset);
            pushToast(
              lang === 'vi'
                ? `Đường nối hiện tại: ${preset.labelVi}`
                : `Active connector: ${preset.labelEn}`,
              'info',
            );
          }}
          canAddSelfMessage={Boolean(selectedSingleNode)}
          onAddSelfMessage={handleAddSelfMessage}
          onOpenCodeModal={() => handleOpenCodeEditor()}
          onToggleAiPanel={() => setIsAiPanelOpen((o) => !o)}
          isAiPanelOpen={isAiPanelOpen}
          isReadOnly={isReadOnly}
        />

        <AiDiagramPanel
          open={isAiPanelOpen}
          onClose={() => setIsAiPanelOpen(false)}
          currentPage={activePage}
          onApplyShapes={(nodes, edges, replace) => {
            mutateActivePage((page) => ({
              ...page,
              nodes: replace ? nodes : [...page.nodes, ...nodes],
              edges: replace ? edges : [...page.edges, ...edges],
            }));
            window.setTimeout(() => void fitView({ padding: 0.16, duration: 220 }), 50);
          }}
          onInsertMermaid={handleInsertMermaidFromAi}
        />

        {/* Interactive Diagram Canvas */}
        <div
          ref={canvasWrapperRef}
          className="relative flex-1 min-w-0 h-full"
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }}
          onDrop={(e) => {
            e.preventDefault();
            const kind = e.dataTransfer.getData('application/tupleloom-shape') as DiagramShapeKind;
            if (!kind) return;
            const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
            handleAddShape(kind, { x: Math.round(pos.x - 75), y: Math.round(pos.y - 34) });
          }}
          onMouseMove={(e) => {
            const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
            emitCursor(flowPos.x, flowPos.y, selectedSingleNode?.id);
          }}
        >
          <DiagramFormattingBar
            selectedNodes={selectedNodes}
            isReadOnly={isReadOnly}
            copiedStyle={copiedStyle}
            onPatchStyle={handlePatchSelectedStyle}
            onCopyStyle={() => {
              if (selectedNodes[0]?.style) {
                setCopiedStyle({ ...selectedNodes[0].style });
                pushToast(lang === 'vi' ? 'Đã sao chép kiểu dáng.' : 'Style copied.', 'info');
              }
            }}
            onApplyCopiedStyle={() => {
              if (copiedStyle) {
                handlePatchSelectedStyle(copiedStyle);
                setCopiedStyle(null);
                pushToast(lang === 'vi' ? 'Đã áp dụng kiểu dáng.' : 'Style applied.', 'success');
              }
            }}
            onBringToFront={handleBringToFront}
            onSendToBack={handleSendToBack}
            onAlign={handleAlign}
            onToggleLock={() => {
              const nextLocked = !selectedNodes.every((n) => n.locked);
              const idSet = new Set(selectedNodeIds);
              mutateActivePage((page) => ({
                ...page,
                nodes: page.nodes.map((n) => (idSet.has(n.id) ? { ...n, locked: nextLocked } : n)),
              }));
            }}
            onDuplicate={handleDuplicateSelected}
            onDelete={handleDeleteSelected}
          />

          {/* True UML SVG Marker Definitions (Hollow Triangle, Filled/Hollow Diamond, Open/Filled Arrow) */}
          <svg style={{ position: 'absolute', width: 0, height: 0 }} aria-hidden="true">
            <defs>
              <marker id="tl-marker-arrow" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse">
                <path d="M 1 1 L 11 6 L 1 11 z" fill="context-stroke" stroke="none" />
              </marker>
              <marker id="tl-marker-openArrow" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
                <path d="M 2 2 L 10 6 L 2 10" fill="none" stroke="context-stroke" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
              <marker id="tl-marker-inheritance" viewBox="0 0 14 14" refX="12" refY="7" markerWidth="12" markerHeight="12" orient="auto-start-reverse">
                <path d="M 1 2 L 12 7 L 1 12 z" fill="var(--tl-bg)" stroke="context-stroke" strokeWidth="1.6" />
              </marker>
              <marker id="tl-marker-diamondFilled" viewBox="0 0 16 12" refX="14" refY="6" markerWidth="13" markerHeight="10" orient="auto-start-reverse">
                <path d="M 1 6 L 8 1 L 15 6 L 8 11 z" fill="context-stroke" stroke="context-stroke" strokeWidth="1.2" />
              </marker>
              <marker id="tl-marker-diamondHollow" viewBox="0 0 16 12" refX="14" refY="6" markerWidth="13" markerHeight="10" orient="auto-start-reverse">
                <path d="M 1 6 L 8 1 L 15 6 L 8 11 z" fill="var(--tl-bg)" stroke="context-stroke" strokeWidth="1.6" />
              </marker>
            </defs>
          </svg>

          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={handleNodesChange}
            onConnect={handleConnect}
            onEdgeClick={(_e, edge) => {
              setSelectedEdgeId(edge.id);
              setSelectedNodeIds([]);
            }}
            onPaneClick={() => {
              setSelectedNodeIds([]);
              setSelectedEdgeId(null);
            }}
            connectionMode={ConnectionMode.Loose}
            snapToGrid={canvasSettings.snapToGrid}
            snapGrid={[canvasSettings.gridSize, canvasSettings.gridSize]}
            panOnScroll={canvasSettings.mouseWheelBehavior === 'pan'}
            zoomOnScroll={canvasSettings.mouseWheelBehavior === 'zoom'}
            selectionOnDrag={!isReadOnly}
            multiSelectionKeyCode="Shift"
            deleteKeyCode={null}
            onMoveEnd={() => setZoomPercent(Math.round(getViewport().zoom * 100))}
            minZoom={0.2}
            maxZoom={2.5}
            proOptions={{ hideAttribution: true }}
          >
            <MultiplayerCursorsOverlay />
            {canvasSettings.gridStyle !== 'none' && (
              <Background
                variant={
                  canvasSettings.gridStyle === 'lines'
                    ? BackgroundVariant.Lines
                    : BackgroundVariant.Dots
                }
                gap={canvasSettings.gridSize}
                size={canvasSettings.gridStyle === 'lines' ? 1 : 1.3}
                color={
                  canvasSettings.gridStyle === 'lines'
                    ? 'var(--tl-canvas-line)'
                    : 'var(--tl-canvas-dot)'
                }
              />
            )}
            {canvasSettings.showMinimap && (
              <MiniMap
                className="hidden sm:block"
                pannable
                zoomable
                style={{ backgroundColor: 'var(--tl-bg-panel)' }}
                nodeColor={(n) => {
                  const dn = (n.data as DiagramFlowNodeData | undefined)?.node;
                  return dn?.style?.stroke ?? '#6366f1';
                }}
                maskColor={
                  themeMode === 'light' ||
                  (themeMode === 'system' &&
                    typeof window !== 'undefined' &&
                    !window.matchMedia('(prefers-color-scheme: dark)').matches)
                    ? 'rgba(226, 232, 240, 0.55)'
                    : 'rgba(11, 13, 18, 0.55)'
                }
              />
            )}
          </ReactFlow>

          {activePage.nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="rounded-2xl border border-dashed border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)]/85 px-6 py-5 text-center backdrop-blur-sm max-w-sm space-y-1.5">
                <p className="text-xs font-semibold text-[var(--tl-text)]">
                  {lang === 'vi'
                    ? 'Kéo khối từ thanh bên trái thả vào đây'
                    : 'Drag shapes from the left library onto the canvas'}
                </p>
                <p className="text-[11px] text-[var(--tl-text-muted)]">
                  {lang === 'vi'
                    ? 'Hỗ trợ Flowchart, Activity, UML Class, Use Case, Sequence & Kiến trúc hệ thống. Bấm đúp vào khối để sửa chữ.'
                    : 'Supports Flowchart, Activity, UML Class, Use Case, Sequence & System Architecture. Double-click any shape to edit text.'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Inspector & Comments */}
        <DiagramInspector
          selectedNode={selectedSingleNode}
          selectedEdge={selectedEdge}
          isReadOnly={isReadOnly}
          onClose={() => {
            setSelectedNodeIds([]);
            setSelectedEdgeId(null);
          }}
          onUpdateNode={(nodeId, patch) =>
            mutateActivePage((page) => ({
              ...page,
              nodes: page.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
            }))
          }
          onUpdateNodeStyle={(nodeId, patch) =>
            mutateActivePage((page) => ({
              ...page,
              nodes: page.nodes.map((n) =>
                n.id === nodeId ? { ...n, style: { ...(n.style ?? {}), ...patch } } : n,
              ),
            }))
          }
          onDeleteNode={(nodeId) => {
            mutateActivePage((page) => ({
              ...page,
              nodes: page.nodes.filter((n) => n.id !== nodeId),
              edges: page.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
            }));
            setSelectedNodeIds([]);
          }}
          onOpenCodeEditor={handleOpenCodeEditor}
          onAddAdjacentLane={(lane) => {
            const lanePalette = [
              { stroke: '#8b5cf6', fill: 'rgba(139, 92, 246, 0.05)' },
              { stroke: '#3b82f6', fill: 'rgba(59, 130, 246, 0.05)' },
              { stroke: '#10b981', fill: 'rgba(16, 185, 129, 0.05)' },
              { stroke: '#f59e0b', fill: 'rgba(245, 158, 11, 0.05)' },
              { stroke: '#ec4899', fill: 'rgba(236, 72, 153, 0.05)' },
            ];
            const existingLanes = activePage.nodes.filter((n) => n.kind === 'swimlane');
            const colorPick = lanePalette[existingLanes.length % lanePalette.length]!;
            const nextLane = createDiagramNodeFromKind('swimlane', {
              x: lane.position.x + lane.size.width,
              y: lane.position.y,
            });
            nextLane.label = lang === 'vi' ? `Vai trò ${existingLanes.length + 1}` : `Role ${existingLanes.length + 1}`;
            nextLane.size = { ...lane.size };
            nextLane.zIndex = lane.zIndex ?? -10;
            nextLane.style = {
              ...(nextLane.style ?? {}),
              stroke: colorPick.stroke,
              fill: colorPick.fill,
            };
            mutateActivePage((page) => ({ ...page, nodes: [...page.nodes, nextLane] }));
            setSelectedNodeIds([nextLane.id]);
            setSelectedEdgeId(null);
          }}
          onUpdateEdge={(edgeId, patch) =>
            mutateActivePage((page) => ({
              ...page,
              edges: page.edges.map((e) => (e.id === edgeId ? { ...e, ...patch } : e)),
            }))
          }
          onReverseEdge={(edgeId) =>
            mutateActivePage((page) => ({
              ...page,
              edges: page.edges.map((e) =>
                e.id === edgeId
                  ? {
                      ...e,
                      source: e.target,
                      target: e.source,
                      sourceHandle: e.targetHandle,
                      targetHandle: e.sourceHandle,
                    }
                  : e,
              ),
            }))
          }
          onDeleteEdge={(edgeId) => {
            mutateActivePage((page) => ({
              ...page,
              edges: page.edges.filter((e) => e.id !== edgeId),
            }));
            setSelectedEdgeId(null);
          }}
        />
        <CommentsPanel />
      </div>

      <DiagramBottomBar
        pages={doc.pages}
        activePageId={activePage.id}
        isReadOnly={isReadOnly}
        zoomPercent={zoomPercent}
        canUndo={pastStates.length > 0}
        canRedo={futureStates.length > 0}
        onSelectPage={(pageId) => {
          updateDiagram((prev) => ({ ...prev, activePageId: pageId }));
          setSelectedNodeIds([]);
          setSelectedEdgeId(null);
        }}
        onAddPage={handleAddPage}
        onRenamePage={(pageId, name) =>
          updateDiagram((prev) => ({
            ...prev,
            pages: prev.pages.map((p) => (p.id === pageId ? { ...p, name } : p)),
          }))
        }
        onDeletePage={(pageId) => {
          updateDiagram((prev) => {
            if (prev.pages.length <= 1) return prev;
            const remaining = prev.pages.filter((p) => p.id !== pageId);
            return {
              activePageId: prev.activePageId === pageId ? remaining[0]!.id : prev.activePageId,
              pages: remaining,
            };
          });
          setSelectedNodeIds([]);
          setSelectedEdgeId(null);
        }}
        onUndo={() => useSchemaStore.temporal.getState().undo()}
        onRedo={() => useSchemaStore.temporal.getState().redo()}
        onZoomIn={() => {
          void zoomIn({ duration: 150 });
          window.setTimeout(() => setZoomPercent(Math.round(getViewport().zoom * 100)), 170);
        }}
        onZoomOut={() => {
          void zoomOut({ duration: 150 });
          window.setTimeout(() => setZoomPercent(Math.round(getViewport().zoom * 100)), 170);
        }}
        onFitView={() => {
          void fitView({ padding: 0.16, duration: 220 });
          window.setTimeout(() => setZoomPercent(Math.round(getViewport().zoom * 100)), 240);
        }}
      />

      {/* Shared Global Overlays */}
      <CodeDiagramModal
        open={activeModal === 'codeDiagram'}
        onClose={() => {
          setEditingCodeNodeId(null);
          closeModal();
        }}
        editingNode={editingCodeNode}
        onInsertSvgBlock={handleInsertSvgBlock}
        onInsertEditableShapes={(nodes, edges) => {
          mutateActivePage((page) => ({
            ...page,
            nodes: [...page.nodes, ...nodes],
            edges: [...page.edges, ...edges],
          }));
          window.setTimeout(() => void fitView({ padding: 0.16, duration: 220 }), 50);
        }}
      />
      <SettingsModal />
      <ShortcutsModal />
      <AuthModal />
      <ShareModal />
      <VersionsModal />
      <ToastContainer />
    </div>
  );
}

export function DiagramLayout() {
  return (
    <ReactFlowProvider>
      <DiagramWorkspaceInner />
    </ReactFlowProvider>
  );
}
