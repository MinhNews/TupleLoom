import type { DiagramNodeDef, DiagramNodeStyle } from '@tupleloom/shared';
import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDownToLine,
  ArrowUpToLine,
  Bold,
  Copy,
  Italic,
  Lock,
  Paintbrush,
  Trash2,
  Underline,
  Unlock,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

const QUICK_FILLS = [
  '#ffffff',
  '#eef2ff',
  '#ecfdf5',
  '#fffbeb',
  '#eff6ff',
  '#fff1f2',
  '#f5f3ff',
  'transparent',
];

const QUICK_STROKES = [
  '#6366f1',
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#06b6d4',
  '#f43f5e',
  '#8b5cf6',
  '#64748b',
];

export type AlignKind = 'left' | 'centerX' | 'right' | 'top' | 'bottom';

interface DiagramFormattingBarProps {
  selectedNodes: DiagramNodeDef[];
  isReadOnly: boolean;
  copiedStyle: DiagramNodeStyle | null;
  onPatchStyle: (patch: Partial<DiagramNodeStyle>) => void;
  onCopyStyle: () => void;
  onApplyCopiedStyle: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onAlign: (kind: AlignKind) => void;
  onToggleLock: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function DiagramFormattingBar({
  selectedNodes,
  isReadOnly,
  copiedStyle,
  onPatchStyle,
  onCopyStyle,
  onApplyCopiedStyle,
  onBringToFront,
  onSendToBack,
  onAlign,
  onToggleLock,
  onDuplicate,
  onDelete,
}: DiagramFormattingBarProps) {
  if (isReadOnly || selectedNodes.length === 0) return null;

  const primary = selectedNodes[0]!;
  const st = primary.style ?? {};
  const isLocked = selectedNodes.every((n) => n.locked);
  const fontSize = st.fontSize ?? 13;

  return (
    <div className="absolute left-1/2 top-2.5 z-20 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-xl border border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)]/95 px-2 py-1 shadow-lg backdrop-blur-sm select-none">
      {/* Format Painter */}
      <Button
        variant="ghost"
        size="icon"
        onClick={copiedStyle ? onApplyCopiedStyle : onCopyStyle}
        title={copiedStyle ? 'Apply copied style (click to paste)' : 'Format Painter (copy style)'}
        className={cn('h-7 w-7 shrink-0', copiedStyle && 'bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]')}
      >
        <Paintbrush className="h-3.5 w-3.5" />
      </Button>

      <div className="h-4 w-px bg-[var(--tl-border)] shrink-0" />

      {/* Font Family */}
      <select
        aria-label="Font family"
        value={st.fontFamily ?? 'Inter'}
        onChange={(e) =>
          onPatchStyle({ fontFamily: e.target.value as DiagramNodeStyle['fontFamily'] })
        }
        className="h-7 shrink-0 rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] px-1.5 text-[11px] focus:border-[var(--tl-accent)] focus:outline-none"
      >
        <option value="Inter">Inter</option>
        <option value="JetBrains Mono">JetBrains Mono</option>
        <option value="Fira Code">Fira Code</option>
      </select>

      {/* Font Size */}
      <div className="flex shrink-0 items-center rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)]">
        <button
          type="button"
          onClick={() => onPatchStyle({ fontSize: Math.max(9, fontSize - 1) })}
          className="px-1.5 py-0.5 text-xs hover:bg-[var(--tl-bg-hover)] cursor-pointer"
        >
          -
        </button>
        <span className="px-1 font-mono text-[10px] tabular-nums">{fontSize}px</span>
        <button
          type="button"
          onClick={() => onPatchStyle({ fontSize: Math.min(36, fontSize + 1) })}
          className="px-1.5 py-0.5 text-xs hover:bg-[var(--tl-bg-hover)] cursor-pointer"
        >
          +
        </button>
      </div>

      {/* B / I / U */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onPatchStyle({ fontWeight: st.fontWeight === 'bold' ? 'normal' : 'bold' })}
        className={cn('h-7 w-7 shrink-0', st.fontWeight === 'bold' && 'bg-[var(--tl-bg-active)] text-[var(--tl-accent-text)]')}
        title="Bold"
      >
        <Bold className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onPatchStyle({ fontStyle: st.fontStyle === 'italic' ? 'normal' : 'italic' })}
        className={cn('h-7 w-7 shrink-0', st.fontStyle === 'italic' && 'bg-[var(--tl-bg-active)] text-[var(--tl-accent-text)]')}
        title="Italic"
      >
        <Italic className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() =>
          onPatchStyle({ textDecoration: st.textDecoration === 'underline' ? 'none' : 'underline' })
        }
        className={cn('h-7 w-7 shrink-0', st.textDecoration === 'underline' && 'bg-[var(--tl-bg-active)] text-[var(--tl-accent-text)]')}
        title="Underline"
      >
        <Underline className="h-3.5 w-3.5" />
      </Button>

      {/* Text Align */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => {
          const order: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
          const next = order[(order.indexOf(st.textAlign ?? 'center') + 1) % order.length]!;
          onPatchStyle({ textAlign: next });
        }}
        className="h-7 w-7 shrink-0"
        title="Text alignment"
      >
        {st.textAlign === 'left' ? (
          <AlignLeft className="h-3.5 w-3.5" />
        ) : st.textAlign === 'right' ? (
          <AlignRight className="h-3.5 w-3.5" />
        ) : (
          <AlignCenter className="h-3.5 w-3.5" />
        )}
      </Button>

      <div className="h-4 w-px bg-[var(--tl-border)] shrink-0" />

      {/* Quick Fill Color Swatches */}
      <div className="flex shrink-0 items-center gap-1 px-0.5" title="Fill color">
        {QUICK_FILLS.slice(0, 5).map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => onPatchStyle({ fill: hex, textColor: undefined })}
            className={cn(
              'h-4 w-4 rounded-full border border-[var(--tl-border-strong)] cursor-pointer transition-transform hover:scale-110',
              st.fill === hex && 'ring-2 ring-[var(--tl-accent)] ring-offset-1 ring-offset-[var(--tl-bg-elevated)]',
            )}
            style={{ backgroundColor: hex === 'transparent' ? 'transparent' : hex }}
          />
        ))}
      </div>

      {/* Quick Stroke Color Swatches */}
      <div className="flex shrink-0 items-center gap-1 px-0.5" title="Border color">
        {QUICK_STROKES.slice(0, 5).map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => onPatchStyle({ stroke: hex })}
            className={cn(
              'h-4 w-4 rounded-full border-2 bg-transparent cursor-pointer transition-transform hover:scale-110',
              st.stroke === hex && 'ring-2 ring-white/70',
            )}
            style={{ borderColor: hex }}
          />
        ))}
      </div>

      <div className="h-4 w-px bg-[var(--tl-border)] shrink-0" />

      {/* Layer Order */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onBringToFront}
        title="Bring to front"
        className="h-7 w-7 shrink-0"
      >
        <ArrowUpToLine className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={onSendToBack}
        title="Send to back"
        className="h-7 w-7 shrink-0"
      >
        <ArrowDownToLine className="h-3.5 w-3.5" />
      </Button>

      {/* Multi-select Alignment Tools */}
      {selectedNodes.length >= 2 && (
        <>
          <div className="h-4 w-px bg-[var(--tl-border)] shrink-0" />
          <Button variant="ghost" size="icon" onClick={() => onAlign('left')} title="Align left" className="h-7 w-7 shrink-0">
            <AlignHorizontalJustifyStart className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => onAlign('centerX')} title="Align center" className="h-7 w-7 shrink-0">
            <AlignHorizontalJustifyCenter className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => onAlign('right')} title="Align right" className="h-7 w-7 shrink-0">
            <AlignHorizontalJustifyEnd className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => onAlign('top')} title="Align top" className="h-7 w-7 shrink-0">
            <AlignVerticalJustifyStart className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => onAlign('bottom')} title="Align bottom" className="h-7 w-7 shrink-0">
            <AlignVerticalJustifyEnd className="h-3.5 w-3.5" />
          </Button>
        </>
      )}

      <div className="h-4 w-px bg-[var(--tl-border)] shrink-0" />

      {/* Lock / Duplicate / Delete */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onToggleLock}
        title={isLocked ? 'Unlock' : 'Lock position'}
        className={cn('h-7 w-7 shrink-0', isLocked && 'text-amber-400 bg-amber-500/15')}
      >
        {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={onDuplicate}
        title="Duplicate (Ctrl+D)"
        className="h-7 w-7 shrink-0"
      >
        <Copy className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={onDelete}
        title="Delete (Del)"
        className="h-7 w-7 shrink-0 text-rose-400 hover:bg-rose-500/15"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
