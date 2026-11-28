/**
 * Safely serializes database cell values (including BigInt, Date, Uint8Array, JSON objects).
 */
export function serializeCellValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Uint8Array) return `[Binary ${value.byteLength}B]`;
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v));
    } catch {
      return String(value);
    }
  }
  return String(value);
}

/**
 * Converts query result rows into RFC-4180 compliant CSV string.
 */
export function rowsToCsv(columns: string[], rows: Record<string, unknown>[]): string {
  const escapeCsvCell = (raw: string): string => {
    if (/[",\n\r]/.test(raw)) {
      return `"${raw.replace(/"/g, '""')}"`;
    }
    return raw;
  };

  const headerLine = columns.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(serializeCellValue(row[col]))).join(','),
  );
  return [headerLine, ...dataLines].join('\n');
}

/**
 * Converts query result rows into pretty-printed JSON string (BigInt safe).
 */
export function rowsToJson(rows: Record<string, unknown>[]): string {
  return JSON.stringify(
    rows,
    (_key, value: unknown) => (typeof value === 'bigint' ? value.toString() : value),
    2,
  );
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
