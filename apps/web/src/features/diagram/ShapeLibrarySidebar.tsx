import type { DiagramShapeKind } from '@tupleloom/shared';
import {
  ChevronDown,
  ChevronRight,
  Code2,
  CornerDownLeft,
  Search,
  Shapes,
  Sparkles,
  StickyNote,
  Type,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { cn } from '@/utils/cn';
import {
  CONNECTOR_PRESETS,
  SHAPE_CATALOG,
  SHAPE_GROUPS,
  type ConnectorPreset,
  type ShapeGroupId,
} from './shapeCatalog';

interface ShapeLibrarySidebarProps {
  isOpen: boolean;
  onCloseMobile: () => void;
  onToggleOpen: () => void;
  onAddShape: (kind: DiagramShapeKind) => void;
  activeConnectorId: string;
  onSelectConnector: (preset: ConnectorPreset) => void;
  canAddSelfMessage: boolean;
  onAddSelfMessage: () => void;
  onOpenCodeModal: () => void;
  onToggleAiPanel: () => void;
  isAiPanelOpen: boolean;
  isReadOnly: boolean;
}

function ConnectorPreviewSvg({ preset }: { preset: ConnectorPreset }) {
  const dash = preset.lineStyle === 'dashed' ? '4 3' : preset.lineStyle === 'dotted' ? '1.5 2.5' : undefined;
  return (
    <svg className="h-4 w-11" viewBox="0 0 44 16" fill="none" aria-hidden="true">
      <line
        x1={preset.startArrow !== 'none' ? 12 : 3}
        y1="8"
        x2={preset.endArrow !== 'none' ? 32 : 41}
        y2="8"
        stroke={preset.stroke}
        strokeWidth="1.8"
        strokeDasharray={dash}
      />
      {preset.startArrow === 'diamondFilled' && (
        <polygon points="2,8 7,4 12,8 7,12" fill={preset.stroke} stroke={preset.stroke} strokeWidth="1.2" />
      )}
      {preset.startArrow === 'diamondHollow' && (
        <polygon points="2,8 7,4 12,8 7,12" fill="var(--tl-bg)" stroke={preset.stroke} strokeWidth="1.4" />
      )}
      {preset.endArrow === 'arrow' && (
        <polygon points="32,4 41,8 32,12" fill={preset.stroke} />
      )}
      {preset.endArrow === 'openArrow' && (
        <path d="M33,4 L41,8 L33,12" stroke={preset.stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {preset.endArrow === 'inheritance' && (
        <polygon points="32,3.5 41,8 32,12.5" fill="var(--tl-bg)" stroke={preset.stroke} strokeWidth="1.5" />
      )}
    </svg>
  );
}

export function ShapeLibrarySidebar({
  isOpen,
  onCloseMobile,
  onToggleOpen,
  onAddShape,
  activeConnectorId,
  onSelectConnector,
  canAddSelfMessage,
  onAddSelfMessage,
  onOpenCodeModal,
  onToggleAiPanel,
  isAiPanelOpen,
  isReadOnly,
}: ShapeLibrarySidebarProps) {
  const lang = useSettingsStore((s) => s.settings.general.language);

  const [query, setQuery] = useState('');
  const [connectorsOpen, setConnectorsOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<ShapeGroupId, boolean>>({
    basic: true,
    flowchart: true,
    activity: false,
    umlClass: true,
    useCase: true,
    sequence: true,
    stateDfd: false,
    architecture: true,
  });

  const filteredByGroup = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<ShapeGroupId, typeof SHAPE_CATALOG>();
    for (const grp of SHAPE_GROUPS) {
      const items = SHAPE_CATALOG.filter((item) => {
        if (item.group !== grp.id) return false;
        if (!q) return true;
        return (
          item.labelVi.toLowerCase().includes(q) ||
          item.labelEn.toLowerCase().includes(q) ||
          item.kind.toLowerCase().includes(q)
        );
      });
      if (items.length > 0) map.set(grp.id, items);
    }
    return map;
  }, [query]);

  const toggleGroup = (id: ShapeGroupId) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const libraryPanel = (
    <div className="flex h-full w-60 shrink-0 flex-col border-r border-[var(--tl-border)] bg-[var(--tl-bg-panel)] select-none">
      <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3 py-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--tl-text-muted)]">
          {lang === 'vi' ? 'Kho khối kéo thả' : 'Shape Library'}
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={onCloseMobile}
          className="md:hidden h-6 w-6"
          aria-label="Close shapes"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Search */}
      <div className="p-2.5 border-b border-[var(--tl-border)]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tl-text-subtle)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'vi' ? 'Tìm khối (Flowchart, UML...)' : 'Search shapes...'}
            className="w-full rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg)] py-1.5 pl-8 pr-2.5 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
          />
        </div>
      </div>

      {/* Connectors + 8 Shape Groups */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {/* UML / Use Case / Sequence Connector Presets (matching 2-col tile style) */}
        {!query.trim() && (
          <div className="rounded-lg border border-[var(--tl-border)]/70 bg-[var(--tl-bg-elevated)]/50">
            <button
              type="button"
              onClick={() => setConnectorsOpen((o) => !o)}
              className="flex w-full items-center justify-between px-2.5 py-2 text-[11px] font-semibold text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)] rounded-lg cursor-pointer"
            >
              <span className="truncate">{lang === 'vi' ? 'Đường nối UML' : 'UML Connectors'}</span>
              <span className="flex items-center gap-1 text-[var(--tl-text-subtle)]">
                <span className="font-mono text-[10px]">{CONNECTOR_PRESETS.length + 1}</span>
                {connectorsOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </span>
            </button>
            {connectorsOpen && (
              <div className="grid grid-cols-2 gap-1.5 p-2 pt-0.5">
                {CONNECTOR_PRESETS.map((preset) => {
                  const active = activeConnectorId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => onSelectConnector(preset)}
                      title={lang === 'vi' ? preset.labelVi : preset.labelEn}
                      className={cn(
                        'tl-pressable flex flex-col items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-center transition-colors cursor-pointer',
                        active
                          ? 'border-[var(--tl-accent)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                          : 'border-[var(--tl-border)] bg-[var(--tl-bg)] text-[var(--tl-text-muted)] hover:border-[var(--tl-accent)] hover:bg-[var(--tl-bg-hover)]',
                      )}
                    >
                      <ConnectorPreviewSvg preset={preset} />
                      <span className="line-clamp-1 text-[10px] font-medium">
                        {lang === 'vi' ? preset.labelVi.split(' (')[0] : preset.labelEn}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={isReadOnly || !canAddSelfMessage}
                  onClick={onAddSelfMessage}
                  title={
                    lang === 'vi'
                      ? 'Chọn 1 khối (Activation Bar / Lifeline) rồi bấm để thêm Self-Message'
                      : 'Select a node first to add a Self-Message'
                  }
                  className={cn(
                    'tl-pressable flex flex-col items-center justify-center gap-1 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg)] px-1.5 py-2 text-center text-[var(--tl-text-muted)] transition-colors',
                    isReadOnly || !canAddSelfMessage
                      ? 'opacity-45 cursor-not-allowed'
                      : 'hover:border-[var(--tl-accent)] hover:bg-[var(--tl-bg-hover)] cursor-pointer',
                  )}
                >
                  <CornerDownLeft className="h-4 w-4 text-cyan-500" />
                  <span className="line-clamp-1 text-[10px] font-medium">Self-Message</span>
                </button>
              </div>
            )}
          </div>
        )}

        {SHAPE_GROUPS.map((grp) => {
          const items = filteredByGroup.get(grp.id);
          if (!items) return null;
          const isGrpOpen = Boolean(query.trim()) || expanded[grp.id];
          return (
            <div key={grp.id} className="rounded-lg border border-[var(--tl-border)]/70 bg-[var(--tl-bg-elevated)]/50">
              <button
                type="button"
                onClick={() => toggleGroup(grp.id)}
                className="flex w-full items-center justify-between px-2.5 py-2 text-[11px] font-semibold text-[var(--tl-text)] hover:bg-[var(--tl-bg-hover)] rounded-lg cursor-pointer"
              >
                <span className="truncate">{lang === 'vi' ? grp.labelVi : grp.labelEn}</span>
                <span className="flex items-center gap-1 text-[var(--tl-text-subtle)]">
                  <span className="font-mono text-[10px]">{items.length}</span>
                  {isGrpOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>

              {isGrpOpen && (
                <div className="grid grid-cols-2 gap-1.5 p-2 pt-0.5">
                  {items.map((item) => (
                    <button
                      key={item.kind}
                      type="button"
                      disabled={isReadOnly}
                      draggable={!isReadOnly}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('application/tupleloom-shape', item.kind);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => {
                        if (isReadOnly) return;
                        onAddShape(item.kind);
                        onCloseMobile();
                      }}
                      title={
                        lang === 'vi'
                          ? `${item.labelVi} — Bấm hoặc kéo thả ra canvas`
                          : `${item.labelEn} — Click or drag onto canvas`
                      }
                      className={cn(
                        'tl-pressable flex flex-col items-center justify-center gap-1.5 rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg)] px-1.5 py-2 text-center hover:border-[var(--tl-accent)] hover:bg-[var(--tl-bg-hover)] transition-colors',
                        isReadOnly ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing',
                      )}
                    >
                      <span
                        className="h-4 w-7 rounded-sm border-2"
                        style={{
                          backgroundColor:
                            item.defaultFill === 'transparent'
                              ? 'transparent'
                              : (item.defaultFill ?? '#1e2436'),
                          borderColor:
                            item.defaultStroke === 'transparent'
                              ? '#64748b'
                              : (item.defaultStroke ?? '#6366f1'),
                          borderRadius:
                            item.kind === 'ellipse' ||
                              item.kind === 'useCase' ||
                              item.kind === 'terminator' ||
                              item.kind === 'activityStart' ||
                              item.kind === 'activityEnd'
                              ? '9999px'
                              : item.kind === 'roundedRect' || item.kind === 'activityAction'
                                ? '6px'
                                : '2px',
                          transform:
                            item.kind === 'diamond' || item.kind === 'decision'
                              ? 'rotate(45deg) scale(0.72)'
                              : item.kind === 'io'
                                ? 'skewX(-16deg)'
                                : undefined,
                        }}
                      />
                      <span className="line-clamp-1 text-[10px] font-medium text-[var(--tl-text-muted)]">
                        {lang === 'vi' ? item.labelVi : item.labelEn}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {filteredByGroup.size === 0 && (
          <div className="py-8 text-center text-xs text-[var(--tl-text-muted)]">
            {lang === 'vi' ? 'Không tìm thấy khối phù hợp.' : 'No matching shapes.'}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Far-Left Compact Tool Rail (Desktop) */}
      <div className="hidden md:flex w-11 shrink-0 flex-col items-center gap-1.5 border-r border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] py-2.5 select-none">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleOpen}
          title={lang === 'vi' ? 'Kho khối kéo thả' : 'Shape Library'}
          className={cn('h-8 w-8', isOpen && 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]')}
        >
          <Shapes className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          disabled={isReadOnly}
          onClick={onToggleAiPanel}
          title={lang === 'vi' ? 'AI Vẽ sơ đồ tự động' : 'AI Diagram Assistant'}
          className={cn(
            'h-8 w-8',
            isAiPanelOpen
              ? 'bg-violet-500/20 text-violet-300'
              : 'text-violet-400 hover:bg-violet-500/15',
          )}
        >
          <Sparkles className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          disabled={isReadOnly}
          onClick={onOpenCodeModal}
          title={lang === 'vi' ? 'Vẽ bằng Mermaid / PlantUML' : 'Draw with Mermaid / PlantUML'}
          className="h-8 w-8 text-cyan-400 hover:bg-cyan-500/15"
        >
          <Code2 className="h-4 w-4" />
        </Button>

        <div className="my-1 h-px w-6 bg-[var(--tl-border)]" />

        <Button
          variant="ghost"
          size="icon"
          disabled={isReadOnly}
          onClick={() => onAddShape('text')}
          title={lang === 'vi' ? 'Thêm văn bản' : 'Add Text'}
          className="h-8 w-8"
        >
          <Type className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          disabled={isReadOnly}
          onClick={() => onAddShape('stickyNote')}
          title={lang === 'vi' ? 'Thêm ghi chú dán' : 'Add Sticky Note'}
          className="h-8 w-8 text-amber-400"
        >
          <StickyNote className="h-4 w-4" />
        </Button>
      </div>

      {/* Desktop Expanded Shape Library */}
      {isOpen && <div className="hidden md:flex h-full">{libraryPanel}</div>}

      {/* Mobile Slide-Over Shape Library Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full shadow-2xl">{libraryPanel}</div>
        </div>
      )}
    </>
  );
}
