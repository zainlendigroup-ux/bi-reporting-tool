// ──────────────────────────────────────────────────────────────
// Report Spec V2 — The single contract between
// UI ↔ Planner ↔ Executor ↔ Storage
//
// Non-negotiable: only metadata/spec stored. No business data.
// ──────────────────────────────────────────────────────────────

export type ViewType = 'table' | 'summary' | 'matrix' | 'bar' | 'line' | 'kpi';

export type AggregationType = 'SUM' | 'COUNT' | 'AVG' | 'MIN' | 'MAX' | 'COUNT_DISTINCT';

export type FilterOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'starts_with'
  | 'greater_than'
  | 'less_than'
  | 'greater_equal'
  | 'less_equal'
  | 'in'
  | 'not_in'
  | 'is_null'
  | 'is_not_null';

export type DataType = 'string' | 'number' | 'date' | 'datetime' | 'boolean' | 'currency' | 'percent';

export type SortDirection = 'ASC' | 'DESC';

// ── Measure ────────────────────────────────────────────────
export interface MeasureSpec {
  field: string;                // API name, or "*" for COUNT(*)
  aggregation: AggregationType;
  label?: string;               // Display label override
  format?: 'number' | 'currency' | 'percent';
}

// ── Filter ─────────────────────────────────────────────────
export interface FilterSpec {
  id: string;                   // Unique ID for UI tracking
  field: string;                // API name
  operator: FilterOperator;
  value: any;                   // scalar, array (for IN), or null
  dataType?: DataType;          // Helps with SOQL value formatting
  label?: string;               // Display label
}

// ── Sort ───────────────────────────────────────────────────
export interface SortSpec {
  field: string;
  direction: SortDirection;
}

// ── Chart Config ───────────────────────────────────────────
export interface ChartConfig {
  xAxis?: string;               // Dimension field for x-axis
  yAxis?: string;               // Measure key (e.g., "SUM_Amount")
  series?: string;              // Optional grouping dimension for multi-series
  colorScheme?: string;
  showLegend?: boolean;
  showLabels?: boolean;
  stacked?: boolean;
}

// ── Report Spec V2 ─────────────────────────────────────────
export interface ReportSpec {
  version: 2;
  viewType: ViewType;

  // Detail fields (shown in table/summary detail rows)
  columns: string[];

  // Grouping dimensions (GROUP BY)
  dimensions: string[];

  // Aggregated measures
  measures: MeasureSpec[];

  // Filters
  filters: FilterSpec[];

  // Sorting
  sorting: SortSpec[];

  // Row limit
  limit: number;

  // Subtotals / Grand Total
  showSubtotals: boolean;
  showGrandTotal: boolean;

  // Chart configuration (for chart views)
  chartConfig?: ChartConfig;
}

// ── Default factory ────────────────────────────────────────
export function createDefaultSpec(): ReportSpec {
  return {
    version: 2,
    viewType: 'table',
    columns: [],
    dimensions: [],
    measures: [],
    filters: [],
    sorting: [],
    limit: 2000,
    showSubtotals: false,
    showGrandTotal: true,
  };
}

// ── Migration from V1 ──────────────────────────────────────
// V1 spec: { fields: string[], groupRows?: string[], filters?: any[], limit?: number }
export function migrateSpecV1(v1: any): ReportSpec {
  if (v1?.version === 2) return v1 as ReportSpec;

  return {
    version: 2,
    viewType: (v1?.groupRows?.length > 0) ? 'summary' : 'table',
    columns: v1?.fields || [],
    dimensions: v1?.groupRows || [],
    measures: [],
    filters: (v1?.filters || []).map((f: any, i: number) => ({
      id: f.id || `migrated-${i}`,
      field: f.field || '',
      operator: mapLegacyOperator(f.operator),
      value: f.value,
      dataType: 'string' as DataType,
    })),
    sorting: [],
    limit: v1?.limit || 2000,
    showSubtotals: false,
    showGrandTotal: true,
  };
}

function mapLegacyOperator(op: string): FilterOperator {
  const map: Record<string, FilterOperator> = {
    '=': 'equals',
    '!=': 'not_equals',
    '>': 'greater_than',
    '<': 'less_than',
    '>=': 'greater_equal',
    '<=': 'less_equal',
    'LIKE': 'contains',
    'IN': 'in',
    'NOT IN': 'not_in',
  };
  return map[op] || 'equals';
}

// ── Measure key helper ─────────────────────────────────────
// Produces a deterministic key like "SUM_Amount" or "COUNT_Records"
export function measureKey(m: MeasureSpec): string {
  if (m.field === '*') return `${m.aggregation}_Records`;
  return `${m.aggregation}_${m.field.replace(/\./g, '_')}`;
}

// ── Operators available per data type ──────────────────────
export const OPERATORS_BY_TYPE: Record<DataType, { value: FilterOperator; label: string }[]> = {
  string: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Not Equals' },
    { value: 'contains', label: 'Contains' },
    { value: 'not_contains', label: 'Does Not Contain' },
    { value: 'starts_with', label: 'Starts With' },
    { value: 'is_null', label: 'Is Empty' },
    { value: 'is_not_null', label: 'Is Not Empty' },
  ],
  number: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Not Equals' },
    { value: 'greater_than', label: 'Greater Than' },
    { value: 'less_than', label: 'Less Than' },
    { value: 'greater_equal', label: 'Greater or Equal' },
    { value: 'less_equal', label: 'Less or Equal' },
    { value: 'is_null', label: 'Is Empty' },
    { value: 'is_not_null', label: 'Is Not Empty' },
  ],
  currency: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Not Equals' },
    { value: 'greater_than', label: 'Greater Than' },
    { value: 'less_than', label: 'Less Than' },
    { value: 'greater_equal', label: 'Greater or Equal' },
    { value: 'less_equal', label: 'Less or Equal' },
    { value: 'is_null', label: 'Is Empty' },
    { value: 'is_not_null', label: 'Is Not Empty' },
  ],
  percent: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Not Equals' },
    { value: 'greater_than', label: 'Greater Than' },
    { value: 'less_than', label: 'Less Than' },
    { value: 'greater_equal', label: 'Greater or Equal' },
    { value: 'less_equal', label: 'Less or Equal' },
  ],
  date: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Not Equals' },
    { value: 'greater_than', label: 'After' },
    { value: 'less_than', label: 'Before' },
    { value: 'greater_equal', label: 'On or After' },
    { value: 'less_equal', label: 'On or Before' },
    { value: 'is_null', label: 'Is Empty' },
    { value: 'is_not_null', label: 'Is Not Empty' },
  ],
  datetime: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Not Equals' },
    { value: 'greater_than', label: 'After' },
    { value: 'less_than', label: 'Before' },
    { value: 'greater_equal', label: 'On or After' },
    { value: 'less_equal', label: 'On or Before' },
    { value: 'is_null', label: 'Is Empty' },
    { value: 'is_not_null', label: 'Is Not Empty' },
  ],
  boolean: [
    { value: 'equals', label: 'Equals' },
    { value: 'not_equals', label: 'Not Equals' },
  ],
};

// ── Aggregation options ────────────────────────────────────
export const AGGREGATION_OPTIONS: { value: AggregationType; label: string; applicableTypes: DataType[] }[] = [
  { value: 'COUNT', label: 'Count', applicableTypes: ['string', 'number', 'date', 'datetime', 'boolean', 'currency', 'percent'] },
  { value: 'SUM', label: 'Sum', applicableTypes: ['number', 'currency', 'percent'] },
  { value: 'AVG', label: 'Average', applicableTypes: ['number', 'currency', 'percent'] },
  { value: 'MIN', label: 'Minimum', applicableTypes: ['number', 'currency', 'percent', 'date', 'datetime'] },
  { value: 'MAX', label: 'Maximum', applicableTypes: ['number', 'currency', 'percent', 'date', 'datetime'] },
  { value: 'COUNT_DISTINCT', label: 'Count Distinct', applicableTypes: ['string', 'number', 'date', 'datetime', 'boolean', 'currency', 'percent'] },
];

// ── Salesforce field type → DataType mapping ───────────────
export function sfTypeToDataType(sfType: string): DataType {
  switch (sfType) {
    case 'int':
    case 'double':
      return 'number';
    case 'currency':
      return 'currency';
    case 'percent':
      return 'percent';
    case 'date':
      return 'date';
    case 'datetime':
      return 'datetime';
    case 'boolean':
      return 'boolean';
    default:
      return 'string';
  }
}

// ── Numeric-eligible Salesforce types ──────────────────────
export const NUMERIC_SF_TYPES = new Set(['int', 'double', 'currency', 'percent', 'number']);

