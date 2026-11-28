const CLAUSE_BREAK_REGEX =
  /\b(SELECT|FROM|WHERE|INNER JOIN|LEFT JOIN|RIGHT JOIN|FULL JOIN|CROSS JOIN|JOIN|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|UNION ALL|UNION|VALUES|SET)\b/gi;

const UPPERCASE_KEYWORDS = new Set([
  'SELECT',
  'FROM',
  'WHERE',
  'AND',
  'OR',
  'NOT',
  'IN',
  'IS',
  'NULL',
  'AS',
  'ON',
  'JOIN',
  'INNER',
  'LEFT',
  'RIGHT',
  'FULL',
  'OUTER',
  'CROSS',
  'GROUP',
  'BY',
  'ORDER',
  'ASC',
  'DESC',
  'HAVING',
  'LIMIT',
  'OFFSET',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'TABLE',
  'IF',
  'EXISTS',
  'DROP',
  'ALTER',
  'INDEX',
  'PRIMARY',
  'KEY',
  'FOREIGN',
  'REFERENCES',
  'UNIQUE',
  'DEFAULT',
  'COUNT',
  'SUM',
  'AVG',
  'MIN',
  'MAX',
  'DISTINCT',
  'CASE',
  'WHEN',
  'THEN',
  'ELSE',
  'END',
  'WITH',
  'EXPLAIN',
  'ANALYZE',
]);

/**
 * Lightweight deterministic SQL formatter that normalizes keyword casing
 * and clause line breaks without mangling string literals or comments.
 */
export function formatSql(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  // Protect single-quoted strings, double-quoted identifiers, and comments with placeholders
  const placeholders: { text: string; isLineComment: boolean }[] = [];
  const masked = trimmed.replace(
    /('(?:''|[^'])*'|"(?:""|[^"])*"|--[^\n]*|\/\*[\s\S]*?\*\/)/g,
    (match) => {
      const idx = placeholders.push({ text: match, isLineComment: match.startsWith('--') }) - 1;
      return ` __TL_TOKEN_${idx}__ `;
    },
  );

  // Normalize whitespace & uppercase keywords
  let formatted = masked
    .replace(/\s+/g, ' ')
    .replace(/\b([A-Za-z_]+)\b/g, (word) => {
      const upper = word.toUpperCase();
      return UPPERCASE_KEYWORDS.has(upper) ? upper : word;
    });

  // Insert clean line breaks before major clauses
  formatted = formatted
    .replace(CLAUSE_BREAK_REGEX, (match, _p1, offset: number) => {
      const upper = match.toUpperCase();
      return offset === 0 ? upper : `\n${upper}`;
    })
    .replace(/;\s*/g, ';\n\n')
    .trim();

  // Restore protected strings, identifiers, and comments (preserving newline after -- comments!)
  return formatted
    .replace(/\s*__TL_TOKEN_(\d+)__\s*/g, (_m, idxStr: string, offset: number, full: string) => {
      const idx = Number(idxStr);
      const entry = placeholders[idx];
      if (!entry) return '';
      if (entry.isLineComment) {
        const prefix = offset === 0 ? '' : '\n';
        return `${prefix}${entry.text}\n`;
      }
      const prevChar = offset > 0 ? full[offset - 1] : '';
      const nextChar = full[offset + _m.length] ?? '';
      const lead = prevChar && !/[\s(\n]/.test(prevChar) ? ' ' : '';
      const trail = nextChar && !/[\s),;\n]/.test(nextChar) ? ' ' : '';
      return `${lead}${entry.text}${trail}`;
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
