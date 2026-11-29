import type { DiagramEdgeDef, DiagramNodeDef } from '@tupleloom/shared';
import { Code2, Layers, Loader2, Play, Shapes } from 'lucide-react';
import mermaid from 'mermaid';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { apiClient } from '@/services/apiClient';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';
import { parseCodeToEditableShapes } from './codeToShapes';

const MERMAID_SNIPPETS: { label: string; code: string }[] = [
  {
    label: 'Flowchart',
    code: `flowchart LR
  A([Start]) --> B[Validate Request]
  B --> C{Authorized?}
  C -->|Yes| D[(Query Database)]
  C -->|No| E[Return 401]
  D --> F([Send Response])`,
  },
  {
    label: 'Sequence',
    code: `sequenceDiagram
  actor User
  participant Web as Web App
  participant API as Fastify API
  participant DB as PostgreSQL
  User->>Web: Click Sign In
  Web->>API: POST /api/auth/login
  API->>DB: SELECT user BY email
  DB-->>API: User record
  API-->>Web: JWT + Refresh Cookie
  Web-->>User: Open Dashboard`,
  },
  {
    label: 'Class',
    code: `classDiagram
  class User {
    +UUID id
    +String email
    +login() bool
  }
  class Order {
    +UUID id
    +Decimal total
    +checkout() void
  }
  User "1" --> "*" Order : places`,
  },
  {
    label: 'State',
    code: `stateDiagram-v2
  [*] --> Pending
  Pending --> Paid : Payment Success
  Paid --> Shipping : Pack Order
  Shipping --> Delivered
  Pending --> Cancelled : Timeout`,
  },
];

const PLANTUML_SNIPPETS: { label: string; code: string }[] = [
  {
    label: 'Use Case',
    code: `@startuml
left to right direction
actor Customer as c
actor Admin as a
rectangle "Online Store" {
  usecase "Browse Catalog" as UC1
  usecase "Checkout Order" as UC2
  usecase "Manage Products" as UC3
}
c --> UC1
c --> UC2
a --> UC3
@enduml`,
  },
  {
    label: 'Sequence',
    code: `@startuml
actor Client
participant "API Gateway" as GW
database "PostgreSQL" as DB
Client -> GW : POST /orders
GW -> DB : INSERT order
DB --> GW : 201 Created
GW --> Client : Order JSON
@enduml`,
  },
  {
    label: 'Activity',
    code: `@startuml
start
:Receive Order;
if (In Stock?) then (yes)
  :Charge Payment;
  :Ship Package;
else (no)
  :Notify Out of Stock;
endif
stop
@enduml`,
  },
];

interface CodeDiagramModalProps {
  open: boolean;
  onClose: () => void;
  editingNode?: DiagramNodeDef | null;
  onInsertSvgBlock: (payload: {
    language: 'mermaid' | 'plantuml';
    code: string;
    svg: string;
    editingNodeId?: string;
  }) => void;
  onInsertEditableShapes: (nodes: DiagramNodeDef[], edges: DiagramEdgeDef[]) => void;
}

export function CodeDiagramModal({
  open,
  onClose,
  editingNode,
  onInsertSvgBlock,
  onInsertEditableShapes,
}: CodeDiagramModalProps) {
  const settings = useSettingsStore((s) => s.settings);
  const pushToast = useUiStore((s) => s.pushToast);
  const lang = settings.general.language;

  const [codeLang, setCodeLang] = useState<'mermaid' | 'plantuml'>('mermaid');
  const [code, setCode] = useState(MERMAID_SNIPPETS[0]!.code);
  const [previewSvg, setPreviewSvg] = useState<string>('');
  const [rendering, setRendering] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingNode && editingNode.kind === 'codeBlock') {
      setCodeLang(editingNode.codeLanguage ?? 'mermaid');
      setCode(editingNode.codeSource ?? MERMAID_SNIPPETS[0]!.code);
      setPreviewSvg(editingNode.renderedSvg ?? '');
      setErrorMsg(null);
    }
  }, [editingNode, open]);

  const renderPreview = useCallback(
    async (targetLang: 'mermaid' | 'plantuml', source: string): Promise<string | null> => {
      const trimmed = source.trim();
      if (!trimmed) {
        setPreviewSvg('');
        setErrorMsg(null);
        return null;
      }
      setRendering(true);
      setErrorMsg(null);
      try {
        if (targetLang === 'mermaid') {
          mermaid.initialize({
            startOnLoad: false,
            theme: settings.general.theme === 'light' ? 'default' : 'dark',
            securityLevel: 'strict',
          });
          const renderId = `tl_mmd_${Date.now().toString(36)}`;
          const { svg } = await mermaid.render(renderId, trimmed);
          setPreviewSvg(svg);
          return svg;
        } else {
          const { svg } = await apiClient.renderPlantUml(
            trimmed,
            settings.ai.plantUmlServerUrl,
          );
          setPreviewSvg(svg);
          return svg;
        }
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
        return null;
      } finally {
        setRendering(false);
      }
    },
    [settings.ai.plantUmlServerUrl, settings.general.theme],
  );

  useEffect(() => {
    if (!open || codeLang !== 'mermaid') return;
    const timer = window.setTimeout(() => {
      void renderPreview('mermaid', code);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [code, codeLang, open, renderPreview]);

  const handleInsertSvg = async () => {
    const svg = previewSvg || (await renderPreview(codeLang, code));
    if (!svg) return;
    onInsertSvgBlock({
      language: codeLang,
      code,
      svg,
      editingNodeId: editingNode?.id,
    });
    pushToast(
      lang === 'vi'
        ? `Đã chèn sơ đồ ${codeLang.toUpperCase()} lên bảng vẽ.`
        : `Inserted ${codeLang.toUpperCase()} diagram onto canvas.`,
      'success',
    );
    onClose();
  };

  const handleInsertShapes = () => {
    const graph = parseCodeToEditableShapes(codeLang, code);
    if (graph.nodes.length === 0) {
      pushToast(
        lang === 'vi'
          ? 'Không nhận diện được khối rời từ đoạn mã này — hãy dùng nút "Chèn sơ đồ trực tiếp".'
          : 'Could not extract discrete shapes — use "Insert Rendered Diagram" instead.',
        'warning',
      );
      return;
    }
    onInsertEditableShapes(graph.nodes, graph.edges);
    pushToast(
      lang === 'vi'
        ? `Đã tạo ${graph.nodes.length} khối kéo thả từ mã ${codeLang.toUpperCase()}.`
        : `Created ${graph.nodes.length} editable shapes from ${codeLang.toUpperCase()}.`,
      'success',
    );
    onClose();
  };

  const snippets = codeLang === 'mermaid' ? MERMAID_SNIPPETS : PLANTUML_SNIPPETS;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={lang === 'vi' ? 'Vẽ sơ đồ bằng Mermaid / PlantUML' : 'Draw with Mermaid / PlantUML'}
      subtitle={
        lang === 'vi'
          ? 'Dán mã Mermaid (chạy offline) hoặc PlantUML để chèn trực tiếp lên giữa bảng vẽ.'
          : 'Paste Mermaid (runs offline) or PlantUML code to render directly onto the canvas.'
      }
      maxWidthClass="max-w-4xl"
    >
      <div className="flex flex-col gap-3 p-4 overflow-y-auto">
        {/* Language tabs + quick snippets */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-0.5">
            {(['mermaid', 'plantuml'] as const).map((lg) => (
              <button
                key={lg}
                type="button"
                onClick={() => {
                  setCodeLang(lg);
                  setErrorMsg(null);
                  if (!editingNode) {
                    const nextCode =
                      lg === 'mermaid' ? MERMAID_SNIPPETS[0]!.code : PLANTUML_SNIPPETS[0]!.code;
                    setCode(nextCode);
                    setPreviewSvg('');
                  }
                }}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-semibold cursor-pointer',
                  codeLang === lg
                    ? 'bg-[var(--tl-accent)] text-white'
                    : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
                )}
              >
                {lg === 'mermaid' ? 'Mermaid (Offline)' : 'PlantUML'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {snippets.map((sn) => (
              <button
                key={sn.label}
                type="button"
                onClick={() => {
                  setCode(sn.code);
                  if (codeLang === 'plantuml') void renderPreview('plantuml', sn.code);
                }}
                className="rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-2 py-1 text-[11px] text-[var(--tl-text-muted)] hover:border-[var(--tl-accent)] hover:text-[var(--tl-text)] cursor-pointer"
              >
                {sn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Split Editor + Live Preview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 h-[340px]">
          <div className="flex flex-col overflow-hidden rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg)]">
            <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3 py-1.5 text-[11px] font-mono text-[var(--tl-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Code2 className="h-3.5 w-3.5 text-cyan-400" />
                {codeLang.toUpperCase()}
              </span>
              {codeLang === 'plantuml' && (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => void renderPreview('plantuml', code)}
                  disabled={rendering}
                >
                  <Play className="h-3 w-3" />
                  <span>{lang === 'vi' ? 'Xem trước' : 'Render'}</span>
                </Button>
              )}
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className="flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-relaxed text-[var(--tl-text)] focus:outline-none"
            />
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg)] tl-canvas-dots">
            <div className="flex items-center justify-between border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-1.5 text-[11px] text-[var(--tl-text-muted)]">
              <span>{lang === 'vi' ? 'Xem trước trực tiếp' : 'Live Preview'}</span>
              {rendering && <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--tl-accent-text)]" />}
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto p-3">
              {errorMsg ? (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 max-w-full break-words">
                  {errorMsg}
                </div>
              ) : previewSvg ? (
                <div
                  className="max-h-full max-w-full [&>svg]:max-h-[280px] [&>svg]:max-w-full"
                  dangerouslySetInnerHTML={{ __html: previewSvg }}
                />
              ) : (
                <span className="text-xs text-[var(--tl-text-subtle)]">
                  {codeLang === 'plantuml'
                    ? lang === 'vi'
                      ? 'Bấm "Xem trước" để render PlantUML'
                      : 'Click "Render" to preview PlantUML'
                    : lang === 'vi'
                      ? 'Nhập mã Mermaid để xem trước...'
                      : 'Type Mermaid code to preview...'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--tl-border)] pt-3">
          {!editingNode && (
            <Button variant="secondary" size="sm" onClick={handleInsertShapes}>
              <Shapes className="h-3.5 w-3.5 text-violet-400" />
              <span>
                {lang === 'vi' ? 'Chuyển thành khối kéo thả' : 'Convert to Editable Shapes'}
              </span>
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => void handleInsertSvg()} disabled={rendering}>
            <Layers className="h-3.5 w-3.5" />
            <span>
              {editingNode
                ? lang === 'vi'
                  ? 'Cập nhật khối sơ đồ'
                  : 'Update Diagram Block'
                : lang === 'vi'
                  ? 'Chèn sơ đồ lên Canvas'
                  : 'Insert Diagram to Canvas'}
            </span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
