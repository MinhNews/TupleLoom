import type { DiagramNodeDef } from '@tupleloom/shared';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import {
  Cloud,
  Code2,
  Database,
  Globe,
  HardDrive,
  Layers,
  Lock,
  Network,
  Radio,
  Server,
  Shield,
  Smartphone,
  Zap,
} from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { cn } from '@/utils/cn';

export interface DiagramFlowNodeData {
  node: DiagramNodeDef;
  isReadOnly: boolean;
  onLabelChange: (nodeId: string, label: string) => void;
  onOpenCodeEditor?: (nodeId: string) => void;
  [key: string]: unknown;
}

const HANDLE_CLASS =
  '!h-2.5 !w-2.5 !rounded-full !border-2 !border-[var(--tl-bg)] !bg-[var(--tl-accent)] opacity-0 group-hover:opacity-100 transition-opacity';

function FourHandles() {
  return (
    <>
      <Handle id="top" type="source" position={Position.Top} className={HANDLE_CLASS} />
      <Handle id="right" type="source" position={Position.Right} className={HANDLE_CLASS} />
      <Handle id="bottom" type="source" position={Position.Bottom} className={HANDLE_CLASS} />
      <Handle id="left" type="source" position={Position.Left} className={HANDLE_CLASS} />
    </>
  );
}

function resolveAutoTextColor(fill: string, explicit?: string): string {
  if (explicit) return explicit;
  const hex = fill.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    return luminance < 140 ? '#f8fafc' : '#0f172a';
  }
  return 'var(--tl-text)';
}

export function DiagramNodeRenderer({ data, selected }: NodeProps) {
  const { node, isReadOnly, onLabelChange, onOpenCodeEditor } =
    data as unknown as DiagramFlowNodeData;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(node.label);

  const st = node.style ?? {};
  const fill = st.fill ?? 'var(--tl-bg-elevated)';
  const stroke = st.stroke ?? '#6366f1';
  const strokeWidth = st.strokeWidth ?? 2;
  const strokeDash =
    st.strokeStyle === 'dashed' ? '6 4' : st.strokeStyle === 'dotted' ? '2 3' : undefined;
  const borderStyle = st.strokeStyle ?? 'solid';

  const autoTextColor = resolveAutoTextColor(fill, st.textColor);
  const autoMutedTextColor =
    autoTextColor === '#f8fafc'
      ? 'rgba(248, 250, 252, 0.78)'
      : autoTextColor === '#0f172a'
        ? 'rgba(15, 23, 42, 0.75)'
        : 'var(--tl-text-muted)';

  const textStyle: CSSProperties = {
    color: autoTextColor,
    fontFamily: st.fontFamily ?? 'Inter, sans-serif',
    fontSize: `${st.fontSize ?? 13}px`,
    fontWeight: st.fontWeight ?? 'normal',
    fontStyle: st.fontStyle ?? 'normal',
    textDecoration: st.textDecoration ?? 'none',
    textAlign: st.textAlign ?? 'center',
  };

  const startEdit = () => {
    if (isReadOnly || node.locked) return;
    if (node.kind === 'codeBlock') {
      onOpenCodeEditor?.(node.id);
      return;
    }
    if (
      node.kind === 'activityStart' ||
      node.kind === 'activityEnd' ||
      node.kind === 'activityFlowFinal' ||
      node.kind === 'activityFork' ||
      node.kind === 'activation' ||
      node.kind === 'destructionX'
    ) {
      return;
    }
    setDraft(node.label);
    setEditing(true);
  };

  const commitEdit = () => {
    setEditing(false);
    if (draft !== node.label) {
      onLabelChange(node.id, draft);
    }
  };

  const renderEditableText = (className?: string) => {
    if (editing) {
      return (
        <input
          type="text"
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitEdit();
            if (e.key === 'Escape') {
              setDraft(node.label);
              setEditing(false);
            }
          }}
          className="nodrag w-full rounded bg-[var(--tl-bg)]/90 px-1.5 py-0.5 text-center focus:outline-none ring-1 ring-[var(--tl-accent)]"
          style={textStyle}
        />
      );
    }
    return (
      <span className={cn('break-words leading-snug select-none', className)} style={textStyle}>
        {node.label}
      </span>
    );
  };

  const renderBody = () => {
    switch (node.kind) {
      case 'diamond':
      case 'decision':
        return (
          <div className="relative flex h-full w-full items-center justify-center">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon
                points="50,3 97,50 50,97 3,50"
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDash}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="relative z-10 max-w-[70%] px-2">{renderEditableText()}</div>
          </div>
        );

      case 'triangle':
        return (
          <div className="relative flex h-full w-full items-end justify-center pb-3">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon
                points="50,4 96,95 4,95"
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDash}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="relative z-10 px-2">{renderEditableText()}</div>
          </div>
        );

      case 'io':
        return (
          <div className="relative flex h-full w-full items-center justify-center">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon
                points="14,3 97,3 86,97 3,97"
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDash}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="relative z-10 px-5">{renderEditableText()}</div>
          </div>
        );

      case 'manualInput':
        return (
          <div className="relative flex h-full w-full items-center justify-center pt-2">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon
                points="3,24 97,3 97,97 3,97"
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDash}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="relative z-10 px-3">{renderEditableText()}</div>
          </div>
        );

      case 'subroutine':
        return (
          <div
            className="relative flex h-full w-full items-center justify-center rounded-sm px-5 py-2"
            style={{ backgroundColor: fill, border: `${strokeWidth}px ${borderStyle} ${stroke}` }}
          >
            <div className="pointer-events-none absolute inset-y-0 left-3 border-l-2" style={{ borderColor: stroke }} />
            <div className="pointer-events-none absolute inset-y-0 right-3 border-r-2" style={{ borderColor: stroke }} />
            {renderEditableText()}
          </div>
        );

      case 'delay':
        return (
          <div
            className="flex h-full w-full items-center justify-center px-4 py-2"
            style={{
              backgroundColor: fill,
              border: `${strokeWidth}px ${borderStyle} ${stroke}`,
              borderRadius: '4px 999px 999px 4px',
            }}
          >
            {renderEditableText()}
          </div>
        );

      case 'document':
        return (
          <div className="relative flex h-full w-full items-center justify-center">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path
                d="M3,3 H97 V82 Q75,68 50,82 T3,82 Z"
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDash}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="relative z-10 px-3 pb-3">{renderEditableText()}</div>
          </div>
        );

      case 'multiDocument':
        return (
          <div className="relative flex h-full w-full items-center justify-center">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d="M12,3 H97 V72 Q78,60 58,72 T12,72 Z" fill={fill} stroke={stroke} strokeWidth={strokeWidth} opacity="0.65" vectorEffect="non-scaling-stroke" />
              <path d="M3,12 H88 V84 Q68,72 46,84 T3,84 Z" fill={fill} stroke={stroke} strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="relative z-10 px-3 pt-1 pb-2">{renderEditableText()}</div>
          </div>
        );

      case 'cylinder':
        return (
          <div className="relative flex h-full w-full items-center justify-center">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path
                d="M4,18 C4,8 96,8 96,18 V82 C96,92 4,92 4,82 Z"
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDash}
                vectorEffect="non-scaling-stroke"
              />
              <ellipse cx="50" cy="18" rx="46" ry="10" fill={fill} stroke={stroke} strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="relative z-10 px-3 pt-3">{renderEditableText()}</div>
          </div>
        );

      case 'sendSignal':
        return (
          <div className="relative flex h-full w-full items-center justify-center">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon
                points="3,5 82,5 97,50 82,95 3,95"
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="relative z-10 pr-4 pl-2">{renderEditableText()}</div>
          </div>
        );

      case 'acceptEvent':
        return (
          <div className="relative flex h-full w-full items-center justify-center">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon
                points="3,5 97,5 97,95 3,95 18,50"
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="relative z-10 pl-5 pr-2">{renderEditableText()}</div>
          </div>
        );

      case 'activityStart':
        return (
          <div
            className="h-full w-full rounded-full"
            style={{ backgroundColor: fill, border: `${strokeWidth}px solid ${stroke}` }}
          />
        );

      case 'activityEnd':
        return (
          <div className="flex h-full w-full items-center justify-center rounded-full p-1.5" style={{ border: `2.5px solid ${stroke}` }}>
            <div className="h-full w-full rounded-full" style={{ backgroundColor: fill }} />
          </div>
        );

      case 'activityFlowFinal':
        return (
          <svg className="h-full w-full" viewBox="0 0 40 40" fill="none">
            <circle cx="20" cy="20" r="17" fill={fill} stroke={stroke} strokeWidth="2.5" />
            <line x1="9" y1="9" x2="31" y2="31" stroke={stroke} strokeWidth="2.5" />
            <line x1="31" y1="9" x2="9" y2="31" stroke={stroke} strokeWidth="2.5" />
          </svg>
        );

      case 'activityFork':
        return <div className="h-full w-full rounded-sm" style={{ backgroundColor: fill }} />;

      case 'destructionX':
        return (
          <svg className="h-full w-full" viewBox="0 0 40 40" fill="none">
            <line x1="6" y1="6" x2="34" y2="34" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
            <line x1="34" y1="6" x2="6" y2="34" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
          </svg>
        );

      case 'actor':
        return (
          <div className="flex h-full w-full flex-col items-center justify-between py-1">
            <svg className="h-[72%] w-full max-w-[60px]" viewBox="0 0 64 80" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="32" cy="14" r="10" />
              <line x1="32" y1="24" x2="32" y2="52" />
              <line x1="12" y1="34" x2="52" y2="34" />
              <line x1="32" y1="52" x2="14" y2="74" />
              <line x1="32" y1="52" x2="50" y2="74" />
            </svg>
            <div className="w-full px-1">{renderEditableText('text-xs font-medium')}</div>
          </div>
        );

      case 'systemActor':
        return (
          <div
            className="flex h-full w-full flex-col items-center justify-center rounded-md px-3 py-2"
            style={{ backgroundColor: fill, border: `${strokeWidth}px ${borderStyle} ${stroke}` }}
          >
            <span className="font-mono text-[10px] opacity-75">{node.subtitle || '<<actor>>'}</span>
            {renderEditableText('font-semibold')}
          </div>
        );

      case 'umlNote':
        return (
          <div className="relative flex h-full w-full items-center justify-center p-3">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <path
                d="M2,2 H80 L98,22 V98 H2 Z"
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                vectorEffect="non-scaling-stroke"
              />
              <path
                d="M80,2 V22 H98"
                fill="none"
                stroke={stroke}
                strokeWidth={strokeWidth}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="relative z-10 w-full pr-2 text-left">{renderEditableText('text-xs')}</div>
          </div>
        );

      case 'umlClass':
      case 'umlAbstractClass':
      case 'umlInterface':
      case 'umlEnum':
      case 'umlObject':
        return (
          <div
            className="flex h-full w-full flex-col overflow-hidden rounded-lg"
            style={{ backgroundColor: fill, border: `${strokeWidth}px ${borderStyle} ${stroke}` }}
          >
            <div
              className="flex flex-col items-center justify-center border-b px-2.5 py-2"
              style={{ borderColor: stroke, backgroundColor: `${stroke}1a` }}
            >
              {node.subtitle && (
                <span className="font-mono text-[10px] opacity-80" style={{ color: autoMutedTextColor }}>
                  {node.subtitle}
                </span>
              )}
              {renderEditableText(
                cn(
                  'font-semibold',
                  node.kind === 'umlAbstractClass' && 'italic',
                  node.kind === 'umlObject' && 'underline',
                ),
              )}
            </div>
            {(node.attributes?.length ?? 0) > 0 && (
              <div
                className="flex flex-col gap-0.5 border-b px-2.5 py-1.5 font-mono text-[11px] text-left"
                style={{ borderColor: `${stroke}55`, color: autoMutedTextColor }}
              >
                {node.attributes!.map((attr, i) => (
                  <div key={i} className="truncate">
                    {attr}
                  </div>
                ))}
              </div>
            )}
            {(node.methods?.length ?? 0) > 0 && (
              <div
                className="flex flex-1 flex-col gap-0.5 px-2.5 py-1.5 font-mono text-[11px] text-left"
                style={{ color: autoMutedTextColor }}
              >
                {node.methods!.map((m, i) => (
                  <div key={i} className="truncate">
                    {m}
                  </div>
                ))}
              </div>
            )}
          </div>
        );

      case 'lifeline':
        return (
          <div className="flex h-full w-full flex-col items-center">
            <div
              className="flex w-full shrink-0 items-center justify-center rounded-md px-2.5 py-2"
              style={{ backgroundColor: fill, border: `${strokeWidth}px ${borderStyle} ${stroke}` }}
            >
              {renderEditableText('font-semibold text-xs')}
            </div>
            <div className="flex-1 w-0 border-l-2 border-dashed" style={{ borderColor: `${stroke}99` }} />
          </div>
        );

      case 'actorLifeline':
        return (
          <div className="flex h-full w-full flex-col items-center">
            <svg className="h-12 w-10 shrink-0" viewBox="0 0 64 80" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round">
              <circle cx="32" cy="14" r="10" />
              <line x1="32" y1="24" x2="32" y2="52" />
              <line x1="12" y1="34" x2="52" y2="34" />
              <line x1="32" y1="52" x2="14" y2="74" />
              <line x1="32" y1="52" x2="50" y2="74" />
            </svg>
            <div className="pb-1">{renderEditableText('text-[11px] font-semibold')}</div>
            <div className="flex-1 w-0 border-l-2 border-dashed" style={{ borderColor: `${stroke}99` }} />
          </div>
        );

      case 'boundaryLifeline':
        return (
          <div className="flex h-full w-full flex-col items-center">
            <svg className="h-10 w-14 shrink-0" viewBox="0 0 64 44" fill="none" stroke={stroke} strokeWidth="2.8">
              <line x1="8" y1="6" x2="8" y2="38" />
              <line x1="8" y1="22" x2="22" y2="22" />
              <circle cx="39" cy="22" r="16" fill={fill} />
            </svg>
            <div className="pb-1">{renderEditableText('text-[11px] font-semibold')}</div>
            <div className="flex-1 w-0 border-l-2 border-dashed" style={{ borderColor: `${stroke}99` }} />
          </div>
        );

      case 'controlLifeline':
        return (
          <div className="flex h-full w-full flex-col items-center">
            <svg className="h-11 w-11 shrink-0" viewBox="0 0 48 48" fill="none" stroke={stroke} strokeWidth="2.6">
              <circle cx="24" cy="26" r="16" fill={fill} />
              <path d="M22,10 L28,5 M22,10 L28,15" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="pb-1">{renderEditableText('text-[11px] font-semibold')}</div>
            <div className="flex-1 w-0 border-l-2 border-dashed" style={{ borderColor: `${stroke}99` }} />
          </div>
        );

      case 'entityLifeline':
        return (
          <div className="flex h-full w-full flex-col items-center">
            <svg className="h-11 w-12 shrink-0" viewBox="0 0 48 44" fill="none" stroke={stroke} strokeWidth="2.6">
              <circle cx="24" cy="20" r="15" fill={fill} />
              <line x1="6" y1="39" x2="42" y2="39" strokeLinecap="round" />
            </svg>
            <div className="pb-1">{renderEditableText('text-[11px] font-semibold')}</div>
            <div className="flex-1 w-0 border-l-2 border-dashed" style={{ borderColor: `${stroke}99` }} />
          </div>
        );

      case 'activation':
        return <div className="h-full w-full rounded-sm" style={{ backgroundColor: fill, border: `1.5px solid ${stroke}` }} />;

      case 'seqFragment':
        return (
          <div className="relative h-full w-full rounded-md" style={{ backgroundColor: fill, border: `${strokeWidth}px ${borderStyle} ${stroke}` }}>
            <div className="flex items-center gap-2">
              <span className="rounded-br-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white" style={{ backgroundColor: stroke }}>
                {node.subtitle || 'alt'}
              </span>
              <div className="pr-2 pt-0.5">{renderEditableText('text-[11px] font-mono')}</div>
            </div>
          </div>
        );

      case 'stateNode':
        return (
          <div
            className="flex h-full w-full flex-col overflow-hidden rounded-2xl"
            style={{ backgroundColor: fill, border: `${strokeWidth}px ${borderStyle} ${stroke}` }}
          >
            <div className="border-b px-3 py-1.5 text-center" style={{ borderColor: `${stroke}66`, backgroundColor: `${stroke}16` }}>
              {renderEditableText('font-semibold text-xs')}
            </div>
            {(node.attributes?.length ?? 0) > 0 && (
              <div className="flex-1 px-2.5 py-1.5 font-mono text-[10px] text-left space-y-0.5 text-[var(--tl-text-muted)]">
                {node.attributes!.map((a, i) => (
                  <div key={i} className="truncate">{a}</div>
                ))}
              </div>
            )}
          </div>
        );

      case 'dfdEntity':
        return (
          <div
            className="flex h-full w-full items-center justify-center rounded-sm p-1"
            style={{ backgroundColor: fill, border: `${strokeWidth}px solid ${stroke}` }}
          >
            <div className="flex h-full w-full items-center justify-center border px-2" style={{ borderColor: `${stroke}88` }}>
              {renderEditableText('font-medium')}
            </div>
          </div>
        );

      case 'dfdDataStore':
        return (
          <div
            className="flex h-full w-full items-center overflow-hidden"
            style={{
              backgroundColor: fill,
              borderTop: `${strokeWidth}px solid ${stroke}`,
              borderBottom: `${strokeWidth}px solid ${stroke}`,
              borderLeft: `${strokeWidth}px solid ${stroke}`,
            }}
          >
            <div
              className="flex h-full w-10 shrink-0 items-center justify-center border-r font-mono text-xs font-bold"
              style={{ borderColor: stroke, color: stroke, backgroundColor: `${stroke}16` }}
            >
              {node.subtitle || 'D1'}
            </div>
            <div className="flex-1 px-2.5 text-left">{renderEditableText('text-xs font-medium')}</div>
          </div>
        );

      case 'swimlane':
        return (
          <div
            className="flex h-full w-full flex-col overflow-hidden"
            style={{
              backgroundColor: fill,
              border: `${Math.max(1, strokeWidth)}px ${borderStyle} ${stroke}88`,
            }}
          >
            <div
              className="flex h-11 shrink-0 items-center justify-center border-b px-3 text-center"
              style={{
                borderColor: `${stroke}88`,
                backgroundColor: `${stroke}22`,
              }}
            >
              {renderEditableText('text-xs font-semibold tracking-tight text-center')}
            </div>
          </div>
        );

      case 'frame':
      case 'systemBoundary':
      case 'umlPackage':
      case 'compositeState':
      case 'archCloud':
        return (
          <div
            className={cn('flex h-full w-full flex-col', node.kind === 'compositeState' ? 'rounded-2xl' : 'rounded-xl')}
            style={{ backgroundColor: fill, border: `${strokeWidth}px ${borderStyle} ${stroke}` }}
          >
            <div
              className="flex items-center gap-1.5 border-b px-3 py-1.5"
              style={{ borderColor: `${stroke}66`, backgroundColor: `${stroke}16` }}
            >
              {node.kind === 'archCloud' && <Cloud className="h-3.5 w-3.5 shrink-0" style={{ color: stroke }} />}
              {renderEditableText('text-xs font-semibold')}
            </div>
          </div>
        );

      case 'archWeb':
      case 'archMobile':
      case 'archCdn':
      case 'archFirewall':
      case 'archGateway':
      case 'archService':
      case 'archDatabase':
      case 'archCache':
      case 'archQueue':
      case 'archStorage': {
        const ArchIcon =
          node.kind === 'archWeb'
            ? Globe
            : node.kind === 'archMobile'
              ? Smartphone
              : node.kind === 'archCdn'
                ? Radio
                : node.kind === 'archFirewall'
                  ? Shield
                  : node.kind === 'archGateway'
                    ? Network
                    : node.kind === 'archService'
                      ? Server
                      : node.kind === 'archDatabase'
                        ? Database
                        : node.kind === 'archCache'
                          ? Zap
                          : node.kind === 'archQueue'
                            ? Layers
                            : HardDrive;
        return (
          <div
            className="flex h-full w-full items-center gap-2.5 rounded-xl px-3 py-2 shadow-sm"
            style={{ backgroundColor: fill, border: `${strokeWidth}px ${borderStyle} ${stroke}` }}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${stroke}22`, color: stroke }}>
              <ArchIcon className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1 text-left">
              {renderEditableText('block truncate text-xs font-semibold')}
              {node.subtitle && (
                <div className="truncate font-mono text-[10px] text-[var(--tl-text-muted)]">{node.subtitle}</div>
              )}
            </div>
          </div>
        );
      }

      case 'codeBlock':
        return (
          <div
            className="flex h-full w-full flex-col overflow-hidden rounded-xl shadow-sm"
            style={{
              backgroundColor: 'var(--tl-bg-elevated)',
              border: `${strokeWidth}px ${borderStyle} ${stroke}`,
            }}
          >
            <div
              className="flex items-center justify-between border-b px-2.5 py-1 text-[10px] font-mono text-[var(--tl-text-muted)]"
              style={{ borderColor: `${stroke}55`, backgroundColor: `${stroke}15` }}
            >
              <span className="inline-flex items-center gap-1 uppercase font-semibold">
                <Code2 className="h-3 w-3" style={{ color: stroke }} />
                {node.codeLanguage ?? 'mermaid'}
              </span>
              <span className="opacity-75">Double-click to edit</span>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-hidden p-2">
              {node.renderedSvg ? (
                <div
                  className="h-full w-full flex items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full"
                  dangerouslySetInnerHTML={{ __html: node.renderedSvg }}
                />
              ) : (
                <pre className="max-h-full w-full overflow-auto font-mono text-[10px] text-[var(--tl-text-muted)]">
                  {node.codeSource || node.label}
                </pre>
              )}
            </div>
          </div>
        );

      case 'text':
        return <div className="flex h-full w-full items-center justify-center px-2">{renderEditableText()}</div>;

      case 'stickyNote':
        return (
          <div className="flex h-full w-full flex-col rounded-lg p-3 shadow-md" style={{ backgroundColor: fill, border: `${strokeWidth}px solid ${stroke}` }}>
            <div className="flex-1 overflow-hidden">{renderEditableText('text-left text-xs')}</div>
          </div>
        );

      case 'ellipse':
      case 'useCase':
      case 'terminator':
      case 'connector':
        return (
          <div
            className="flex h-full w-full items-center justify-center px-3 py-2"
            style={{
              backgroundColor: fill,
              border: `${strokeWidth}px ${borderStyle} ${stroke}`,
              borderRadius: '9999px',
            }}
          >
            {renderEditableText()}
          </div>
        );

      default:
        return (
          <div
            className="flex h-full w-full items-center justify-center px-3 py-2"
            style={{
              backgroundColor: fill,
              border: `${strokeWidth}px ${borderStyle} ${stroke}`,
              borderRadius:
                st.borderRadius !== undefined
                  ? `${st.borderRadius}px`
                  : node.kind === 'roundedRect' || node.kind === 'activityAction'
                    ? '12px'
                    : '4px',
            }}
          >
            {renderEditableText()}
          </div>
        );
    }
  };

  return (
    <div
      className={cn(
        'group relative h-full w-full transition-shadow',
        selected && 'ring-2 ring-[var(--tl-accent)] ring-offset-1 ring-offset-transparent rounded-lg',
      )}
      style={{ opacity: st.opacity ?? 1 }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        startEdit();
      }}
    >
      <NodeResizer
        isVisible={Boolean(selected && !isReadOnly && !node.locked)}
        minWidth={node.kind === 'activation' ? 12 : 28}
        minHeight={node.kind === 'activityFork' ? 10 : 28}
        lineClassName="!border-[var(--tl-accent)]"
        handleClassName="!h-2.5 !w-2.5 !rounded-sm !border !border-white !bg-[var(--tl-accent)]"
      />

      {!isReadOnly && <FourHandles />}

      {node.locked && selected && (
        <span className="absolute -right-2 -top-2 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-black shadow" title="Locked">
          <Lock className="h-3 w-3" />
        </span>
      )}

      {renderBody()}
    </div>
  );
}
