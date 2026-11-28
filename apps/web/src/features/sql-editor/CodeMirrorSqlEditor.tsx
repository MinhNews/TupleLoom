import { autocompletion } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { PostgreSQL, SQLite, StandardSQL, sql as sqlLang } from '@codemirror/lang-sql';
import { HighlightStyle, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { EngineType, SchemaModel } from '@tupleloom/shared';
import { useEffect, useMemo, useRef } from 'react';
import { useSettingsStore } from '@/stores/useSettingsStore';

interface CodeMirrorSqlEditorProps {
  value: string;
  onChange: (value: string) => void;
  onExecute: (sqlToRun: string) => void;
  onSave?: () => void;
  engine: EngineType;
  schema: SchemaModel;
}

const tupleLoomHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--tl-accent-text)', fontWeight: '600' },
  { tag: tags.operatorKeyword, color: 'var(--tl-accent-text)', fontWeight: '600' },
  { tag: tags.string, color: '#34d399' },
  { tag: tags.number, color: '#fbbf24' },
  { tag: tags.bool, color: '#fbbf24' },
  { tag: tags.null, color: '#f472b6', fontStyle: 'italic' },
  { tag: tags.comment, color: 'var(--tl-text-subtle)', fontStyle: 'italic' },
  { tag: tags.lineComment, color: 'var(--tl-text-subtle)', fontStyle: 'italic' },
  { tag: tags.blockComment, color: 'var(--tl-text-subtle)', fontStyle: 'italic' },
  { tag: tags.typeName, color: '#38bdf8' },
  { tag: tags.standard(tags.name), color: '#38bdf8' },
  { tag: tags.punctuation, color: 'var(--tl-text-muted)' },
  { tag: tags.operator, color: 'var(--tl-text-muted)' },
]);

export function CodeMirrorSqlEditor({
  value,
  onChange,
  onExecute,
  onSave,
  engine,
  schema,
}: CodeMirrorSqlEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onExecuteRef = useRef(onExecute);
  const onSaveRef = useRef(onSave);
  const isExternalSyncRef = useRef(false);

  onChangeRef.current = onChange;
  onExecuteRef.current = onExecute;
  onSaveRef.current = onSave;

  const editorSettings = useSettingsStore((s) => s.settings.editor);

  // Compartments for zero-flicker live reconfiguration
  const compartments = useMemo(
    () => ({
      language: new Compartment(),
      theme: new Compartment(),
      lineNumbers: new Compartment(),
      wordWrap: new Compartment(),
      tabSize: new Compartment(),
    }),
    [],
  );

  // Build CodeMirror SQL autocomplete map: { tableName: [col1, col2, ...] }
  const sqlSchemaMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const table of schema.tables) {
      map[table.name] = table.columns.map((c) => c.name);
    }
    return map;
  }, [schema.tables]);

  const buildThemeExtension = (fontFamily: string, fontSize: number) =>
    EditorView.theme({
      '&': {
        height: '100%',
        backgroundColor: 'var(--tl-bg)',
        color: 'var(--tl-text)',
        fontSize: `${fontSize}px`,
        fontFamily:
          fontFamily === 'monospace'
            ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
            : `"${fontFamily}", ui-monospace, SFMono-Regular, Menlo, monospace`,
      },
      '.cm-scroller': {
        overflow: 'auto',
        fontFamily: 'inherit',
        lineHeight: '1.6',
      },
      '.cm-content': {
        padding: '12px 0',
        caretColor: 'var(--tl-accent)',
      },
      '.cm-gutters': {
        backgroundColor: 'var(--tl-bg-panel)',
        color: 'var(--tl-text-subtle)',
        borderRight: '1px solid var(--tl-border)',
        userSelect: 'none',
        fontVariantNumeric: 'tabular-nums',
      },
      '.cm-activeLine': {
        backgroundColor: 'var(--tl-bg-hover)',
      },
      '.cm-activeLineGutter': {
        backgroundColor: 'var(--tl-bg-active)',
        color: 'var(--tl-text)',
      },
      '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
        backgroundColor: 'var(--tl-accent-soft) !important',
      },
      '.cm-cursor': {
        borderLeftColor: 'var(--tl-accent)',
        borderLeftWidth: '2px',
      },
      '.cm-tooltip': {
        backgroundColor: 'var(--tl-bg-elevated)',
        border: '1px solid var(--tl-border-strong)',
        borderRadius: '8px',
        boxShadow: 'var(--tl-shadow)',
        color: 'var(--tl-text)',
      },
      '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
        backgroundColor: 'var(--tl-accent-soft)',
        color: 'var(--tl-accent-text)',
      },
    });

  const buildLanguageExtension = (eng: EngineType, schemaMap: Record<string, string[]>) => {
    const dialect = eng === 'postgresql' ? PostgreSQL : eng === 'sqlite' ? SQLite : StandardSQL;
    return sqlLang({
      dialect,
      schema: schemaMap,
      upperCaseKeywords: true,
    });
  };

  // Mount CodeMirror once
  useEffect(() => {
    if (!containerRef.current) return;

    const runShortcutKeymap = keymap.of([
      {
        key: 'Mod-Enter',
        run: (view) => {
          const sel = view.state.selection.main;
          const selectedText = sel.empty
            ? view.state.doc.toString()
            : view.state.sliceDoc(sel.from, sel.to);
          onExecuteRef.current(selectedText);
          return true;
        },
      },
      {
        key: 'Mod-s',
        run: () => {
          onSaveRef.current?.();
          return true;
        },
      },
    ]);

    const state = EditorState.create({
      doc: value,
      extensions: [
        runShortcutKeymap,
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
        history(),
        drawSelection(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        autocompletion({ activateOnTyping: true }),
        syntaxHighlighting(tupleLoomHighlight),
        compartments.language.of(buildLanguageExtension(engine, sqlSchemaMap)),
        compartments.theme.of(
          buildThemeExtension(editorSettings.fontFamily, editorSettings.fontSize),
        ),
        compartments.lineNumbers.of(editorSettings.lineNumbers ? lineNumbers() : []),
        compartments.wordWrap.of(editorSettings.wordWrap ? EditorView.lineWrapping : []),
        compartments.tabSize.of([
          EditorState.tabSize.of(editorSettings.tabSize),
          indentUnit.of(' '.repeat(editorSettings.tabSize)),
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !isExternalSyncRef.current) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Intentionally mount once; dynamic updates use compartments below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external SQL text changes (e.g., picking a Saved Query, History item, or Format SQL)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      isExternalSyncRef.current = true;
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
      isExternalSyncRef.current = false;
    }
  }, [value]);

  // Reconfigure dialect & live schema autocomplete when engine or tables change
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: compartments.language.reconfigure(buildLanguageExtension(engine, sqlSchemaMap)),
    });
  }, [compartments.language, engine, sqlSchemaMap]);

  // Reconfigure visual editor settings live from Settings Center
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: [
        compartments.theme.reconfigure(
          buildThemeExtension(editorSettings.fontFamily, editorSettings.fontSize),
        ),
        compartments.lineNumbers.reconfigure(editorSettings.lineNumbers ? lineNumbers() : []),
        compartments.wordWrap.reconfigure(editorSettings.wordWrap ? EditorView.lineWrapping : []),
        compartments.tabSize.reconfigure([
          EditorState.tabSize.of(editorSettings.tabSize),
          indentUnit.of(' '.repeat(editorSettings.tabSize)),
        ]),
      ],
    });
  }, [compartments, editorSettings]);

  return <div ref={containerRef} className="h-full w-full overflow-hidden" />;
}
