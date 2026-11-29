import { useTranslation } from 'react-i18next';
import { Kbd } from '@/components/ui/Kbd';
import { Modal } from '@/components/ui/Modal';
import { useSchemaStore } from '@/stores/useSchemaStore';
import { useUiStore } from '@/stores/useUiStore';

export function ShortcutsModal() {
  const { t } = useTranslation();
  const activeModal = useUiStore((s) => s.activeModal);
  const closeModal = useUiStore((s) => s.closeModal);
  const isDiagram = useSchemaStore((s) => s.schema.projectType === 'diagram');

  const rows = isDiagram
    ? [
        { label: t('shortcuts.items.undo'), keys: ['Ctrl', 'Z'] },
        { label: t('shortcuts.items.redo'), keys: ['Ctrl', 'Shift', 'Z'] },
        { label: 'Duplicate selected shapes', keys: ['Ctrl', 'D'] },
        { label: 'Delete selected shapes / connectors', keys: ['Del'] },
        { label: 'Multi-select shapes', keys: ['Shift', 'Click'] },
        { label: t('shortcuts.items.settings'), keys: ['Ctrl', ','] },
        { label: t('shortcuts.items.shortcutsHelp'), keys: ['?'] },
      ]
    : [
        { label: t('shortcuts.items.commandPalette'), keys: ['Ctrl', 'K'] },
        { label: t('shortcuts.items.settings'), keys: ['Ctrl', ','] },
        { label: t('shortcuts.items.undo'), keys: ['Ctrl', 'Z'] },
        { label: t('shortcuts.items.redo'), keys: ['Ctrl', 'Shift', 'Z'] },
        { label: t('shortcuts.items.toggleSidebar'), keys: ['Ctrl', 'B'] },
        { label: t('shortcuts.items.toggleBottom'), keys: ['Ctrl', 'J'] },
        { label: t('shortcuts.items.runQuery'), keys: ['Ctrl', 'Enter'] },
        { label: t('settings.editor.autoFormat'), keys: ['Ctrl', 'S'] },
        { label: t('shortcuts.items.shortcutsHelp'), keys: ['?'] },
      ];

  return (
    <Modal
      open={activeModal === 'shortcuts'}
      onClose={closeModal}
      title={t('shortcuts.title')}
      subtitle={t('shortcuts.subtitle')}
      instant
      maxWidthClass="max-w-md"
    >
      <div className="divide-y divide-[var(--tl-border)] px-5 py-2">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between py-2.5 text-xs">
            <span className="text-[var(--tl-text-muted)]">{row.label}</span>
            <div className="flex items-center gap-1">
              {row.keys.map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
