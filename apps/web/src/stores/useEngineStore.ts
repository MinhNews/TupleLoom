import type { EngineType, SchemaModel } from '@tupleloom/shared';
import { create } from 'zustand';
import type { ParsedExplainReport } from '@/core/analyzer/explainParser';
import type {
  ConsoleLogEntry,
  EngineStatus,
  QueryExecutionReport,
} from '@/core/types/engine';
import { engineManager } from '@/engines/EngineManager';

interface EngineState {
  status: EngineStatus;
  statusEngine: EngineType | null;
  versionByEngine: Partial<Record<EngineType, string>>;
  syncedEngines: Partial<Record<EngineType, boolean>>;
  syncedProjectByEngine: Partial<Record<EngineType, string>>;
  dataVersion: number;
  lastReport: QueryExecutionReport | null;
  lastExplain: ParsedExplainReport | null;
  selectedResultIndex: number;
  logs: ConsoleLogEntry[];
  appendLog: (entry: Omit<ConsoleLogEntry, 'id' | 'timestamp'>) => void;
  clearLogs: () => void;
  bumpDataVersion: () => void;
  setSelectedResultIndex: (index: number) => void;
  resetForProjectSwitch: () => void;
  bootstrapEngine: (schema: SchemaModel) => Promise<void>;
  syncSchema: (
    schema: SchemaModel,
    options?: { dropExisting?: boolean; seedDemo?: boolean },
  ) => Promise<{ ok: boolean; error?: string }>;
  seedDatabase: (
    schema: SchemaModel,
    insertStatements: string[],
    options?: { recreateTables?: boolean },
  ) => Promise<{ totalDurationMs: number; error?: string }>;
  runSql: (engine: EngineType, sql: string, timeoutMs?: number) => Promise<QueryExecutionReport>;
  runExplain: (engine: EngineType, sql: string) => Promise<ParsedExplainReport | null>;
  resetDatabase: (schema: SchemaModel) => Promise<{ ok: boolean; error?: string }>;
}

const LAST_ENGINE_PROJECT_PREFIX = 'tupleloom-engine-project-v1:';

function readPersistedEngineProject(engine: EngineType): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(`${LAST_ENGINE_PROJECT_PREFIX}${engine}`);
  } catch {
    return null;
  }
}

function writePersistedEngineProject(engine: EngineType, projectId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${LAST_ENGINE_PROJECT_PREFIX}${engine}`, projectId);
  } catch {
    // Ignore storage quota/private mode errors
  }
}

function makeLog(entry: Omit<ConsoleLogEntry, 'id' | 'timestamp'>): ConsoleLogEntry {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return {
    ...entry,
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: `${hh}:${mm}:${ss}`,
  };
}

const bootstrapInFlight = new Map<EngineType, Promise<void>>();

export const useEngineStore = create<EngineState>((set, get) => ({
  status: 'idle',
  statusEngine: null,
  versionByEngine: {},
  syncedEngines: {},
  syncedProjectByEngine: {},
  dataVersion: 0,
  lastReport: null,
  lastExplain: null,
  selectedResultIndex: 0,
  logs: [
    makeLog({
      level: 'info',
      source: 'engine',
      message: 'TupleLoom Multi-Engine Runtime ready (PostgreSQL · SQLite · DuckDB WASM).',
    }),
  ],

  appendLog: (entry) =>
    set((state) => ({
      logs: [...state.logs.slice(-99), makeLog(entry)],
    })),

  clearLogs: () => set({ logs: [] }),

  bumpDataVersion: () => set((state) => ({ dataVersion: state.dataVersion + 1 })),

  setSelectedResultIndex: (index) => set({ selectedResultIndex: index }),

  resetForProjectSwitch: () =>
    set({
      status: 'idle',
      statusEngine: null,
      lastReport: null,
      lastExplain: null,
      selectedResultIndex: 0,
    }),

  bootstrapEngine: async (schema) => {
    const engine = schema.engine;
    const state = get();
    if (
      state.syncedProjectByEngine[engine] === schema.id &&
      state.versionByEngine[engine]
    ) {
      set({ status: 'ready', statusEngine: engine });
      return;
    }

    // Deduplicate concurrent calls (e.g. React 19 StrictMode double-mount effects)
    const pending = bootstrapInFlight.get(engine);
    if (pending) {
      await pending;
      if (get().syncedProjectByEngine[engine] === schema.id) {
        return;
      }
    }

    const task = (async () => {
      set({ status: 'initializing', statusEngine: engine });
      get().appendLog({
        level: 'info',
        source: 'engine',
        message: `Initializing ${engine.toUpperCase()} WebAssembly runtime...`,
      });

      try {
        const info = await engineManager.ensureInitialized(engine);
        set((s) => ({
          versionByEngine: { ...s.versionByEngine, [engine]: info.version },
        }));
        get().appendLog({
          level: 'success',
          source: 'engine',
          message: `${info.version} initialized`,
          durationMs: info.initTimeMs,
        });

        const prevProjectId =
          get().syncedProjectByEngine[engine] ?? readPersistedEngineProject(engine);
        const switchedProject = Boolean(prevProjectId && prevProjectId !== schema.id);

        if (switchedProject) {
          // Wipe previous project's tables so cross-project schemas/rows never leak
          await engineManager.reset(engine);
        }

        const syncInfo = await engineManager.syncSchema(schema, {
          dropExisting: false,
          seedStarterDemo: schema.id === 'ws_ecommerce_starter',
        });
        writePersistedEngineProject(engine, schema.id);
        set((s) => ({
          status: 'ready',
          statusEngine: engine,
          dataVersion: s.dataVersion + 1,
          syncedEngines: { ...s.syncedEngines, [engine]: true },
          syncedProjectByEngine: { ...s.syncedProjectByEngine, [engine]: schema.id },
        }));
        get().appendLog({
          level: 'success',
          source: 'schema',
          message: `Synced "${schema.name}" (${syncInfo.statementsExecuted} statements applied)`,
          durationMs: syncInfo.durationMs,
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        set({ status: 'error', statusEngine: engine });
        get().appendLog({
          level: 'error',
          source: 'engine',
          message: `Failed to initialize ${engine}: ${msg}`,
        });
      } finally {
        bootstrapInFlight.delete(engine);
      }
    })();

    bootstrapInFlight.set(engine, task);
    return task;
  },

  syncSchema: async (schema, options = { dropExisting: true, seedDemo: true }) => {
    const engine = schema.engine;
    set({ status: 'executing', statusEngine: engine });
    try {
      await engineManager.ensureInitialized(engine);
      const res = await engineManager.syncSchema(schema, {
        dropExisting: options.dropExisting ?? true,
        seedStarterDemo: options.seedDemo ?? false,
      });
      writePersistedEngineProject(engine, schema.id);
      set((s) => ({
        status: 'ready',
        statusEngine: engine,
        dataVersion: s.dataVersion + 1,
        syncedEngines: { ...s.syncedEngines, [engine]: true },
        syncedProjectByEngine: { ...s.syncedProjectByEngine, [engine]: schema.id },
      }));
      get().appendLog({
        level: 'success',
        source: 'schema',
        message: `Schema synced to ${engine.toUpperCase()} (${res.statementsExecuted} statements)`,
        durationMs: res.durationMs,
      });
      return { ok: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ status: 'error', statusEngine: engine });
      get().appendLog({
        level: 'error',
        source: 'schema',
        message: `Schema sync failed: ${msg}`,
      });
      return { ok: false, error: msg };
    }
  },

  seedDatabase: async (schema, insertStatements, options = { recreateTables: true }) => {
    const engine = schema.engine;
    set({ status: 'executing', statusEngine: engine });
    const start = performance.now();
    try {
      await engineManager.ensureInitialized(engine);
      if (options.recreateTables) {
        await engineManager.syncSchema(schema, { dropExisting: true, seedStarterDemo: false });
      } else if (get().syncedProjectByEngine[engine] !== schema.id) {
        await engineManager.syncSchema(schema, { dropExisting: false, seedStarterDemo: false });
      }
      const script = insertStatements.join('\n');
      const report = await engineManager.executeScript(engine, script, 60000);
      const totalDurationMs = Number((performance.now() - start).toFixed(1));

      if (report.error) {
        set((s) => ({
          status: 'error',
          statusEngine: engine,
          dataVersion: options.recreateTables ? s.dataVersion + 1 : s.dataVersion,
        }));
        get().appendLog({
          level: 'error',
          source: 'schema',
          message: `Seed failed on ${engine.toUpperCase()}: ${report.error}`,
          durationMs: totalDurationMs,
        });
        return { totalDurationMs, error: report.error };
      }

      // Immediately flush SQLite/DuckDB snapshot to IndexedDB before reporting success
      await engineManager.flushPersistence(engine);
      writePersistedEngineProject(engine, schema.id);

      set((s) => ({
        status: 'ready',
        statusEngine: engine,
        dataVersion: s.dataVersion + 1,
        syncedEngines: { ...s.syncedEngines, [engine]: true },
        syncedProjectByEngine: { ...s.syncedProjectByEngine, [engine]: schema.id },
      }));
      get().appendLog({
        level: 'success',
        source: 'schema',
        message: `Seeded ${engine.toUpperCase()} cleanly (${insertStatements.length} batch INSERTs)`,
        durationMs: totalDurationMs,
      });
      return { totalDurationMs };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const totalDurationMs = Number((performance.now() - start).toFixed(1));
      set((s) => ({
        status: 'error',
        statusEngine: engine,
        dataVersion: options.recreateTables ? s.dataVersion + 1 : s.dataVersion,
      }));
      get().appendLog({
        level: 'error',
        source: 'schema',
        message: `Seed error: ${msg}`,
        durationMs: totalDurationMs,
      });
      return { totalDurationMs, error: msg };
    }
  },

  runSql: async (engine, sql, timeoutMs = 15000) => {
    set({ status: 'executing', statusEngine: engine });
    const report = await engineManager.executeScript(engine, sql, timeoutMs);

    // Pick the last result set that returned rows (or last statement) for immediate viewing
    let defaultIdx = Math.max(0, report.results.length - 1);
    for (let i = report.results.length - 1; i >= 0; i--) {
      if ((report.results[i]?.columns.length ?? 0) > 0) {
        defaultIdx = i;
        break;
      }
    }

    if (!report.error && /\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|REPLACE|TRUNCATE)\b/i.test(sql)) {
      await engineManager.flushPersistence(engine);
    }

    set({
      status: report.error ? 'error' : 'ready',
      statusEngine: engine,
      lastReport: report,
      selectedResultIndex: defaultIdx,
    });

    if (report.error) {
      get().appendLog({
        level: 'error',
        source: 'sql',
        message: `[${engine.toUpperCase()}] ${report.error}`,
        durationMs: report.totalDurationMs,
      });
    } else {
      const totalRows = report.results.reduce((acc, r) => acc + r.rowCount, 0);
      get().appendLog({
        level: 'success',
        source: 'sql',
        message: `[${engine.toUpperCase()}] Executed ${report.results.length} statement(s) · ${totalRows} row(s) returned`,
        durationMs: report.totalDurationMs,
      });
    }

    return report;
  },

  runExplain: async (engine, sql) => {
    set({ status: 'executing', statusEngine: engine });
    try {
      const report = await engineManager.explainQuery(engine, sql);
      set({ status: 'ready', statusEngine: engine, lastExplain: report });
      get().appendLog({
        level: report.recommendations.length > 0 ? 'warn' : 'success',
        source: 'sql',
        message: `[EXPLAIN ${engine.toUpperCase()}] Analyzed plan (${report.recommendations.length} index suggestion(s))`,
        durationMs: report.executionTimeMs,
      });
      return report;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ status: 'error', statusEngine: engine, lastExplain: null });
      get().appendLog({
        level: 'error',
        source: 'sql',
        message: `EXPLAIN failed: ${msg}`,
      });
      return null;
    }
  },

  resetDatabase: async (schema) => {
    const engine = schema.engine;
    set({ status: 'initializing', statusEngine: engine });
    try {
      await engineManager.reset(engine);
      const syncInfo = await engineManager.syncSchema(schema, {
        dropExisting: false,
        seedStarterDemo: schema.id === 'ws_ecommerce_starter',
      });
      writePersistedEngineProject(engine, schema.id);
      set((s) => ({
        status: 'ready',
        statusEngine: engine,
        dataVersion: s.dataVersion + 1,
        lastReport: null,
        lastExplain: null,
        selectedResultIndex: 0,
        syncedEngines: { ...s.syncedEngines, [engine]: true },
        syncedProjectByEngine: { ...s.syncedProjectByEngine, [engine]: schema.id },
      }));
      get().appendLog({
        level: 'warn',
        source: 'engine',
        message: `Reset ${engine.toUpperCase()} instance & re-applied schema (${syncInfo.statementsExecuted} statements)`,
        durationMs: syncInfo.durationMs,
      });
      return { ok: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ status: 'error', statusEngine: engine });
      get().appendLog({
        level: 'error',
        source: 'engine',
        message: `Reset failed: ${msg}`,
      });
      return { ok: false, error: msg };
    }
  },
}));
