import { fakerEN, fakerVI } from '@faker-js/faker';
import type { ColumnDef, EngineType, Language, SchemaModel } from '@tupleloom/shared';
import { topologicalSortTables } from '@/core/graph/topologicalSort';
import { classifyColumnSemantic, type SemanticKind } from './semanticMatcher';
import { formatSqlLiteral, quoteSqlIdent } from './sqlLiteral';

export interface SeederConfig {
  /** Custom row count per table ID; falls back to defaultRowCount if unspecified */
  tableRowCounts: Record<string, number>;
  defaultRowCount: number;
  locale: Language;
  /** Optional deterministic RNG seed for reproducible output */
  seed?: number;
  /** Optional AI-generated sample bank keyed by table name */
  aiSampleBank?: Record<string, Record<string, unknown>[]>;
}

export interface TableSeedResult {
  tableId: string;
  tableName: string;
  columns: string[];
  rows: Record<string, unknown>[];
}

export interface GeneratedSeedDataset {
  tables: TableSeedResult[];
  totalRows: number;
  hasCycle: boolean;
}

const VI_CATEGORIES = [
  'Bàn phím cơ',
  'Màn hình đồ họa',
  'Tai nghe Studio',
  'Phụ kiện Laptop',
  'Ghế Công thái học',
  'Thiết bị lưu trữ',
  'Loa không dây',
  'Bàn làm việc thông minh',
  'Camera & Webcam',
  'Đèn bàn làm việc',
  'Chuột không dây',
  'Cáp & Hub USB-C',
];

const EN_CATEGORIES = [
  'Mechanical Keyboards',
  'Studio Displays',
  'Audio & Headphones',
  'Ergonomic Chairs',
  'Laptop Accessories',
  'Storage & NVMe',
  'Smart Desks',
  'Webcams & Microphones',
  'Wireless Mice',
  'USB-C Docks & Hubs',
  'Desk Lighting',
  'Acoustic Panels',
];

const VI_PRODUCTS = [
  'Bàn phím cơ LoomKey 75 Pro',
  'Màn hình Studio 27 inch 5K',
  'Tai nghe kiểm âm Reference HD',
  'Chuột không dây Precision X',
  'Ghế công thái học ErgoMesh V2',
  'Hub USB-C 11-in-1 Thunderbolt',
  'Đèn treo màn hình Halo Bar',
  'SSD Di động NVMe 2TB Pro',
  'Micro thu âm Podcast USB-C',
  'Bàn nâng hạ thông minh Oak 140',
  'Loa Monitor để bàn Stereo',
  'Giá đỡ nhôm nguyên khối AirStand',
];

const ORDER_STATUSES = ['pending', 'processing', 'completed', 'shipped', 'cancelled'];
const PAYMENT_STATUSES = ['paid', 'pending', 'refunded', 'failed'];
const ACCOUNT_STATUSES = ['active', 'verified', 'inactive', 'suspended'];
const GENERIC_STATUSES = ['active', 'draft', 'archived', 'published'];

/**
 * Recommends sensible proportional row counts based on FK depth:
 * root tables (e.g. categories/users) get moderate counts while child/fact tables get larger counts.
 */
export function computeSmartRowCounts(
  schema: SchemaModel,
  baseRows = 50,
): Record<string, number> {
  const incomingCount = new Map<string, number>();
  const outgoingCount = new Map<string, number>();

  for (const t of schema.tables) {
    incomingCount.set(t.id, 0);
    outgoingCount.set(t.id, 0);
  }
  for (const r of schema.relations) {
    outgoingCount.set(r.sourceTableId, (outgoingCount.get(r.sourceTableId) ?? 0) + 1);
    incomingCount.set(r.targetTableId, (incomingCount.get(r.targetTableId) ?? 0) + 1);
  }

  const counts: Record<string, number> = {};
  for (const t of schema.tables) {
    const out = outgoingCount.get(t.id) ?? 0;
    const inc = incomingCount.get(t.id) ?? 0;
    if (/(categor|role|tag|status|type|department)/i.test(t.name)) {
      counts[t.id] = Math.min(12, Math.max(5, Math.round(baseRows * 0.15)));
    } else if (out >= 2 && inc === 0) {
      // Join / line-item leaf table
      counts[t.id] = Math.round(baseRows * 2.5);
    } else if (out >= 1) {
      counts[t.id] = Math.round(baseRows * 1.5);
    } else {
      counts[t.id] = baseRows;
    }
  }
  return counts;
}

/**
 * Generates realistic, referentially valid mock data across all tables in topological order.
 */
export function generateSeedDataset(
  schema: SchemaModel,
  config: SeederConfig,
): GeneratedSeedDataset {
  const faker = config.locale === 'vi' ? fakerVI : fakerEN;
  if (config.seed !== undefined) {
    faker.seed(config.seed);
  }

  const { orderedTables, hasCycle } = topologicalSortTables(schema.tables, schema.relations);

  // Map `${sourceTableId}:${sourceColumnId}` -> `${targetTableId}:${targetColumnId}`
  const fkTargetMap = new Map<string, { targetKey: string; isOneToOne: boolean }>();
  for (const rel of schema.relations) {
    if (rel.sourceTableId === rel.targetTableId) continue;
    fkTargetMap.set(`${rel.sourceTableId}:${rel.sourceColumnId}`, {
      targetKey: `${rel.targetTableId}:${rel.targetColumnId}`,
      isOneToOne: rel.cardinality === '1-1',
    });
  }

  // Stores actual generated values per `${tableId}:${columnId}` for FK lookups
  const valuePools = new Map<string, unknown[]>();
  const results: TableSeedResult[] = [];
  let totalRows = 0;

  for (const table of orderedTables) {
    let desiredCount = Math.max(
      0,
      Math.min(50000, Math.floor(config.tableRowCounts[table.id] ?? config.defaultRowCount)),
    );

    const pkCount = table.columns.filter((c) => c.isPrimaryKey).length;
    const isCompositePk = pkCount > 1;

    // Cap row count when a non-nullable 1-1 / UNIQUE FK references a smaller parent table
    for (const col of table.columns) {
      const fkInfo = fkTargetMap.get(`${table.id}:${col.id}`);
      if (fkInfo && (fkInfo.isOneToOne || col.isUnique)) {
        const parentLen = valuePools.get(fkInfo.targetKey)?.length ?? 0;
        if (parentLen > 0) {
          desiredCount = Math.min(desiredCount, parentLen);
        }
      }
    }

    // Pre-resolve semantics and unique trackers per column
    const colSemantics = new Map<string, SemanticKind>();
    const uniqueTrackers = new Map<string, Set<string>>();
    const compositePkSeen = new Set<string>();

    for (const col of table.columns) {
      colSemantics.set(col.id, classifyColumnSemantic(table, col));
      const isFk = fkTargetMap.has(`${table.id}:${col.id}`);
      // Do NOT add composite-PK FK columns to single-column unique trackers (fabricating FK values breaks FK constraints)
      if (!isFk && (col.isUnique || (col.isPrimaryKey && !isCompositePk))) {
        uniqueTrackers.set(col.id, new Set());
      }
      valuePools.set(`${table.id}:${col.id}`, []);
    }

    const aiSamples = config.aiSampleBank?.[table.name] ?? config.aiSampleBank?.[table.name.toLowerCase()];
    const rows: Record<string, unknown>[] = [];

    for (let rowIdx = 0; rowIdx < desiredCount; rowIdx++) {
      const record: Record<string, unknown> = {};
      const aiRow = aiSamples && aiSamples.length > 0 ? aiSamples[rowIdx % aiSamples.length] : undefined;

      for (const col of table.columns) {
        const poolKey = `${table.id}:${col.id}`;
        const fkInfo = fkTargetMap.get(poolKey);

        let value: unknown;

        if (fkInfo) {
          const parentPool = valuePools.get(fkInfo.targetKey) ?? [];
          if (parentPool.length === 0) {
            value = col.isNullable ? null : generateSemanticValue(faker, 'integer', col, rowIdx, config.locale);
          } else if (fkInfo.isOneToOne || col.isUnique) {
            value = parentPool[rowIdx % parentPool.length];
          } else {
            const pickIdx = faker.number.int({ min: 0, max: parentPool.length - 1 });
            value = parentPool[pickIdx];
          }
        } else if (col.isAutoIncrement && (col.type === 'INTEGER' || col.type === 'BIGINT' || col.type === 'SMALLINT')) {
          value = rowIdx + 1;
        } else if (
          aiRow &&
          aiRow[col.name] !== undefined &&
          !col.isPrimaryKey &&
          col.type !== 'UUID'
        ) {
          value = coerceAiValue(aiRow[col.name], col);
        } else {
          const kind = colSemantics.get(col.id) ?? 'text';
          value = generateSemanticValue(faker, kind, col, rowIdx, config.locale);
        }

        // Clamp string lengths BEFORE enforcing uniqueness so suffixes aren't sliced off
        if (typeof value === 'string' && col.type === 'VARCHAR' && col.length && value.length > col.length) {
          value = value.slice(0, col.length);
        }

        // Enforce UNIQUE / PK uniqueness deterministically with zero collisions
        const uniqueSet = uniqueTrackers.get(col.id);
        if (uniqueSet && value !== null && value !== undefined) {
          value = ensureUniqueValue(value, uniqueSet, col, rowIdx, faker);
          if (typeof value === 'string' && col.type === 'VARCHAR' && col.length && value.length > col.length) {
            const suffix = `_${rowIdx + 1}`;
            const trimmed = value.slice(0, Math.max(1, col.length - suffix.length)) + suffix;
            uniqueSet.add(trimmed);
            value = trimmed.slice(0, col.length);
          }
        }

        record[col.name] = value;
      }

      // Skip duplicate composite-PK combinations on junction tables
      if (isCompositePk) {
        const key = table.columns
          .filter((c) => c.isPrimaryKey)
          .map((c) => String(record[c.name] ?? ''))
          .join('||');
        if (compositePkSeen.has(key)) continue;
        compositePkSeen.add(key);
      }

      for (const col of table.columns) {
        valuePools.get(`${table.id}:${col.id}`)?.push(record[col.name]);
      }

      rows.push(record);
    }

    totalRows += rows.length;
    results.push({
      tableId: table.id,
      tableName: table.name,
      columns: table.columns.map((c) => c.name),
      rows,
    });
  }

  return { tables: results, totalRows, hasCycle };
}

/**
 * Compiles a GeneratedSeedDataset into high-speed batched INSERT SQL statements.
 */
export function generateBatchInsertSql(
  dataset: GeneratedSeedDataset,
  schema: SchemaModel,
  engine: EngineType,
  batchSize = 100,
): string[] {
  const tableById = new Map(schema.tables.map((t) => [t.id, t]));
  const statements: string[] = [];

  for (const tblRes of dataset.tables) {
    if (tblRes.rows.length === 0) continue;
    const tableDef = tableById.get(tblRes.tableId);
    if (!tableDef || tableDef.columns.length === 0) continue;

    const colDefs = tableDef.columns;
    const colListSql = colDefs.map((c) => quoteSqlIdent(c.name)).join(', ');
    const tableSql = quoteSqlIdent(tableDef.name);

    for (let i = 0; i < tblRes.rows.length; i += batchSize) {
      const slice = tblRes.rows.slice(i, i + batchSize);
      const tuples = slice.map((row) => {
        const vals = colDefs.map((col) => formatSqlLiteral(row[col.name], col.type, engine));
        return `(${vals.join(', ')})`;
      });
      statements.push(`INSERT INTO ${tableSql} (${colListSql}) VALUES\n${tuples.join(',\n')};`);
    }
  }

  return statements;
}

function generateSemanticValue(
  faker: typeof fakerEN,
  kind: SemanticKind,
  col: ColumnDef,
  rowIdx: number,
  locale: Language,
): unknown {
  switch (kind) {
    case 'uuid':
      return faker.string.uuid();
    case 'email':
      return faker.internet.email().toLowerCase();
    case 'fullName':
      return faker.person.fullName();
    case 'firstName':
      return faker.person.firstName();
    case 'lastName':
      return faker.person.lastName();
    case 'username':
      return faker.internet.username().toLowerCase();
    case 'phone':
      return locale === 'vi'
        ? `09${faker.string.numeric(8)}`
        : faker.phone.number({ style: 'national' });
    case 'address':
      return faker.location.streetAddress();
    case 'city':
      return faker.location.city();
    case 'country':
      return locale === 'vi' ? 'Việt Nam' : faker.location.country();
    case 'avatarUrl':
      return `https://api.dicebear.com/9.x/initials/svg?seed=${rowIdx + 1}`;
    case 'websiteUrl':
      return faker.internet.url();
    case 'slug': {
      const base = faker.helpers.slugify(`${faker.commerce.department()}-${faker.word.noun()}`).toLowerCase();
      return `${base}-${rowIdx + 1}`;
    }
    case 'productName':
      if (locale === 'vi' && rowIdx < VI_PRODUCTS.length) {
        return VI_PRODUCTS[rowIdx]!;
      }
      return locale === 'vi'
        ? `${VI_PRODUCTS[rowIdx % VI_PRODUCTS.length]!} #${rowIdx + 1}`
        : faker.commerce.productName();
    case 'categoryName': {
      const pool = locale === 'vi' ? VI_CATEGORIES : EN_CATEGORIES;
      if (rowIdx < pool.length) return pool[rowIdx]!;
      return `${pool[rowIdx % pool.length]!} ${Math.floor(rowIdx / pool.length) + 1}`;
    }
    case 'companyName':
      return faker.company.name();
    case 'title':
      return faker.lorem.words({ min: 3, max: 6 });
    case 'description':
      return faker.lorem.sentence({ min: 6, max: 14 });
    case 'price': {
      const val = faker.number.float({ min: 15, max: 1800, fractionDigits: col.scale ?? 2 });
      return Number(val.toFixed(col.scale ?? 2));
    }
    case 'quantity':
      return faker.number.int({ min: 1, max: 120 });
    case 'rating':
      return col.type === 'DECIMAL' || col.type === 'FLOAT'
        ? Number(faker.number.float({ min: 3.0, max: 5.0, fractionDigits: 1 }).toFixed(1))
        : faker.number.int({ min: 1, max: 5 });
    case 'orderStatus':
      return faker.helpers.arrayElement(ORDER_STATUSES);
    case 'paymentStatus':
      return faker.helpers.arrayElement(PAYMENT_STATUSES);
    case 'accountStatus':
      return faker.helpers.arrayElement(ACCOUNT_STATUSES);
    case 'genericStatus':
      return faker.helpers.arrayElement(GENERIC_STATUSES);
    case 'boolean':
      return faker.datatype.boolean();
    case 'timestamp': {
      const d = faker.date.recent({ days: 120 });
      return d.toISOString().replace('T', ' ').slice(0, 19);
    }
    case 'date': {
      const d = faker.date.recent({ days: 365 });
      return d.toISOString().slice(0, 10);
    }
    case 'time': {
      const d = faker.date.recent({ days: 30 });
      return d.toISOString().slice(11, 19);
    }
    case 'json':
      return {
        source: faker.helpers.arrayElement(['web', 'mobile', 'api']),
        verified: faker.datatype.boolean(),
        tag: faker.word.noun(),
      };
    case 'integer':
      return faker.number.int({ min: 1, max: 10000 });
    case 'decimal':
      return Number(faker.number.float({ min: 1, max: 999, fractionDigits: 2 }).toFixed(2));
    case 'text':
    default:
      return faker.lorem.words({ min: 2, max: 4 });
  }
}

function ensureUniqueValue(
  value: unknown,
  seen: Set<string>,
  col: ColumnDef,
  rowIdx: number,
  faker: typeof fakerEN,
): unknown {
  const key = String(value);
  if (!seen.has(key)) {
    seen.add(key);
    return value;
  }

  if (col.type === 'UUID') {
    let next = faker.string.uuid();
    while (seen.has(next)) next = faker.string.uuid();
    seen.add(next);
    return next;
  }

  if (typeof value === 'number') {
    let next = value + rowIdx + 1;
    while (seen.has(String(next))) next++;
    seen.add(String(next));
    return next;
  }

  const str = String(value);
  let suffix = rowIdx + 1;
  let candidate = str.includes('@')
    ? str.replace('@', `+${suffix}@`)
    : `${str}_${suffix}`;
  while (seen.has(candidate)) {
    suffix++;
    candidate = str.includes('@') ? str.replace('@', `+${suffix}@`) : `${str}_${suffix}`;
  }
  seen.add(candidate);
  return candidate;
}

function coerceAiValue(raw: unknown, col: ColumnDef): unknown {
  if (raw === null || raw === undefined) return col.isNullable ? null : '';
  if (col.type === 'INTEGER' || col.type === 'BIGINT' || col.type === 'SMALLINT') {
    const n = Math.round(Number(raw));
    return Number.isFinite(n) ? n : 1;
  }
  if (col.type === 'DECIMAL' || col.type === 'FLOAT') {
    const n = Number(raw);
    return Number.isFinite(n) ? n : 10.0;
  }
  if (col.type === 'BOOLEAN') {
    return Boolean(raw);
  }
  return typeof raw === 'string' ? raw : String(raw);
}
