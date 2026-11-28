import { useViewport } from '@xyflow/react';
import { useCollabStore } from '@/stores/useCollabStore';

/**
 * Renders Figma-style live multiplayer cursors inside the React Flow canvas viewport.
 * Converts Flow-space coordinates to screen-space using GPU-composited translate3d().
 */
export function MultiplayerCursorsOverlay() {
  const { x: vpX, y: vpY, zoom } = useViewport();
  const peers = useCollabStore((s) => s.peers);
  const mySocketId = useCollabStore((s) => s.mySocketId);

  const remoteCursors = peers.filter(
    (peer) => peer.socketId !== mySocketId && peer.cursor !== undefined,
  );

  if (remoteCursors.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden select-none">
      {remoteCursors.map((peer) => {
        const screenX = peer.cursor!.x * zoom + vpX;
        const screenY = peer.cursor!.y * zoom + vpY;
        const key = peer.socketId ?? peer.userId;

        return (
          <div
            key={key}
            style={{
              transform: `translate3d(${screenX}px, ${screenY}px, 0)`,
              transition: 'transform 60ms linear',
            }}
            className="absolute left-0 top-0 will-change-transform"
          >
            {/* Cursor Arrow SVG */}
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              className="drop-shadow-sm"
              aria-hidden="true"
            >
              <path
                d="M2 2L7.5 16L10 10L16 7.5L2 2Z"
                fill={peer.color}
                stroke="#ffffff"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            {/* Name Tag Pill */}
            <div
              style={{ backgroundColor: peer.color }}
              className="ml-3.5 -mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white shadow-md whitespace-nowrap"
            >
              <span>{peer.displayName}</span>
              {peer.role === 'viewer' && (
                <span className="opacity-80 font-normal">(view)</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
