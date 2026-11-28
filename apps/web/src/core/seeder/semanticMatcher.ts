import type { ColumnDef, TableDef } from '@tupleloom/shared';

export type SemanticKind =
  | 'uuid'
  | 'email'
  | 'fullName'
  | 'firstName'
  | 'lastName'
  | 'username'
  | 'phone'
  | 'address'
  | 'city'
  | 'country'
  | 'avatarUrl'
  | 'websiteUrl'
  | 'slug'
  | 'productName'
  | 'categoryName'
  | 'companyName'
  | 'title'
  | 'description'
  | 'price'
  | 'quantity'
  | 'rating'
  | 'orderStatus'
  | 'paymentStatus'
  | 'accountStatus'
  | 'genericStatus'
  | 'boolean'
  | 'timestamp'
  | 'date'
  | 'time'
  | 'json'
  | 'integer'
  | 'decimal'
  | 'text';

const PERSON_TABLES = /(user|customer|member|student|teacher|doctor|patient|employee|staff|author|profile|account)/i;
const PRODUCT_TABLES = /(product|item|dish|drink|menu|sku|merch|goods|food|beverage)/i;
const CATEGORY_TABLES = /(categor|department|tag|genre|group|type|role)/i;
const COMPANY_TABLES = /(compan|org|shop|store|clinic|hospital|school|brand|vendor|supplier)/i;
const CONTENT_TABLES = /(book|article|post|blog|course|lesson|ticket|task|project|review|comment)/i;
const ORDER_TABLES = /(order|shipment|delivery|booking|appointment|reservation)/i;
const PAYMENT_TABLES = /(payment|invoice|transaction|billing|refund)/i;

/**
 * Infers the semantic meaning of a column using BOTH table context and column name/type,
 * enabling realistic domain-appropriate data generation offline.
 */
export function classifyColumnSemantic(table: TableDef, column: ColumnDef): SemanticKind {
  const tName = table.name.toLowerCase();
  const cName = column.name.toLowerCase();

  // Explicit structural types first
  if (column.type === 'UUID') return 'uuid';
  if (column.type === 'BOOLEAN') return 'boolean';
  if (column.type === 'JSON' || column.type === 'JSONB') return 'json';
  if (column.type === 'TIMESTAMP') return 'timestamp';
  if (column.type === 'DATE') return 'date';
  if (column.type === 'TIME') return 'time';

  // High-confidence column name patterns
  if (/(^|_)e?mail($|_)/.test(cName)) return 'email';
  if (/(^|_)(full_?name|display_?name|customer_?name|patient_?name|doctor_?name|author_?name)($|_)/.test(cName)) {
    return 'fullName';
  }
  if (/(^|_)first_?name($|_)/.test(cName)) return 'firstName';
  if (/(^|_)last_?name($|_)/.test(cName)) return 'lastName';
  if (/(^|_)(user_?name|handle|login)($|_)/.test(cName)) return 'username';
  if (/(^|_)(phone|mobile|tel|hotline)($|_)/.test(cName)) return 'phone';
  if (/(^|_)(address|street|location)($|_)/.test(cName)) return 'address';
  if (/(^|_)(city|province|district)($|_)/.test(cName)) return 'city';
  if (/(^|_)(country|nation)($|_)/.test(cName)) return 'country';
  if (/(^|_)(avatar|photo|image_?url|thumbnail|logo)($|_)/.test(cName)) return 'avatarUrl';
  if (/(^|_)(url|website|link|homepage)($|_)/.test(cName)) return 'websiteUrl';
  if (/(^|_)slug($|_)/.test(cName)) return 'slug';

  // Numeric & monetary semantics
  if (/(^|_)(price|unit_?price|total_?amount|amount|cost|fee|salary|revenue|balance|subtotal|discount)($|_)/.test(cName)) {
    return 'price';
  }
  if (/(^|_)(qty|quantity|stock|stock_?qty|count|seats|capacity|age)($|_)/.test(cName)) {
    return 'quantity';
  }
  if (/(^|_)(rating|stars|score)($|_)/.test(cName)) {
    return 'rating';
  }

  // Status semantics tailored to table domain
  if (/(^|_)(status|state)($|_)/.test(cName)) {
    if (ORDER_TABLES.test(tName)) return 'orderStatus';
    if (PAYMENT_TABLES.test(tName)) return 'paymentStatus';
    if (PERSON_TABLES.test(tName)) return 'accountStatus';
    return 'genericStatus';
  }

  // Context-dependent "name" / "title"
  if (cName === 'name' || cName === 'label') {
    if (PRODUCT_TABLES.test(tName)) return 'productName';
    if (CATEGORY_TABLES.test(tName)) return 'categoryName';
    if (COMPANY_TABLES.test(tName)) return 'companyName';
    if (PERSON_TABLES.test(tName)) return 'fullName';
    if (CONTENT_TABLES.test(tName)) return 'title';
    return 'productName';
  }

  if (/(^|_)(title|subject|headline)($|_)/.test(cName)) return 'title';
  if (/(^|_)(desc|description|bio|summary|content|body|note|comment|message)($|_)/.test(cName)) {
    return 'description';
  }
  if (/^(is|has|can|enable|active)_/.test(cName)) return 'boolean';
  if (/(^|_)(created_?at|updated_?at|deleted_?at|ordered_?at|paid_?at)($|_)/.test(cName)) {
    return 'timestamp';
  }
  if (/(^|_)(birth_?date|dob|due_?date|published_?at|start_?date|end_?date)($|_)/.test(cName)) {
    return 'date';
  }

  // Fallback by canonical SQL data type
  if (column.type === 'INTEGER' || column.type === 'BIGINT' || column.type === 'SMALLINT') {
    return 'integer';
  }
  if (column.type === 'DECIMAL' || column.type === 'FLOAT') {
    return 'decimal';
  }

  return 'text';
}
