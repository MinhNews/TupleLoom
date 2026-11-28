import type { GroupFrameDef } from '@tupleloom/shared';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import { useCollabStore } from '@/stores/useCollabStore';
import { useSchemaStore } from '@/stores/useSchemaStore';

export interface GroupFrameNodeData extends Record<string, unknown> {
  group: GroupFrameDef;
}

export type ErdGroupNode = Node<GroupFrameNodeData, 'groupFrame'>;

export const GroupFrameNode = memo(function GroupFrameNode({
  data,
  selected,
}: NodeProps<ErdGroupNode>) {
  const { group } = data;
  const updateGroup = useSchemaStore((s) => s.updateGroup);
  const isReadOnly = useCollabStore((s) => s.myRole === 'viewer');

  return (
    <div
      className="h-full w-full rounded-2xl border-2 border-dashed"
      style={{
        borderColor: selected ? group.color : `${group.color}66`,
        backgroundColor: `${group.color}10`,
      }}
    >
      <NodeResizer
        minWidth={240}
        minHeight={180}
        isVisible={selected && !isReadOnly}
        lineStyle={{ borderColor: group.color }}
        handleStyle={{
          width: 8,
          height: 8,
          borderRadius: 2,
          backgroundColor: group.color,
          borderColor: 'var(--tl-bg-elevated)',
        }}
        onResizeEnd={(_event, params) => {
          updateGroup(group.id, {
            position: { x: Math.round(params.x), y: Math.round(params.y) },
            size: { width: Math.round(params.width), height: Math.round(params.height) },
          });
        }}
      />

      <div className="px-3 py-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-tight text-white shadow-xs"
          style={{ backgroundColor: group.color }}
        >
          {group.name}
        </span>
      </div>
    </div>
  );
});
