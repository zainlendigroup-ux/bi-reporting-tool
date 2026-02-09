// ──────────────────────────────────────────────────────────────
// Dashboard Spec — Phase 3: Interactivity & Dashboards
//
// Defines the contract for dashboard layout, widgets,
// cross-filtering events, and conditional formatting.
// ──────────────────────────────────────────────────────────────

// ── Grid Layout ─────────────────────────────────────────────
// 12-column grid. Each cell is ~1/12 of width. Rows auto-expand.
export interface WidgetPosition {
  widgetId: string;
  x: number;      // Column start (0–11)
  y: number;      // Row start (0-based)
  w: number;      // Width in columns (1–12)
  h: number;      // Height in row units (1 unit ≈ 200px)
}

// ── Widget Types ────────────────────────────────────────────
export type DashboardWidgetType =
  | 'report_table'      // PivotTable from a saved report
  | 'report_chart'      // Chart (bar/line/kpi) from a saved report
  | 'metric_card'       // Single KPI number
  | 'text_block'        // Static rich-text annotation
  | 'filter_control';   // Dashboard-level filter dropdown

// ── Widget Configuration ────────────────────────────────────
export interface DashboardWidget {
  id: string;
  type: DashboardWidgetType;
  title: string;

  // Report-linked widget fields
  reportId?: string;             // Linked saved report
  viewTypeOverride?: 'table' | 'summary' | 'bar' | 'line' | 'kpi';
  filterOverrides?: WidgetFilter[];   // Scoped filters for this widget only

  // Metric card fields
  metricField?: string;
  metricAggregation?: string;
  metricFormat?: 'number' | 'currency' | 'percent';
  metricColor?: string;

  // Text block fields
  textContent?: string;

  // Filter control fields
  filterField?: string;
  filterLabel?: string;
  filterSourceReportId?: string;

  // Conditional formatting rules
  conditionalFormats?: ConditionalFormatRule[];

  // Display
  showHeader?: boolean;
  borderColor?: string;
  backgroundColor?: string;
}

// ── Widget Filter (scoped per-widget) ───────────────────────
export interface WidgetFilter {
  field: string;
  operator: string;
  value: any;
}

// ── Dashboard Spec ──────────────────────────────────────────
export interface DashboardSpec {
  id?: string;
  name: string;
  description?: string;
  layout: WidgetPosition[];
  widgets: DashboardWidget[];
  globalFilters: GlobalFilter[];
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// ── Global Filters (apply to all widgets) ───────────────────
export interface GlobalFilter {
  id: string;
  field: string;
  label: string;
  operator: string;
  value: any;
  dataType?: string;
}

// ── Cross-Filter Event ──────────────────────────────────────
// Dispatched when user clicks a chart element or table cell
export interface CrossFilterEvent {
  sourceWidgetId: string;
  filters: Array<{
    field: string;
    operator: 'equals' | 'in';
    value: any;
  }>;
}

// ── Conditional Formatting ──────────────────────────────────
export type ConditionalFormatTarget = 'cell' | 'row' | 'column';
export type ConditionalFormatStyle = 'background' | 'text' | 'icon' | 'bar';

export interface ConditionalFormatRule {
  id: string;
  field: string;
  target: ConditionalFormatTarget;
  style: ConditionalFormatStyle;
  rules: ConditionalFormatCondition[];
}

export interface ConditionalFormatCondition {
  operator: 'greater_than' | 'less_than' | 'equals' | 'not_equals'
    | 'greater_equal' | 'less_equal' | 'between' | 'contains';
  value: any;
  value2?: any;       // For 'between'
  color: string;      // Hex color
  icon?: string;      // Lucide icon name
  label?: string;     // Tooltip text
}

// ── Drill-Down Config ───────────────────────────────────────
export interface DrillDownConfig {
  enabled: boolean;
  targetReportId?: string;        // Navigate to a different report
  expandInline?: boolean;         // Expand grouped row inline
  passFilters?: boolean;          // Pass current row context as filters
}

// ── Defaults ────────────────────────────────────────────────
export function createDefaultDashboard(): DashboardSpec {
  return {
    name: 'Untitled Dashboard',
    description: '',
    layout: [],
    widgets: [],
    globalFilters: [],
    isPublished: false,
  };
}

export function createDefaultWidget(type: DashboardWidgetType): DashboardWidget {
  const id = `widget-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    type,
    title: type === 'text_block' ? 'Text Block'
      : type === 'filter_control' ? 'Filter'
      : type === 'metric_card' ? 'Metric'
      : 'Report Widget',
    showHeader: true,
    conditionalFormats: [],
  };
}

export function createDefaultPosition(widgetId: string, layout: WidgetPosition[]): WidgetPosition {
  // Find next available row
  const maxY = layout.reduce((max, pos) => Math.max(max, pos.y + pos.h), 0);
  return {
    widgetId,
    x: 0,
    y: maxY,
    w: 6,  // Half width by default
    h: 2,  // 2 row units (~400px)
  };
}

// ── Size presets ────────────────────────────────────────────
export const WIDGET_SIZE_PRESETS = [
  { label: 'Small (1/4)', w: 3, h: 1 },
  { label: 'Medium (1/3)', w: 4, h: 2 },
  { label: 'Half', w: 6, h: 2 },
  { label: 'Wide (2/3)', w: 8, h: 2 },
  { label: 'Full Width', w: 12, h: 2 },
  { label: 'Tall Half', w: 6, h: 3 },
  { label: 'Full (Large)', w: 12, h: 3 },
] as const;

// ── Color palette for conditional formatting ────────────────
export const CF_COLORS = {
  green: { bg: '#dcfce7', text: '#166534', border: '#86efac' },
  yellow: { bg: '#fef9c3', text: '#854d0e', border: '#fde047' },
  red: { bg: '#fee2e2', text: '#991b1b', border: '#fca5a5' },
  blue: { bg: '#dbeafe', text: '#1e40af', border: '#93c5fd' },
  purple: { bg: '#f3e8ff', text: '#6b21a8', border: '#c4b5fd' },
  gray: { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' },
} as const;

