// ──────────────────────────────────────────────────────────────
// Query Planner — Compiles a ReportSpec into a QueryPlan
//
// Rules:
//   1. Push filters / GROUP BY to SOQL when safe
//   2. Fall back to Node aggregation for virtual joins, child rels
//   3. Hard limits: max 2000 rows, max 100k SOQL chars
// ──────────────────────────────────────────────────────────────

import {
  ReportSpec,
  FilterSpec,
  MeasureSpec,
  measureKey,
  FilterOperator,
} from './report-spec';
import { QueryPlan, VirtualJoin } from './connectors/types';

// ── Planning result ────────────────────────────────────────
export interface PlanResult {
  queryType: 'detail' | 'aggregate';
  soqlPlan: QueryPlan;
  clientAggregation: boolean;   // true → aggregate in Node after fetch
  measures: MeasureSpec[];
  dimensions: string[];
}

// ── SOQL operator mapping ──────────────────────────────────
const SOQL_OP: Record<FilterOperator, string> = {
  equals: '=',
  not_equals: '!=',
  contains: 'LIKE',
  not_contains: 'LIKE',     // handled with NOT ... LIKE
  starts_with: 'LIKE',
  greater_than: '>',
  less_than: '<',
  greater_equal: '>=',
  less_equal: '<=',
  in: 'IN',
  not_in: 'NOT IN',
  is_null: '=',
  is_not_null: '!=',
};

// ── Main compiler ──────────────────────────────────────────
export function compileSpec(
  spec: ReportSpec,
  baseObject: string,
  fieldMetadata?: Record<string, any>,
  virtualJoins?: VirtualJoin[]
): PlanResult {
  const hasMeasures = spec.measures.length > 0;
  const hasDimensions = spec.dimensions.length > 0;
  const hasDetailColumns = spec.columns.length > 0;
  const isChartView = ['bar', 'line', 'kpi'].includes(spec.viewType);

  // ── Determine query type ────────────────────────────────
  let queryType: 'detail' | 'aggregate' = 'detail';
  let clientAggregation = false;

  if (hasMeasures && (hasDimensions || isChartView)) {
    const canPushDims = canPushdownDimensions(spec.dimensions, fieldMetadata);
    const canPushMeas = canPushdownMeasures(spec.measures, fieldMetadata);
    const hasVirtualJoins = virtualJoins && virtualJoins.length > 0;

    // Pure aggregate (no detail columns, no virtual joins): push to SOQL
    if (canPushDims && canPushMeas && !hasDetailColumns && !hasVirtualJoins) {
      queryType = 'aggregate';
    } else {
      // Need detail + client-side aggregation
      clientAggregation = true;
    }
  } else if (hasMeasures && !hasDimensions && isChartView) {
    // KPI-style: single aggregate, no group by
    const canPushMeas = canPushdownMeasures(spec.measures, fieldMetadata);
    if (canPushMeas) {
      queryType = 'aggregate';
    } else {
      clientAggregation = true;
    }
  }

  // ── Build SELECT fields ─────────────────────────────────
  let selectFields: string[];

  if (queryType === 'aggregate') {
    // Aggregate: dimensions only; measures are aggregate expressions
    selectFields = [...spec.dimensions];
  } else {
    // Detail: columns + dimensions + measure fields (if client agg)
    const fieldSet = new Set([...spec.columns, ...spec.dimensions]);
    if (clientAggregation) {
      spec.measures.forEach(m => {
        if (m.field !== '*') fieldSet.add(m.field);
      });
    }
    selectFields = Array.from(fieldSet);
  }

  // ── Build pushdown filters ──────────────────────────────
  const pushdownFilters = spec.filters
    .filter(f => canPushdownFilter(f, fieldMetadata))
    .map(f => ({
      field: f.field,
      operator: mapOperator(f),
      value: formatValue(f),
    }));

  // ── Build sorting ───────────────────────────────────────
  const sorting = spec.sorting.map(s => ({
    field: s.field,
    direction: s.direction,
  }));

  // ── Assemble plan ───────────────────────────────────────
  const plan: QueryPlan = {
    baseObject,
    fields: selectFields,
    filters: pushdownFilters,
    fieldMetadata: fieldMetadata || {},
    virtualJoins: virtualJoins?.length ? virtualJoins : undefined,
    queryType,
    measures: queryType === 'aggregate'
      ? spec.measures.map(m => ({
          field: m.field,
          aggregation: m.aggregation,
          alias: measureKey(m),
        }))
      : undefined,
    sorting,
    limit: spec.limit,
  };

  return {
    queryType,
    soqlPlan: plan,
    clientAggregation,
    measures: spec.measures,
    dimensions: spec.dimensions,
  };
}

// ── Pushdown checks ────────────────────────────────────────

function canPushdownDimensions(
  dimensions: string[],
  meta?: Record<string, any>
): boolean {
  return dimensions.every(dim => {
    const m = meta?.[dim];
    if (m?.isVirtual) return false;
    if (m?.isChild) return false;
    return true;
  });
}

function canPushdownMeasures(
  measures: MeasureSpec[],
  meta?: Record<string, any>
): boolean {
  return measures.every(m => {
    if (m.field === '*' || m.field === 'Id') return true;
    // Parent lookup fields can't be aggregated in SOQL
    if (m.field.includes('.')) return false;
    const fm = meta?.[m.field];
    if (fm?.isVirtual || fm?.isChild) return false;
    return true;
  });
}

function canPushdownFilter(
  filter: FilterSpec,
  meta?: Record<string, any>
): boolean {
  const fm = meta?.[filter.field];
  if (fm?.isVirtual) return false;
  if (fm?.isChild) return false;
  return true;
}

// ── Operator mapping ───────────────────────────────────────

function mapOperator(f: FilterSpec): string {
  if (f.operator === 'not_contains') return 'LIKE'; // wrapped with NOT
  return SOQL_OP[f.operator] || '=';
}

function formatValue(f: FilterSpec): any {
  const { operator, value } = f;

  if (operator === 'is_null' || operator === 'is_not_null') return null;
  if (operator === 'contains' || operator === 'not_contains') return `%${value}%`;
  if (operator === 'starts_with') return `${value}%`;
  if (operator === 'in' || operator === 'not_in') {
    return Array.isArray(value) ? value : [value];
  }
  return value;
}

