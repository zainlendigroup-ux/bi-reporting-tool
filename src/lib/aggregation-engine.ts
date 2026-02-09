// ──────────────────────────────────────────────────────────────
// Aggregation Engine — client-side fallback when SOQL
// GROUP BY isn't possible (virtual joins, child rels, etc.)
//
// Runs in Node (API routes) or browser (preview).
// ──────────────────────────────────────────────────────────────

import { MeasureSpec, measureKey } from './report-spec';

export interface AggregatedRow {
  _groupKey: string;
  _count: number;
  [key: string]: any;
}

// ── Aggregate detail rows by dimensions ────────────────────
export function aggregateRows(
  data: any[],
  dimensions: string[],
  measures: MeasureSpec[]
): AggregatedRow[] {
  if (!data.length) return [];

  const groups = new Map<string, any[]>();

  data.forEach(row => {
    const key = dimensions.map(d => String(row[d] ?? '')).join('|||');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  });

  const result: AggregatedRow[] = [];

  groups.forEach((rows, key) => {
    const aggregated: AggregatedRow = { _groupKey: key, _count: rows.length };

    // Copy dimension values from first row
    dimensions.forEach(dim => {
      aggregated[dim] = rows[0][dim];
    });

    // Compute each measure
    measures.forEach(measure => {
      aggregated[measureKey(measure)] = computeAggregate(rows, measure);
    });

    result.push(aggregated);
  });

  return result;
}

// ── Single aggregate computation ───────────────────────────
function computeAggregate(rows: any[], measure: MeasureSpec): number {
  switch (measure.aggregation) {
    case 'COUNT':
      return rows.length;

    case 'COUNT_DISTINCT': {
      const uniq = new Set(rows.map(r => r[measure.field]));
      return uniq.size;
    }

    case 'SUM':
      return rows.reduce((s, r) => s + (parseNum(r[measure.field])), 0);

    case 'AVG': {
      const valid = rows.filter(r => r[measure.field] != null && !isNaN(parseFloat(r[measure.field])));
      if (!valid.length) return 0;
      return valid.reduce((s, r) => s + parseNum(r[measure.field]), 0) / valid.length;
    }

    case 'MIN': {
      const vals = rows.map(r => parseNum(r[measure.field])).filter(v => !isNaN(v));
      return vals.length ? Math.min(...vals) : 0;
    }

    case 'MAX': {
      const vals = rows.map(r => parseNum(r[measure.field])).filter(v => !isNaN(v));
      return vals.length ? Math.max(...vals) : 0;
    }

    default:
      return 0;
  }
}

function parseNum(v: any): number {
  if (v == null) return 0;
  const n = typeof v === 'number' ? v : parseFloat(v);
  return isNaN(n) ? 0 : n;
}

// ── Subtotals for grouped detail data ──────────────────────
export function computeSubtotals(
  data: any[],
  groupField: string,
  numericColumns: string[]
): Map<string, Record<string, number>> {
  const groups = new Map<string, any[]>();

  data.forEach(row => {
    const key = String(row[groupField] ?? 'None');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  });

  const subtotals = new Map<string, Record<string, number>>();

  groups.forEach((rows, key) => {
    const totals: Record<string, number> = { _count: rows.length };

    numericColumns.forEach(col => {
      const vals = rows.map(r => parseNum(r[col])).filter(v => !isNaN(v) && v !== 0);
      if (vals.length > 0) {
        totals[col] = vals.reduce((a, b) => a + b, 0);
      }
    });

    subtotals.set(key, totals);
  });

  return subtotals;
}

// ── Grand totals ───────────────────────────────────────────
export function computeGrandTotals(
  data: any[],
  numericColumns: string[]
): Record<string, number> {
  const totals: Record<string, number> = { _count: data.length };

  numericColumns.forEach(col => {
    const vals = data.map(r => parseNum(r[col])).filter(v => !isNaN(v) && v !== 0);
    if (vals.length > 0) {
      totals[col] = vals.reduce((a, b) => a + b, 0);
    }
  });

  return totals;
}

// ── Format measure value for display ───────────────────────
export function formatMeasureValue(
  value: number | null | undefined,
  format?: string
): string {
  if (value == null || isNaN(value)) return '-';

  switch (format) {
    case 'currency':
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }).format(value);
    case 'percent':
      return new Intl.NumberFormat('en-US', {
        style: 'percent',
        minimumFractionDigits: 1,
      }).format(value / 100);
    case 'number':
    default:
      return new Intl.NumberFormat('en-US', {
        maximumFractionDigits: 2,
      }).format(value);
  }
}

