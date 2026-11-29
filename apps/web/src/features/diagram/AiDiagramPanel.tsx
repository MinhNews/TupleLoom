import type { DiagramEdgeDef, DiagramNodeDef, DiagramPage } from '@tupleloom/shared';
import { Loader2, Send, Settings, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useUiStore } from '@/stores/useUiStore';
import { cn } from '@/utils/cn';
import { generateDiagramWithAi } from './aiDiagramGenerator';

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface AiDiagramPanelProps {
  open: boolean;
  onClose: () => void;
  currentPage: DiagramPage;
  onApplyShapes: (nodes: DiagramNodeDef[], edges: DiagramEdgeDef[], replace: boolean) => void;
  onInsertMermaid: (code: string) => Promise<void>;
}

const EXAMPLE_PROMPTS_VI = [
  'Vẽ kiến trúc hệ thống thương mại điện tử gồm Web, Mobile, API Gateway, Backend, PostgreSQL và Redis',
  'Vẽ lưu đồ quy trình đặt hàng và thanh toán online',
  'Vẽ Sequence Diagram đăng nhập bằng Google OAuth2',
];

const EXAMPLE_PROMPTS_EN = [
  'Draw a fullstack e-commerce architecture with Web, Mobile, API Gateway, Backend, PostgreSQL, and Redis',
  'Draw an order checkout and payment flowchart',
  'Draw a Google OAuth2 login sequence diagram',
];

export function AiDiagramPanel({
  open,
  onClose,
  currentPage,
  onApplyShapes,
  onInsertMermaid,
}: AiDiagramPanelProps) {
  const aiSettings = useSettingsStore((s) => s.settings.ai);
  const lang = useSettingsStore((s) => s.settings.general.language);
  const openModal = useUiStore((s) => s.openModal);
  const setSettingsTab = useUiStore((s) => s.setSettingsTab);
  const pushToast = useUiStore((s) => s.pushToast);

  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<'shapes' | 'mermaid'>('shapes');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>([]);

  if (!open) return null;

  const isConfigured = aiSettings.provider !== 'none' && Boolean(aiSettings.apiKey.trim());
  const examples = lang === 'vi' ? EXAMPLE_PROMPTS_VI : EXAMPLE_PROMPTS_EN;

  const handleSubmit = async (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    const text = (overrideText ?? prompt).trim();
    if (!text || loading) return;

    if (!isConfigured) {
      setSettingsTab('ai');
      openModal('settings');
      return;
    }

    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text }]);
    setPrompt('');
    setLoading(true);
    try {
      const effectiveMode =
        /sequence|tuần tự|gantt|mindmap/i.test(text) ? 'mermaid' : mode;
      const result = await generateDiagramWithAi({
        provider: aiSettings.provider,
        apiKey: aiSettings.apiKey.trim(),
        model: aiSettings.model,
        prompt: text,
        mode: effectiveMode,
        currentPage,
        language: lang,
      });

      if (result.mode === 'mermaid' && result.mermaidCode) {
        await onInsertMermaid(result.mermaidCode);
      } else if (result.nodes && result.edges) {
        onApplyShapes(result.nodes, result.edges, currentPage.nodes.length === 0);
      }

      setMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: 'assistant', text: result.summary },
      ]);
      pushToast(result.summary, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setMessages((prev) => [
        ...prev,
        { id: `err_${Date.now()}`, role: 'assistant', text: `Error: ${msg}` },
      ]);
      pushToast(msg, 'warning');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[1px] md:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="fixed inset-y-0 left-0 z-40 flex w-[88vw] max-w-[340px] flex-col border-r border-[var(--tl-border-strong)] bg-[var(--tl-bg-elevated)] shadow-2xl md:static md:z-auto md:w-80 md:shrink-0 md:shadow-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--tl-border)] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Sparkles className="h-4 w-4 text-violet-400" />
          <span>{lang === 'vi' ? 'Trợ lý AI Vẽ sơ đồ' : 'AI Diagram Assistant'}</span>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} className="h-7 w-7">
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Mode Switch */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-2 text-[11px]">
        <span className="text-[var(--tl-text-muted)]">
          {lang === 'vi' ? 'Kiểu đầu ra:' : 'Output:'}
        </span>
        <div className="flex rounded-md border border-[var(--tl-border)] bg-[var(--tl-bg)] p-0.5">
          <button
            type="button"
            onClick={() => setMode('shapes')}
            className={cn(
              'rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer',
              mode === 'shapes'
                ? 'bg-[var(--tl-accent)] text-white'
                : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
            )}
          >
            {lang === 'vi' ? 'Khối kéo thả' : 'Editable Shapes'}
          </button>
          <button
            type="button"
            onClick={() => setMode('mermaid')}
            className={cn(
              'rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer',
              mode === 'mermaid'
                ? 'bg-[var(--tl-accent)] text-white'
                : 'text-[var(--tl-text-muted)] hover:text-[var(--tl-text)]',
            )}
          >
            Mermaid SVG
          </button>
        </div>
      </div>

      {/* Messages or Onboarding */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {!isConfigured && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs space-y-2">
            <p className="font-medium text-amber-300">
              {lang === 'vi' ? 'Chưa cấu hình API Key AI' : 'AI API Key not configured'}
            </p>
            <p className="text-[11px] text-[var(--tl-text-muted)] leading-relaxed">
              {lang === 'vi'
                ? 'Nhập khóa Gemini hoặc OpenAI của riêng bạn trong Cài đặt (lưu cục bộ trên trình duyệt) để ra lệnh vẽ sơ đồ bằng AI.'
                : 'Add your own Gemini or OpenAI API key in Settings (stored locally in your browser) to generate diagrams with AI.'}
            </p>
            <Button
              variant="primary"
              size="xs"
              className="w-full justify-center"
              onClick={() => {
                setSettingsTab('ai');
                openModal('settings');
              }}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{lang === 'vi' ? 'Mở Cài đặt → Trợ lý AI' : 'Open Settings → AI'}</span>
            </Button>
          </div>
        )}

        {messages.length === 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-medium text-[var(--tl-text-muted)]">
              {lang === 'vi' ? 'Gợi ý thử nhanh:' : 'Try an example:'}
            </p>
            {examples.map((ex, i) => (
              <button
                key={i}
                type="button"
                onClick={() => void handleSubmit(undefined, ex)}
                className="w-full rounded-lg border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] p-2.5 text-left text-[11px] text-[var(--tl-text-muted)] hover:border-[var(--tl-accent)] hover:text-[var(--tl-text)] cursor-pointer transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={cn(
              'rounded-xl px-3 py-2 text-xs leading-relaxed',
              m.role === 'user'
                ? 'ml-6 bg-[var(--tl-accent-soft)] text-[var(--tl-text)] border border-[var(--tl-accent)]/30'
                : 'mr-4 bg-[var(--tl-bg-panel)] text-[var(--tl-text-muted)] border border-[var(--tl-border)]',
            )}
          >
            {m.text}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--tl-border)] bg-[var(--tl-bg-panel)] px-3 py-2 text-xs text-[var(--tl-text-muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" />
            <span>{lang === 'vi' ? 'AI đang thiết kế sơ đồ...' : 'Generating diagram...'}</span>
          </div>
        )}
      </div>

      {/* Prompt Input */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="border-t border-[var(--tl-border)] p-2.5 space-y-2"
      >
        <div className="flex items-end gap-1.5">
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder={
              lang === 'vi'
                ? 'Mô tả sơ đồ cần vẽ hoặc yêu cầu chỉnh sửa...'
                : 'Describe a diagram or follow-up edit...'
            }
            className="flex-1 resize-none rounded-lg border border-[var(--tl-border-strong)] bg-[var(--tl-bg)] px-2.5 py-2 text-xs focus:border-[var(--tl-accent)] focus:outline-none"
          />
          <Button
            type="submit"
            variant="primary"
            size="icon"
            disabled={loading || !prompt.trim()}
            className="h-9 w-9 shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
          </Button>
        </div>
      </form>
    </aside>
    </>
  );
}
