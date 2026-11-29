import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  applyNodeChanges,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Code2,
  DatabaseZap,
  Eye,
  FolderPlus,
  LayoutGrid,
  MessageSquare,
  Plus,
  RefreshCw,
  StickyNote,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { lintSchema } from '@/core/analyzer/schemaLinter';
import { computeAutoLayout } from '@/core/layout/autoLayout';
import { generateSchemaDdl } from '@/core/sql/ddlGenerator';
import { CommentsPanel } from '@/features/collaboration/CommentsPanel';
import { MultiplayerCursorsOverlay } from '@/features/collaboration/MultiplayerCursorsOverlay';
import { useCollabStore } from '@/stores/useCollabStore';
import { useEngineStore } from '@/stores/useEngineStore';
import { useQueryStore } from '@/stores/useQueryStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { ErdInspector } from './ErdInspector';
import { GroupFrameNode, type ErdGroupNode } from './nodes/GroupFrameNode';
import { StickyNoteNode, type ErdStickyNode } from './nodes/StickyNoteNode';
import { TableNode, type ErdTableNode, type TableNodeData } from './nodes/TableNode';

type AnyErdNode = ErdTableNode | ErdGroupNode | ErdStickyNode;

const nodeTypes: NodeTypes = {
  tableNode: TableNode,
  groupFrame: GroupFrameNode,
  stickyNote: StickyNoteNode,
};

function stripHandleSuffix(handleId: string | null | undefined): string | null {
  if (!handleId) return null;
  return handleId.replace(/:(source|target)$/, '');
}

const VIEWPORT_STORAGE_PREFIX = 'tupleloom-erd-viewport-v1:';

interface SavedViewport {
  x: number;
  y: number;
  zoom: number;
}

function readSavedViewport(projectId: string): SavedViewport | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${VIEWPORT_STORAGE_PREFIX}${projectId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedViewport>;
    if (
      typeof parsed.x === 'number' &&
      typeof parsed.y === 'number' &&
      typeof parsed.zoom === 'number' &&
      Number.isFinite(parsed.x) &&
      Number.isFinite(parsed.y) &&
      Number.isFinite(parsed.zoom) &&
      parsed.zoom >= 0.1 &&
      parsed.zoom <= 4
    ) {
      return { x: parsed.x, y: parsed.y, zoom: parsed.zoom };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeSavedViewport(projectId: string, viewport: SavedViewport): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${VIEWPORT_STORAGE_PREFIX}${projectId}`,
      JSON.stringify({
        x: Math.round(viewport.x * 100) / 100,
        y: Math.round(viewport.y * 100) / 100,
        zoom: Math.round(viewport.zoom * 1000) / 1000,
      }),
    );
  } catch {
    // Ignore storage errors
  }
}

function ErdCanvasInner() {
  const { t } = useTranslation();
  const { fitView, setViewport, screenToFlowPosition } = useReactFlow();

  const myRole = useCollabStore((s) => s.myRole);
  const emitCursor = useCollabStore((s) => s.emitCursor);
  const openCommentsCount = useCollabStore(
    (s) => s.comments.filter((c) => !c.resolved).length,
  );
  const isCommentsOpen = useCollabStore((s) => s.isCommentsOpen);
  const toggleCommentsOpen = useCollabStore((s) => s.toggleCommentsOpen);
  const isReadOnly = myRole === 'viewer';

  const schema = useSchemaStore((s) => s.schema);
  const selectedTableId = useSchemaStore((s) => s.selectedTableId);
  const selectedRelationId = useSchemaStore((s) => s.selectedRelationId);
  const selectedGroupId = useSchemaStore((s) => s.selectedGroupId);
  const selectedNoteId = useSchemaStore((s) => s.selectedNoteId);

  const selectTable = useSchemaStore((s) => s.selectTable);
  const selectRelation = useSchemaStore((s) => s.selectRelation);
  const selectGroup = useSchemaStore((s) => s.selectGroup);
  const selectNote = useSchemaStore((s) => s.selectNote);
  const clearSelection = useSchemaStore((s) => s.clearSelection);

  const addTable = useSchemaStore((s) => s.addTable);
  const updateTablePosition = useSchemaStore((s) => s.updateTablePosition);
  const applyLayoutPositions = useSchemaStore((s) => s.applyLayoutPositions);
  const addRelation = useSchemaStore((s) => s.addRelation);
  const addGroup = useSchemaStore((s) => s.addGroup);
  const updateGroup = useSchemaStore((s) => s.updateGroup);
  const addNote = useSchemaStore((s) => s.addNote);
  const updateNote = useSchemaStore((s) => s.updateNote);

  const canvasSettings = useSettingsStore((s) => s.settings.canvas);
  const syncSchema = useEngineStore((s) => s.syncSchema);
  const setSql = useQueryStore((s) => s.setSql);
  const setMainTab = useUiStore((s) => s.setMainTab);
  const openModal = useUiStore((s) => s.openModal);
  const pushToast = useUiStore((s) => s.pushToast);

  const initialViewport = useMemo(() => readSavedViewport(schema.id), [schema.id]);
  const lastAppliedProjectIdRef = useRef<string>(schema.id);

  // Restore saved zoom/pan when switching between projects while canvas stays mounted
  useEffect(() => {
    if (lastAppliedProjectIdRef.current === schema.id) return;
    lastAppliedProjectIdRef.current = schema.id;
    const saved = readSavedViewport(schema.id);
    if (saved) {
      void setViewport(saved, { duration: 0 });
    } else {
      window.setTimeout(() => void fitView({ padding: 0.16, duration: 180 }), 30);
    }
  }, [fitView, schema.id, setViewport]);

  // Build React Flow nodes cleanly from SchemaModel (including Tier 2 real-time lint counts!)
  const derivedNodes = useMemo<AnyErdNode[]>(() => {
    const tableNameById = new Map(schema.tables.map((tb) => [tb.id, tb.name]));
    const lintIssues = lintSchema(schema);

    const groupNodes: ErdGroupNode[] = schema.groups.map((group) => ({
      id: `grp::${group.id}`,
      type: 'groupFrame',
      position: group.position,
      selected: selectedGroupId === group.id,
      zIndex: -1,
      style: { width: group.size.width, height: group.size.height },
      data: { group },
    }));

    const tableNodes: ErdTableNode[] = schema.tables.map((table) => {
      const fkColumnIds = schema.relations
        .filter((r) => r.sourceTableId === table.id)
        .map((r) => r.sourceColumnId);

      const outgoingTargets = schema.relations
        .filter((r) => r.sourceTableId === table.id)
        .map((r) => tableNameById.get(r.targetTableId))
        .filter((n): n is string => Boolean(n));

      const tableIssues = lintIssues.filter((i) => i.tableId === table.id);
      const errorCount = tableIssues.filter((i) => i.severity === 'error').length;
      const warningCount = tableIssues.filter((i) => i.severity === 'warning').length;

      return {
        id: table.id,
        type: 'tableNode',
        position: table.position,
        selected: selectedTableId === table.id,
        zIndex: 1,
        data: { table, fkColumnIds, outgoingTargets, errorCount, warningCount },
      };
    });

    const noteNodes: ErdStickyNode[] = schema.notes.map((note) => ({
      id: `note::${note.id}`,
      type: 'stickyNote',
      position: note.position,
      selected: selectedNoteId === note.id,
      zIndex: 2,
      data: { note },
    }));

    return [...groupNodes, ...tableNodes, ...noteNodes];
  }, [schema, selectedGroupId, selectedNoteId, selectedTableId]);

  const [nodes, setNodes] = useState<AnyErdNode[]>(derivedNodes);

  useEffect(() => {
    setNodes(derivedNodes);
  }, [derivedNodes]);

  const edges = useMemo<Edge[]>(() => {
    const edgeType =
      canvasSettings.edgeStyle === 'bezier'
        ? 'default'
        : canvasSettings.edgeStyle === 'straight'
          ? 'straight'
          : 'smoothstep';

    return schema.relations.map((rel) => {
      const isSelected = selectedRelationId === rel.id;
      return {
        id: rel.id,
        source: rel.sourceTableId,
        target: rel.targetTableId,
        sourceHandle: `${rel.sourceColumnId}:source`,
        targetHandle: `${rel.targetColumnId}:target`,
        type: edgeType,
        animated: isSelected,
        selected: isSelected,
        label: rel.cardinality,
        labelStyle: {
          fontSize: 10,
          fontFamily: 'JetBrains Mono, monospace',
          fontWeight: 600,
          fill: isSelected ? '#ffffff' : 'var(--tl-text)',
        },
        labelBgStyle: {
          fill: isSelected ? 'var(--tl-accent)' : 'var(--tl-bg-elevated)',
          stroke: isSelected ? 'var(--tl-accent)' : 'var(--tl-border-strong)',
          strokeWidth: 1,
        },
        labelBgPadding: [6, 3] as [number, number],
        labelBgBorderRadius: 6,
        style: {
          stroke: isSelected ? 'var(--tl-accent)' : 'var(--tl-text-subtle)',
          strokeWidth: isSelected ? 2.2 : 1.5,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 16,
          height: 16,
          color: isSelected ? 'var(--tl-accent)' : 'var(--tl-text-subtle)',
        },
      };
    });
  }, [canvasSettings.edgeStyle, schema.relations, selectedRelationId]);

  const onNodesChange = useCallback((changes: NodeChange<AnyErdNode>[]) => {
    setNodes((nds) => applyNodeChanges(changes, nds));
  }, []);

  const onNodeDragStop = useCallback(
    (_event: React.MouseEvent | MouseEvent | TouchEvent, node: AnyErdNode, nodesArg?: AnyErdNode[]) => {
      const movedNodes = nodesArg && nodesArg.length > 0 ? nodesArg : [node];
      for (const moved of movedNodes) {
        const pos = { x: Math.round(moved.position.x), y: Math.round(moved.position.y) };
        if (moved.id.startsWith('grp::')) {
          updateGroup(moved.id.replace('grp::', ''), { position: pos });
        } else if (moved.id.startsWith('note::')) {
          updateNote(moved.id.replace('note::', ''), { position: pos });
        } else {
          updateTablePosition(moved.id, pos);
        }
      }
    },
    [updateGroup, updateNote, updateTablePosition],
  );

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      if (node.id.startsWith('grp::')) {
        selectGroup(node.id.replace('grp::', ''));
      } else if (node.id.startsWith('note::')) {
        selectNote(node.id.replace('note::', ''));
      } else {
        selectTable(node.id);
      }
    },
    [selectGroup, selectNote, selectTable],
  );

  const onEdgeClick = useCallback(
    (_event: React.MouseEvent, edge: Edge) => {
      selectRelation(edge.id);
    },
    [selectRelation],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const srcColId = stripHandleSuffix(connection.sourceHandle);
      const tgtColId = stripHandleSuffix(connection.targetHandle);
      if (!srcColId || !tgtColId) return;

      const srcTable = schema.tables.find((tb) => tb.id === connection.source);
      const tgtTable = schema.tables.find((tb) => tb.id === connection.target);
      if (!srcTable || !tgtTable) return;
      if (srcTable.id === tgtTable.id && srcColId === tgtColId) return;

      const alreadyExists = schema.relations.some(
        (r) =>
          r.sourceTableId === srcTable.id &&
          r.sourceColumnId === srcColId &&
          r.targetTableId === tgtTable.id &&
          r.targetColumnId === tgtColId,
      );
      if (alreadyExists) return;

      const srcCol = srcTable.columns.find((c) => c.id === srcColId);
      addRelation({
        id: `rel_${Date.now().toString(36)}`,
        name: `fk_${srcTable.name}_${srcCol?.name ?? 'ref'}`,
        sourceTableId: srcTable.id,
        sourceColumnId: srcColId,
        targetTableId: tgtTable.id,
        targetColumnId: tgtColId,
        cardinality: 'N-1',
        onDelete: 'NO ACTION',
        onUpdate: 'NO ACTION',
      });
      pushToast(
        t('erd.toast.relationCreated', { src: srcTable.name, tgt: tgtTable.name }),
        'success',
      );
    },
    [addRelation, pushToast, schema.relations, schema.tables, t],
  );

  const handleAddTable = () => {
    const existingNames = new Set(schema.tables.map((tb) => tb.name.toLowerCase()));
    let idx = schema.tables.length + 1;
    while (existingNames.has(`table_${idx}`)) idx++;
    const id = `tbl_${Date.now().toString(36)}`;
    const name = `table_${idx}`;
    addTable({
      id,
      name,
      color: '#6366f1',
      position: { x: 120 + (idx % 4) * 60, y: 120 + (idx % 3) * 60 },
      columns: [
        {
          id: `${id}_id`,
          name: 'id',
          type: 'UUID',
          isPrimaryKey: true,
          isNullable: false,
          isUnique: true,
          isAutoIncrement: false,
        },
        {
          id: `${id}_created`,
          name: 'created_at',
          type: 'TIMESTAMP',
          isPrimaryKey: false,
          isNullable: false,
          isUnique: false,
          isAutoIncrement: false,
          defaultValue: 'CURRENT_TIMESTAMP',
        },
      ],
      indexes: [],
    });
    pushToast(t('erd.toast.tableAdded', { name }), 'success');
  };

  const handleAddGroup = () => {
    addGroup({
      id: `grp_${Date.now().toString(36)}`,
      name: `Domain ${schema.groups.length + 1}`,
      color: '#06b6d4',
      position: { x: 60 + schema.groups.length * 40, y: 60 + schema.groups.length * 40 },
      size: { width: 380, height: 280 },
    });
  };

  const handleAddNote = () => {
    addNote({
      id: `note_${Date.now().toString(36)}`,
      content: '',
      color: '#f59e0b',
      position: { x: 240 + schema.notes.length * 30, y: 120 + schema.notes.length * 30 },
      authorName: 'You',
      createdAt: new Date().toISOString(),
    });
  };

  const handleAutoLayout = () => {
    const positions = computeAutoLayout(
      schema.tables,
      schema.relations,
      canvasSettings.autoLayoutDirection,
    );
    applyLayoutPositions(positions);
    window.setTimeout(() => void fitView({ padding: 0.16, duration: 220 }), 30);
    pushToast(t('erd.toast.autoLayoutDone'), 'info');
  };

  const handleSyncToEngine = async () => {
    const res = await syncSchema(schema, { dropExisting: true, seedDemo: false });
    if (res.ok) {
      pushToast(t('sqlPlayground.schemaSynced', { engine: schema.engine.toUpperCase() }), 'success');
    } else {
      pushToast(res.error ?? 'Schema sync failed', 'warning');
    }
  };

  const handleOpenDdlInSql = () => {
    const ddl = generateSchemaDdl(schema, schema.engine);
    setSql(ddl);
    setMainTab('sql');
    pushToast(t('erd.toast.ddlGenerated'), 'info');
  };

  const handleCanvasPointerMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      emitCursor(flowPos.x, flowPos.y, selectedTableId ?? undefined);
    },
    [emitCursor, screenToFlowPosition, selectedTableId],
  );

  return (
    <div className="flex h-full w-full overflow-hidden">
      <div
        className="relative flex-1 min-w-0 h-full"
        onMouseMove={handleCanvasPointerMove}
      >
        {/* Floating Canvas Toolbar (horizontally scrollable single row on mobile) */}
        <div className="absolute left-2.5 sm:left-3 top-2.5 sm:top-3 z-20 flex max-w-[calc(100%-1.25rem)] sm:max-w-[calc(100%-1.5rem)] flex-nowrap sm:flex-wrap items-center gap-1 overflow-x-auto rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)]/95 p-1 shadow-md backdrop-blur-sm select-none">
          {isReadOnly ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-400">
              <Eye className="h-3.5 w-3.5" />
              <span>{t('share.viewerReadOnlyBanner')}</span>
            </span>
          ) : (
            <>
              <Button variant="primary" size="xs" onClick={handleAddTable}>
                <Plus className="h-3.5 w-3.5" />
                <span>{t('erd.toolbar.addTable')}</span>
              </Button>
              <Button variant="ghost" size="xs" onClick={handleAddGroup} title={t('erd.toolbar.addFrame')}>
                <FolderPlus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('erd.toolbar.addFrame')}</span>
              </Button>
              <Button variant="ghost" size="xs" onClick={handleAddNote} title={t('erd.toolbar.addNote')}>
                <StickyNote className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('erd.toolbar.addNote')}</span>
              </Button>

              <div className="h-4 w-px bg-[var(--tl-border)] mx-0.5" />

              <Button variant="ghost" size="xs" onClick={handleAutoLayout} title={t('erd.toolbar.autoLayout')}>
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{t('erd.toolbar.autoLayout')}</span>
              </Button>

              <Button variant="ghost" size="xs" onClick={() => openModal('import')}>
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{t('erd.toolbar.import')}</span>
              </Button>
            </>
          )}

          <div className="h-4 w-px bg-[var(--tl-border)] mx-0.5" />

          <Button variant="secondary" size="xs" onClick={() => openModal('seeder')}>
            <DatabaseZap className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden lg:inline">{t('erd.toolbar.seedData')}</span>
          </Button>

          <Button variant="secondary" size="xs" onClick={() => void handleSyncToEngine()}>
            <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden lg:inline">{t('erd.toolbar.syncDb')}</span>
          </Button>

          <Button variant="ghost" size="xs" onClick={handleOpenDdlInSql} title={t('erd.toolbar.viewDdl')}>
            <Code2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">{t('erd.toolbar.viewDdl')}</span>
          </Button>

          <div className="h-4 w-px bg-[var(--tl-border)] mx-0.5" />

          <Button
            variant={isCommentsOpen ? 'secondary' : 'ghost'}
            size="xs"
            onClick={toggleCommentsOpen}
            title={t('comments.title')}
          >
            <MessageSquare className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />
            <span className="hidden lg:inline">{t('comments.button')}</span>
            {openCommentsCount > 0 && (
              <span className="rounded-full bg-[var(--tl-accent)] px-1.5 py-0.2 text-[9px] font-bold text-white tabular-nums">
                {openCommentsCount}
              </span>
            )}
          </Button>
        </div>

        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onNodeDragStop={onNodeDragStop}
          onNodeClick={onNodeClick}
          onEdgeClick={onEdgeClick}
          onPaneClick={clearSelection}
          onConnect={isReadOnly ? undefined : onConnect}
          nodesDraggable={!isReadOnly}
          nodesConnectable={!isReadOnly}
          deleteKeyCode={null}
          connectionMode={ConnectionMode.Loose}
          snapToGrid={canvasSettings.snapToGrid}
          snapGrid={[canvasSettings.gridSize, canvasSettings.gridSize]}
          panOnScroll={canvasSettings.mouseWheelBehavior === 'pan'}
          zoomOnScroll={canvasSettings.mouseWheelBehavior === 'zoom'}
          defaultViewport={initialViewport ?? undefined}
          fitView={!initialViewport}
          fitViewOptions={{ padding: 0.16 }}
          onMoveEnd={(_event, viewport) => writeSavedViewport(schema.id, viewport)}
          minZoom={0.2}
          maxZoom={2}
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
              gap={20}
              size={canvasSettings.gridStyle === 'lines' ? 1 : 1.3}
              color={
                canvasSettings.gridStyle === 'lines'
                  ? 'var(--tl-canvas-line)'
                  : 'var(--tl-canvas-dot)'
              }
            />
          )}
          <Controls showInteractive={false} />
          {canvasSettings.showMinimap && (
            <MiniMap
              className="hidden sm:block"
              pannable
              zoomable
              nodeColor={(n) => {
                if (n.type === 'groupFrame') return 'transparent';
                if (n.type === 'stickyNote') return '#f59e0b';
                const td = (n.data as TableNodeData | undefined)?.table;
                return td?.color ?? '#6366f1';
              }}
              maskColor="rgba(11, 13, 18, 0.55)"
            />
          )}
        </ReactFlow>
      </div>

      {/* Right-Side Live Inspector & Comments */}
      <ErdInspector />
      <CommentsPanel />
    </div>
  );
}

export function ErdCanvas() {
  return (
    <ReactFlowProvider>
      <ErdCanvasInner />
    </ReactFlowProvider>
  );
}
