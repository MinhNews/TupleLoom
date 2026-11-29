import type { DiagramPage } from '@tupleloom/shared';
import {
  Keyboard,
  Maximize2,
  Minus,
  Plus,
  Redo2,
  Undo2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';

interface DiagramBottomBarProps {
  pages: DiagramPage[];
  activePageId: string;
  isReadOnly: boolean;
  zoomPercent: number;
  canUndo: boolean;
  canRedo: boolean;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onRenamePage: (pageId: string, name: string) => void;
  onDeletePage: (pageId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
}

export function DiagramBottomBar({
  pages,
  activePageId,
  isReadOnly,
  zoomPercent,
  canUndo,
  canRedo,
  onSelectPage,
  onAddPage,
  onRenamePage,
  onDeletePage,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onFitView,
}: DiagramBottomBarProps) {
  const openModal = useUiStore((s) => s.openModal);
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const commitRename = (pageId: string) => {
    setRenamingPageId(null);
    const trimmed = draftName.trim();
    if (trimmed) onRenamePage(pageId, trimmed);
  };

  return (
    <footer className="flex h-9 shrink-0 items-center justify-between gap-2 border-t border-[var(--tl-border)] bg-[var(--tl-bg-elevated)] px-2 sm:px-3 text-xs select-none">
      {/* Left: Multi-Page Tabs */}
      <div className="flex flex-1 items-center gap-1 overflow-x-auto min-w-0">
        {pages.map((page) => {
          const active = page.id === activePageId;
          return (
            <div
              key={page.id}
              className={cn(
                'group flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors',
                active
                  ? 'border-[var(--tl-accent)] bg-[var(--tl-accent-soft)] text-[var(--tl-accent-text)]'
                  : 'border-transparent text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)]',
              )}
            >
              {renamingPageId === page.id ? (
                <input
                  type="text"
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={() => commitRename(page.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitRename(page.id);
                    if (e.key === 'Escape') setRenamingPageId(null);
                  }}
                  className="w-24 rounded bg-[var(--tl-bg)] px-1 text-[11px] text-[var(--tl-text)] focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectPage(page.id)}
                  onDoubleClick={() => {
                    if (isReadOnly) return;
                    setDraftName(page.name);
                    setRenamingPageId(page.id);
                  }}
                  className="cursor-pointer whitespace-nowrap"
                >
                  {page.name}
                </button>
              )}

              {!isReadOnly && pages.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeletePage(page.id);
                  }}
                  title="Delete page"
                  className="opacity-0 group-hover:opacity-80 hover:text-rose-400 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}

        {!isReadOnly && (
          <button
            type="button"
            onClick={onAddPage}
            title="Add new page"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--tl-text-muted)] hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Right: Undo / Redo / Zoom / Fit / Shortcuts */}
      <div className="flex shrink-0 items-center gap-1 text-[var(--tl-text-muted)]">
        {!isReadOnly && (
          <div className="hidden sm:flex items-center gap-0.5 pr-1 border-r border-[var(--tl-border)]">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo (Ctrl+Z)"
              className="rounded p-1 hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo (Ctrl+Shift+Z)"
              className="rounded p-1 hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onZoomOut}
          title="Zoom out"
          className="rounded p-1 hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[40px] text-center font-mono text-[11px] tabular-nums">
          {zoomPercent}%
        </span>
        <button
          type="button"
          onClick={onZoomIn}
          title="Zoom in"
          className="rounded p-1 hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onFitView}
          title="Fit to screen"
          className="rounded p-1 hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] cursor-pointer"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => openModal('shortcuts')}
          title="Keyboard shortcuts (?)"
          className="hidden md:inline-flex rounded p-1 hover:bg-[var(--tl-bg-hover)] hover:text-[var(--tl-text)] cursor-pointer"
        >
          <Keyboard className="h-3.5 w-3.5" />
        </button>
      </div>
    </footer>
  );
}
