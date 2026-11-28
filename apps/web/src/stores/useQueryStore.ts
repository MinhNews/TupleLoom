import type { EngineType, SavedQuery } from '@tupleloom/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface QueryHistoryEntry {
  id: string;
  sql: string;
  engine: EngineType;
  durationMs: number;
  rowCount: number;
  status: 'success' | 'error';
  error?: string;
  executedAt: string;
}

const DEFAULT_PLAYGROUND_SQL = `-- Revenue by customer across completed & active orders
SELECT
  u.full_name,
  u.email,
  COUNT(o.id) AS total_orders,
  SUM(o.total_amount) AS lifetime_spend
FROM users u
LEFT JOIN orders o ON o.user_id = u.id
GROUP BY u.id, u.full_name, u.email
ORDER BY lifetime_spend DESC;`;

const STARTER_SAVED_QUERIES: SavedQuery[] = [
  {
    id: 'sq_customer_revenue',
    name: 'Customer Lifetime Spend',
    folder: 'Analytics',
    sql: DEFAULT_PLAYGROUND_SQL,
    createdAt: '2026-11-27T00:00:00.000Z',
    updatedAt: '2026-11-27T00:00:00.000Z',
  },
  {
    id: 'sq_top_products',
    name: 'Top Selling Products',
    folder: 'Analytics',
    sql: `SELECT
  c.name AS category,
  p.name AS product,
  p.price,
  COALESCE(SUM(oi.quantity), 0) AS units_sold,
  COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS gross_revenue
FROM products p
JOIN categories c ON c.id = p.category_id
LEFT JOIN order_items oi ON oi.product_id = p.id
GROUP BY c.name, p.id, p.name, p.price
ORDER BY gross_revenue DESC;`,
    createdAt: '2026-11-27T00:00:00.000Z',
    updatedAt: '2026-11-27T00:00:00.000Z',
  },
  {
    id: 'sq_order_breakdown',
    name: 'Order Line-Item Detail',
    folder: 'Operations',
    sql: `SELECT
  o.id AS order_id,
  u.full_name AS customer,
  o.status,
  p.name AS product,
  oi.quantity,
  oi.unit_price
FROM orders o
JOIN users u ON u.id = o.user_id
JOIN order_items oi ON oi.order_id = o.id
JOIN products p ON p.id = oi.product_id
ORDER BY o.created_at DESC;`,
    createdAt: '2026-11-27T00:00:00.000Z',
    updatedAt: '2026-11-27T00:00:00.000Z',
  },
];

interface QueryState {
  sql: string;
  activeSavedQueryId: string | null;
  savedQueries: SavedQuery[];
  history: QueryHistoryEntry[];
  setSql: (sql: string) => void;
  selectSavedQuery: (id: string) => void;
  saveCurrentQuery: (name: string, folder?: string) => SavedQuery;
  deleteSavedQuery: (id: string) => void;
  addHistory: (entry: Omit<QueryHistoryEntry, 'id'>) => void;
  clearHistory: () => void;
}

export const useQueryStore = create<QueryState>()(
  persist(
    (set, get) => ({
      sql: DEFAULT_PLAYGROUND_SQL,
      activeSavedQueryId: 'sq_customer_revenue',
      savedQueries: STARTER_SAVED_QUERIES,
      history: [],

      setSql: (sql) => set({ sql, activeSavedQueryId: null }),

      selectSavedQuery: (id) => {
        const found = get().savedQueries.find((q) => q.id === id);
        if (found) {
          set({ sql: found.sql, activeSavedQueryId: found.id });
        }
      },

      saveCurrentQuery: (name, folder = 'Custom') => {
        const now = new Date().toISOString();
        const item: SavedQuery = {
          id: `sq_${Date.now().toString(36)}`,
          name: name.trim() || 'Untitled Query',
          folder: folder.trim() || 'Custom',
          sql: get().sql,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          savedQueries: [item, ...state.savedQueries],
          activeSavedQueryId: item.id,
        }));
        return item;
      },

      deleteSavedQuery: (id) =>
        set((state) => ({
          savedQueries: state.savedQueries.filter((q) => q.id !== id),
          activeSavedQueryId: state.activeSavedQueryId === id ? null : state.activeSavedQueryId,
        })),

      addHistory: (entry) =>
        set((state) => ({
          history: [
            { ...entry, id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` },
            ...state.history.slice(0, 49),
          ],
        })),

      clearHistory: () => set({ history: [] }),
    }),
    {
      name: 'tupleloom-queries',
    },
  ),
);
