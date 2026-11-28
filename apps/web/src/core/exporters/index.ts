import type { SchemaModel } from '@tupleloom/shared';
import { exportDbml, exportDrizzle, exportPrisma, exportTypeScript } from './ormExporters';
import { exportMySql, exportPostgreSql, exportSqlServer, exportSqliteSql } from './sqlDialects';

export type ExportFormatId =
  | 'postgresql'
  | 'mysql'
  | 'sqlserver'
  | 'sqlite'
  | 'prisma'
  | 'drizzle'
  | 'typescript'
  | 'dbml';

export interface ExportFormatSpec {
  id: ExportFormatId;
  label: string;
  extension: string;
  mimeType: string;
  category: 'sql' | 'orm';
  exportFn: (schema: SchemaModel) => string;
}

/**
 * Strategy Pattern registry mapping each export target to its compiler.
 */
export const EXPORT_FORMATS: ExportFormatSpec[] = [
  {
    id: 'postgresql',
    label: 'PostgreSQL (.sql)',
    extension: 'sql',
    mimeType: 'text/sql;charset=utf-8',
    category: 'sql',
    exportFn: exportPostgreSql,
  },
  {
    id: 'mysql',
    label: 'MySQL 8 (.sql)',
    extension: 'sql',
    mimeType: 'text/sql;charset=utf-8',
    category: 'sql',
    exportFn: exportMySql,
  },
  {
    id: 'sqlserver',
    label: 'SQL Server T-SQL (.sql)',
    extension: 'sql',
    mimeType: 'text/sql;charset=utf-8',
    category: 'sql',
    exportFn: exportSqlServer,
  },
  {
    id: 'sqlite',
    label: 'SQLite (.sql)',
    extension: 'sql',
    mimeType: 'text/sql;charset=utf-8',
    category: 'sql',
    exportFn: exportSqliteSql,
  },
  {
    id: 'prisma',
    label: 'Prisma Schema (.prisma)',
    extension: 'prisma',
    mimeType: 'text/plain;charset=utf-8',
    category: 'orm',
    exportFn: exportPrisma,
  },
  {
    id: 'drizzle',
    label: 'Drizzle ORM (.ts)',
    extension: 'ts',
    mimeType: 'text/typescript;charset=utf-8',
    category: 'orm',
    exportFn: exportDrizzle,
  },
  {
    id: 'typescript',
    label: 'TypeScript Interfaces (.ts)',
    extension: 'ts',
    mimeType: 'text/typescript;charset=utf-8',
    category: 'orm',
    exportFn: exportTypeScript,
  },
  {
    id: 'dbml',
    label: 'DBML (.dbml)',
    extension: 'dbml',
    mimeType: 'text/plain;charset=utf-8',
    category: 'orm',
    exportFn: exportDbml,
  },
];

export function exportSchema(schema: SchemaModel, format: ExportFormatId): string {
  const spec = EXPORT_FORMATS.find((f) => f.id === format);
  if (!spec) {
    throw new Error(`Unsupported export format: ${format}`);
  }
  return spec.exportFn(schema);
}
