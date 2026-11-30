import type {
  DiagramArrowHead,
  DiagramEdgeDef,
  DiagramNodeDef,
  DiagramNodeStyle,
  DiagramStrokeStyle,
} from '@tupleloom/shared';
import { ArrowLeftRight, Code2, Plus, Shapes, Spline, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { cn } from '@/utils/cn';
import { CONNECTOR_PRESETS } from './shapeCatalog';

const FILL_SWATCHES = [
  // Light & soft pastel fills first (clean & readable on light canvas)
  '#ffffff',
  '#f8fafc',
  '#eef2ff',
  '#eff6ff',
  '#ecfeff',
  '#ecfdf5',
  '#fffbeb',
  '#fff1f2',
  '#f5f3ff',
  'transparent',
  // Vibrant & dark fills
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#1e2436',
  '#0f172a',
];

const STROKE_SWATCHES = [
  '#6366f1',
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#64748b',
  '#0f172a',
  'transparent',
];

const TEXT_SWATCHES = ['#0f172a', '#334155', '#4f46e5', '#0369a1', '#047857', '#b45309', '#be123c', '#ffffff'];

const ARROW_HEADS: { id: DiagramArrowHead; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'arrow', label: 'Arrow ▶' },
  { id: 'openArrow', label: 'Open >' },
  { id: 'inheritance', label: 'Extends ▷' },
  { id: 'diamondFilled', label: 'Composition ◆' },
  { id: 'diamondHollow', label: 'Aggregation ◇' },
];

interface DiagramInspectorProps {
  selectedNode: DiagramNodeDef | null;
  selectedEdge: DiagramEdgeDef | null;
  isReadOnly: boolean;
  onClose: () => void;
  onUpdateNode: (nodeId: string, patch: Partial<DiagramNodeDef>) => void;
  onUpdateNodeStyle: (nodeId: string, patch: Partial<DiagramNodeStyle>) => void;
  onDeleteNode: (nodeId: string) => void;
  onOpenCodeEditor: (nodeId: string) => void;
  onAddAdjacentLane?: (laneNode: DiagramNodeDef) => void;
  onUpdateEdge: (edgeId: string, patch: Partial<DiagramEdgeDef>) => void;
  onReverseEdge: (edgeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

export function DiagramInspector({
  selectedNode,
  selectedEdge,
  isReadOnly,
  onClose,
  onUpdateNode,
  onUpdateNodeStyle,
  onDeleteNode,
  onOpenCodeEditor,
  onAddAdjacentLane,
  onUpdateEdge,
  onReverseEdge,
  onDeleteEdge,
}: DiagramInspectorProps) {
  const lang = useSettingsStore((s) => s.settings.general.language);

  if (!selectedNode && !selectedEdge) return null;

  const isUmlClassLike =
    selectedNode?.kind === 'umlClass' ||
    selectedNode?.kind === 'umlAbstractClass' ||
    selectedNode?.kind === 'umlInterface' ||
    selectedNode?.kind === 'umlEnum' ||
    selectedNode?.kind === 'umlObject' ||
    selectedNode?.kind === 'stateNode';

  return (
    <aside className="fixed inset-x-0 bottom-0 z-30 flex h-[70dvh] w-full flex-col rounded-t-2xl border-t border-[var(--tl-border-strong)] bg-[var(--tl-bg-panel)] shadow-2xl select-none md:static md:z-auto md:h-full md:w-80 md:shrink-0 md:rounded-none md:border-t-0 md:border-l md:border-[var(--tl-border)] md:shadow-none">
      <div className="flex justify-center pt-2 pb-0.5 md:hidden" aria-hidden="true">
        <span className="h-1 w-10 rounded-full bg-[var(--tl-border-strong)]" />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0 text-xs font-semibold">
          {selectedNode ? (
            <>
              <Shapes className="h-4 w-4 shrink-0 text-[var(--tl-accent-text)]" />
              <span className="truncate">
                {lang === 'vi' ? 'Thuộc tính khối' : 'Shape Properties'}
              </span>
            </>
          ) : (
            <>
              <Spline className="h-4 w-4 shrink-0 text-cyan-400" />
              <span className="truncate">
                {lang === 'vi' ? 'Thuộc tính đường nối' : 'Connector Properties'}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1">
          {!isReadOnly && selectedNode && (
            <Button
              variant="danger"
              size="xs"
              onClick={() => onDeleteNode(selectedNode.id)}
              title={lang === 'vi' ? 'Xóa khối' : 'Delete shape'}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
          {!isReadOnly && selectedEdge && (
            <Button
              variant="danger"
              size="xs"
              onClick={() => onDeleteEdge(selectedEdge.id)}
              title={lang === 'vi' ? 'Xóa đường nối' : 'Delete connector'}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button variant="ghost" size="xs" onClick={onClose}>
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <fieldset
        disabled={isReadOnly}
        className={cn(
          'flex-1 overflow-y-auto border-0 p-3.5 m-0 space-y-4',
          isReadOnly && 'pointer-events-none opacity-80',
        )}
      >
        {selectedNode && (
          <>
            {selectedNode.kind === 'codeBlock' && (
              <Button
                variant="primary"
                size="sm"
                className="w-full justify-center"
                onClick={() => onOpenCodeEditor(selectedNode.id)}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>
                  {lang === 'vi' ? 'Mở trình sửa mã Mermaid / PlantUML' : 'Edit Mermaid / PlantUML Code'}
                </span>
              </Button>
            )}

            {selectedNode.kind === 'swimlane' && onAddAdjacentLane && !isReadOnly && (
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-center"
                onClick={() => onAddAdjacentLane(selectedNode)}
              >
                <Plus className="h-3.5 w-3.5 text-[var(--tl-accent-text)]" />
                <span>
                  {lang === 'vi' ? 'Thêm cột làn kế bên' : 'Add Adjacent Lane'}
                </span>
              </Button>
            )}

            {/* Label & Subtitle */}
            <div className="space-y-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {lang === 'vi' ? 'Nhãn hiển thị' : 'Label'}
                </label>
                <input
                  type="text"
                  value={selectedNode.label}
                  onChange={(e) => onUpdateNode(selectedNode.id, { label: e.target.value })}
                  className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {lang === 'vi' ? 'Phụ đề / Stereotype (tùy chọn)' : 'Subtitle / Stereotype'}
                </label>
                <input
                  type="text"
                  value={selectedNode.subtitle ?? ''}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, { subtitle: e.target.value || undefined })
                  }
                  placeholder="<<interface>>, React, alt..."
                  className="w-full rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2.5 py-1.5 font-mono text-xs focus:border-[var(--tl-accent)] focus:outline-none"
                />
              </div>
            </div>

            {/* UML Class Attributes & Methods */}
            {isUmlClassLike && (
              <div className="space-y-3 border-t border-[var(--tl-border)] pt-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--tl-text-muted)]">
                      {selectedNode.kind === 'umlEnum'
                        ? 'Values'
                        : lang === 'vi'
                          ? 'Thuộc tính (Attributes)'
                          : 'Attributes'}
                    </span>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() =>
                        onUpdateNode(selectedNode.id, {
                          attributes: [...(selectedNode.attributes ?? []), '- field: string'],
                        })
                      }
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                  {(selectedNode.attributes ?? []).map((attr, idx) => (
                    <div key={idx} className="flex items-center gap-1">
                      <input
                        type="text"
                        value={attr}
                        onChange={(e) => {
                          const next = [...(selectedNode.attributes ?? [])];
                          next[idx] = e.target.value;
                          onUpdateNode(selectedNode.id, { attributes: next });
                        }}
                        className="flex-1 rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 font-mono text-[11px] focus:border-[var(--tl-accent)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = (selectedNode.attributes ?? []).filter((_, i) => i !== idx);
                          onUpdateNode(selectedNode.id, { attributes: next });
                        }}
                        className="p-1 text-[var(--tl-text-subtle)] hover:text-rose-400 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>

                {selectedNode.kind !== 'umlEnum' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[var(--tl-text-muted)]">
                        {lang === 'vi' ? 'Phương thức (Methods)' : 'Methods'}
                      </span>
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() =>
                          onUpdateNode(selectedNode.id, {
                            methods: [...(selectedNode.methods ?? []), '+ method(): void'],
                          })
                        }
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    {(selectedNode.methods ?? []).map((m, idx) => (
                      <div key={idx} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={m}
                          onChange={(e) => {
                            const next = [...(selectedNode.methods ?? [])];
                            next[idx] = e.target.value;
                            onUpdateNode(selectedNode.id, { methods: next });
                          }}
                          className="flex-1 rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 font-mono text-[11px] focus:border-[var(--tl-accent)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = (selectedNode.methods ?? []).filter((_, i) => i !== idx);
                            onUpdateNode(selectedNode.id, { methods: next });
                          }}
                          className="p-1 text-[var(--tl-text-subtle)] hover:text-rose-400 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Fill, Stroke & Text Colors */}
            <div className="space-y-2.5 border-t border-[var(--tl-border)] pt-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {lang === 'vi' ? 'Màu nền (Fill)' : 'Fill Color'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {FILL_SWATCHES.map((hex) => (
                    <button
                      key={`fill-${hex}`}
                      type="button"
                      onClick={() => {
                        const isDarkFill =
                          hex === '#1e2436' ||
                          hex === '#0f172a' ||
                          hex === '#6366f1' ||
                          hex === '#0ea5e9';
                        onUpdateNodeStyle(selectedNode.id, {
                          fill: hex,
                          textColor: isDarkFill ? '#f8fafc' : hex === 'transparent' ? undefined : '#0f172a',
                        });
                      }}
                      className={cn(
                        'h-5 w-5 rounded-md border border-[var(--tl-border-strong)] cursor-pointer',
                        selectedNode.style?.fill === hex && 'ring-2 ring-[var(--tl-accent)]',
                      )}
                      style={{ backgroundColor: hex === 'transparent' ? 'transparent' : hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {lang === 'vi' ? 'Màu viền (Stroke)' : 'Border Color'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {STROKE_SWATCHES.map((hex) => (
                    <button
                      key={`stroke-${hex}`}
                      type="button"
                      onClick={() => onUpdateNodeStyle(selectedNode.id, { stroke: hex })}
                      className={cn(
                        'h-5 w-5 rounded-md border-2 bg-transparent cursor-pointer',
                        selectedNode.style?.stroke === hex && 'ring-2 ring-[var(--tl-accent)]',
                      )}
                      style={{ borderColor: hex === 'transparent' ? '#94a3b8' : hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {lang === 'vi' ? 'Màu chữ (Text)' : 'Text Color'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {TEXT_SWATCHES.map((hex) => (
                    <button
                      key={`text-${hex}`}
                      type="button"
                      onClick={() => onUpdateNodeStyle(selectedNode.id, { textColor: hex })}
                      className={cn(
                        'h-5 w-5 rounded-full border border-[var(--tl-border-strong)] cursor-pointer',
                        selectedNode.style?.textColor === hex && 'ring-2 ring-[var(--tl-accent)]',
                      )}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </div>

              {/* Stroke Style & Width */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                    {lang === 'vi' ? 'Kiểu viền' : 'Border Style'}
                  </label>
                  <select
                    value={selectedNode.style?.strokeStyle ?? 'solid'}
                    onChange={(e) =>
                      onUpdateNodeStyle(selectedNode.id, {
                        strokeStyle: e.target.value as DiagramStrokeStyle,
                      })
                    }
                    className="w-full rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 text-xs"
                  >
                    <option value="solid">Solid</option>
                    <option value="dashed">Dashed</option>
                    <option value="dotted">Dotted</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                    {lang === 'vi' ? 'Độ mờ' : 'Opacity'} ({Math.round((selectedNode.style?.opacity ?? 1) * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={selectedNode.style?.opacity ?? 1}
                    onChange={(e) =>
                      onUpdateNodeStyle(selectedNode.id, { opacity: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--tl-accent)]"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {selectedEdge && (
          <div className="space-y-3">
            {/* Quick 1-click UML / Use Case / Sequence Presets */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                {lang === 'vi' ? 'Mẫu đường nối nhanh' : 'Quick Connector Presets'}
              </label>
              <div className="flex flex-wrap gap-1">
                {CONNECTOR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateEdge(selectedEdge.id, {
                        lineStyle: preset.lineStyle,
                        startArrow: preset.startArrow,
                        endArrow: preset.endArrow,
                        edgeType: preset.edgeType,
                        stroke: preset.stroke,
                        label: preset.defaultLabel ?? selectedEdge.label,
                      })
                    }
                    className="rounded border border-[var(--tl-border)] bg-[var(--tl-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--tl-text-muted)] hover:border-[var(--tl-accent)] hover:text-[var(--tl-text)] cursor-pointer"
                  >
                    {lang === 'vi' ? preset.labelVi : preset.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                {lang === 'vi' ? 'Nhãn trên đường nối' : 'Connector Label'}
              </label>
              <input
                type="text"
                value={selectedEdge.label ?? ''}
                onChange={(e) => onUpdateEdge(selectedEdge.id, { label: e.target.value })}
                placeholder="Yes, No, <<include>>, <<extend>>..."
                className="w-full rounded-md border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-1.5 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {lang === 'vi' ? 'Kiểu đường' : 'Line Path'}
                </label>
                <select
                  value={selectedEdge.edgeType ?? 'smoothstep'}
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, {
                      edgeType: e.target.value as DiagramEdgeDef['edgeType'],
                    })
                  }
                  className="w-full rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 text-xs"
                >
                  <option value="smoothstep">Orthogonal</option>
                  <option value="bezier">Curved</option>
                  <option value="straight">Straight</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {lang === 'vi' ? 'Nét vẽ' : 'Stroke'}
                </label>
                <select
                  value={selectedEdge.lineStyle ?? 'solid'}
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, {
                      lineStyle: e.target.value as DiagramStrokeStyle,
                    })
                  }
                  className="w-full rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 text-xs"
                >
                  <option value="solid">Solid</option>
                  <option value="dashed">Dashed</option>
                  <option value="dotted">Dotted</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {lang === 'vi' ? 'Đầu bắt đầu' : 'Start Arrow'}
                </label>
                <select
                  value={selectedEdge.startArrow ?? 'none'}
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, {
                      startArrow: e.target.value as DiagramArrowHead,
                    })
                  }
                  className="w-full rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 text-xs"
                >
                  {ARROW_HEADS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                  {lang === 'vi' ? 'Đầu kết thúc' : 'End Arrow'}
                </label>
                <select
                  value={selectedEdge.endArrow ?? 'arrow'}
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, {
                      endArrow: e.target.value as DiagramArrowHead,
                    })
                  }
                  className="w-full rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] px-2 py-1 text-xs"
                >
                  {ARROW_HEADS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-[var(--tl-text-muted)]">
                {lang === 'vi' ? 'Màu đường nối' : 'Color'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {STROKE_SWATCHES.slice(0, 9).map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onUpdateEdge(selectedEdge.id, { stroke: hex })}
                    className={cn(
                      'h-5 w-5 rounded-full border border-[var(--tl-border-strong)] cursor-pointer',
                      selectedEdge.stroke === hex && 'ring-2 ring-[var(--tl-accent)]',
                    )}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-[var(--tl-text-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedEdge.animated)}
                  onChange={(e) => onUpdateEdge(selectedEdge.id, { animated: e.target.checked })}
                  className="accent-[var(--tl-accent)]"
                />
                <span>{lang === 'vi' ? 'Hiệu ứng dòng chảy' : 'Animated flow'}</span>
              </label>

              <Button
                variant="secondary"
                size="xs"
                onClick={() => onReverseEdge(selectedEdge.id)}
              >
                <ArrowLeftRight className="h-3 w-3" />
                <span>{lang === 'vi' ? 'Đảo chiều' : 'Reverse'}</span>
              </Button>
            </div>
          </div>
        )}
      </fieldset>
    </aside>
  );
}
