import type { StickyNoteDef } from '@tupleloom/shared';
import type { Node, NodeProps } from '@xyflow/react';
import { StickyNote } from 'lucide-react';
import { memo } from 'react';
import { useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { cn } from '@/utils/cn';

export interface StickyNoteNodeData extends Record<string, unknown> {
  note: StickyNoteDef;
}

export type ErdStickyNode = Node<StickyNoteNodeData, 'stickyNote'>;

export const StickyNoteNode = memo(function StickyNoteNode({
  data,
  selected,
}: NodeProps<ErdStickyNode>) {
  const { note } = data;
  const updateNote = useSchemaStore((s) => s.updateNote);
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');

  return (
    <div
      className={cn(
        'w-56 rounded-xl border p-3 shadow-sm',
        selected && 'ring-2 ring-[var(--tl-accent-ring)]',
      )}
      style={{
        backgroundColor: `${note.color}1c`,
        borderColor: selected ? note.color : `${note.color}70`,
      }}
    >
      <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider opacity-80 cursor-grab active:cursor-grabbing">
        <span className="inline-flex items-center gap-1" style={{ color: note.color }}>
          <StickyNote className="h-3 w-3" />
          Note
        </span>
        {note.authorName && (
          <span className="text-[var(--tl-text-muted)] font-normal normal-case">
            {note.authorName}
          </span>
        )}
      </div>

      <textarea
        value={note.content}
        readOnly={isReadOnly}
        onChange={(e) => {
          if (isReadOnly) return;
          updateNote(note.id, { content: e.target.value });
        }}
        rows={3}
        placeholder="Write a design note..."
        className="nodrag nowheel w-full resize-none bg-transparent text-xs leading-relaxed text-[var(--tl-text)] placeholder:text-[var(--tl-text-subtle)] focus:outline-none"
      />
    </div>
  );
});
