'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  RefreshCw,
  AlertCircle,
  MoreVertical,
  Edit3,
  Trash2,
  Maximize2,
  Minimize2,
  ExternalLink,
  Download,
  Settings,
  BarChart3,
  TrendingUp,
  Hash,
  Table as TableIcon,
  Layout,
  FileText,
  MousePointerClick,
} from 'lucide-react';
import { PivotTable } from './PivotTable';
import { ChartRenderer } from './ChartRenderer';
import {
  DashboardWidget as DashboardWidgetType,
  WidgetPosition,
  CrossFilterEvent,
  WidgetFilter,
} from '@/lib/dashboard-spec';
import { migrateSpecV1, ReportSpec, measureKey } from '@/lib/report-spec';
import { aggregateRows, formatMeasureValue } from '@/lib/aggregation-engine';

interface DashboardWidgetProps {
  widget: DashboardWidgetType;
  position: WidgetPosition;
  editable?: boolean;
  crossFilters?: CrossFilterEvent | null;
  onCrossFilter?: (event: CrossFilterEvent) => void;
  onEdit?: (widgetId: string) => void;
  onRemove?: (widgetId: string) => void;
  onExport?: (widgetId: string) => void;
}

// VIEW TYPE ICONS
const VIEW_ICON: Record<string, any> = {
  table: TableIcon,
  summary: Layout,
  bar: BarChart3,
  line: TrendingUp,
  kpi: Hash,
};

export const DashboardWidgetComponent: React.FC<DashboardWidgetProps> = ({
  widget,
  position,
  editable = false,
  crossFilters,
  onCrossFilter,
  onEdit,
  onRemove,
  onExport,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any[]>([]);
  const [report, setReport] = useState<any>(null);
  const [fieldLabels, setFieldLabels] = useState<Record<string, string>>({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  // Normalized spec
  const spec: ReportSpec | null = useMemo(() => {
    if (!report?.spec) return null;
    const s = report.spec.version === 2 ? report.spec : migrateSpecV1(report.spec);
    // Apply view type override
    if (widget.viewTypeOverride) {
      return { ...s, viewType: widget.viewTypeOverride };
    }
    return s;
  }, [report, widget.viewTypeOverride]);

  // Chart data (aggregated)
  const chartData = useMemo(() => {
    if (!spec || !['bar', 'line', 'kpi'].includes(spec.viewType)) return [];
    if (data.length === 0 || spec.measures.length === 0) return [];
    if (data[0] && data[0][measureKey(spec.measures[0])] != null) return data;
    return aggregateRows(data, spec.dimensions, spec.measures);
  }, [data, spec]);

  // Load and execute report
  const executeReport = useCallback(async () => {
    if (!widget.reportId) return;
    setLoading(true);
    setError(null);

    try {
      // 1. Fetch report details
      const reportRes = await fetch('/api/reports');
      const reports = await reportRes.json();
      const currentReport = reports.find((r: any) => r.id === widget.reportId);
      if (!currentReport) throw new Error('Report not found');

      setReport(currentReport);

      // 2. Fetch field labels
      const metaRes = await fetch(
        `/api/metadata?sourceId=${currentReport.datasource_id}&object=${currentReport.report_types?.base_object || ''}`
      );
      const metaData = await metaRes.json();
      const labels: Record<string, string> = {};
      if (metaData.fields) {
        metaData.fields.forEach((f: any) => { labels[f.name] = f.label; });
      }
      setFieldLabels(labels);

      // 3. Get data source credentials
      const dsRes = await fetch('/api/data-sources');
      const sources = await dsRes.json();
      const source = (sources || []).find((s: any) => s.id === currentReport.datasource_id);
      if (!source) throw new Error('Data source not found');

      // 4. Build spec with cross-filter overrides
      let execSpec = currentReport.spec.version === 2
        ? currentReport.spec
        : migrateSpecV1(currentReport.spec);

      // Apply widget filter overrides
      if (widget.filterOverrides?.length) {
        const additionalFilters = widget.filterOverrides.map((f: WidgetFilter, i: number) => ({
          id: `widget-override-${i}`,
          field: f.field,
          operator: f.operator,
          value: f.value,
        }));
        execSpec = { ...execSpec, filters: [...(execSpec.filters || []), ...additionalFilters] };
      }

      // Apply cross-filters from other widgets
      if (crossFilters && crossFilters.sourceWidgetId !== widget.id) {
        const crossFilterSpecs = crossFilters.filters.map((f, i) => ({
          id: `cross-${i}`,
          field: f.field,
          operator: f.operator === 'in' ? 'in' : 'equals',
          value: f.value,
        }));
        execSpec = { ...execSpec, filters: [...(execSpec.filters || []), ...crossFilterSpecs] };
      }

      // 5. Execute query
      const reportType = currentReport.report_types;
      if (!reportType?.base_object) {
        throw new Error(`Report "${currentReport.name}" is missing its Report Type configuration. Please re-save the report.`);
      }
      
      // Build fieldMetadata from native joins
      const nativeMeta = reportType.config?.joins?.reduce((acc: any, j: any) => {
        acc[j.relationshipName] = { isChild: j.isChild };
        return acc;
      }, {}) || {};

      // Build fieldMetadata for virtual join fields
      // Virtual join fields in the spec look like "VirtualJoinName.FieldName"
      // e.g., "Opportunity to Field Tracker.Field_Name_c__c"
      const virtualJoins = reportType.config?.virtualJoins || [];
      const allColumns = [
        ...(execSpec.columns || []),
        ...(execSpec.dimensions || []),
        ...(execSpec.measures || []).map((m: any) => m.field).filter((f: string) => f !== '*'),
      ];

      // Recursively collect VJ name prefixes
      const collectVJPrefixes = (vjs: any[], parentPrefix?: string) => {
        for (const vj of vjs) {
          const prefix = parentPrefix ? `${parentPrefix}.${vj.name}` : vj.name;
          allColumns.forEach((col: string) => {
            if (col.startsWith(prefix + '.')) {
              nativeMeta[col] = { isVirtual: true, virtualJoinId: vj.id };
            }
          });
          if (vj.children?.length) collectVJPrefixes(vj.children, prefix);
        }
      };
      collectVJPrefixes(virtualJoins);

      const queryBody: any = {
        credentials: source.config,
        sourceType: source.type,
        sourceId: source.id,
        baseObject: reportType.base_object,
        fieldMetadata: nativeMeta,
        virtualJoins,
      };

      if (execSpec.version === 2) {
        queryBody.spec = execSpec;
      } else {
        queryBody.plan = {
          baseObject: reportType?.base_object,
          fields: execSpec.columns || execSpec.fields || [],
          filters: execSpec.filters || [],
          fieldMetadata: queryBody.fieldMetadata,
          virtualJoins: queryBody.virtualJoins,
          limit: execSpec.limit || 2000,
        };
      }

      const queryRes = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(queryBody),
      });

      const queryResult = await queryRes.json();
      if (queryResult.error) throw new Error(queryResult.error);

      // Flatten data
      const flatData = (queryResult.data || []).map((record: any) => flattenRecord(record));
      setData(flatData);
      setLastRefresh(new Date());
    } catch (err: any) {
      setError(err.message || 'Failed to load widget');
    } finally {
      setLoading(false);
    }
  }, [widget.reportId, widget.filterOverrides, widget.id, crossFilters]);

  // Auto-execute on mount and when cross-filters change
  useEffect(() => {
    if (widget.reportId) {
      executeReport();
    }
  }, [widget.reportId, crossFilters]);

  // Handle chart click for cross-filtering
  const handleChartClick = useCallback(
    (payload: any) => {
      if (!onCrossFilter || !spec) return;
      const dimension = spec.dimensions[0];
      if (!dimension || !payload) return;

      const value = payload[dimension] || payload.name || payload.payload?.[dimension];
      if (!value) return;

      onCrossFilter({
        sourceWidgetId: widget.id,
        filters: [{ field: dimension, operator: 'equals', value }],
      });
    },
    [onCrossFilter, widget.id, spec]
  );

  // ── Render content based on widget type ───────────────────
  const renderContent = () => {
    // Text block
    if (widget.type === 'text_block') {
      return (
        <div className="p-4 prose prose-sm max-w-none text-slate-700">
          {widget.textContent || <span className="text-slate-400 italic">Click to add text...</span>}
        </div>
      );
    }

    // Metric card (standalone)
    if (widget.type === 'metric_card' && !widget.reportId) {
      return (
        <div className="flex items-center justify-center h-full p-6">
          <div className="text-center">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              {widget.title}
            </p>
            <p className="text-4xl font-black text-slate-900 tabular-nums">
              {formatMeasureValue(data.length, widget.metricFormat || 'number')}
            </p>
          </div>
        </div>
      );
    }

    // Loading state
    if (loading) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <RefreshCw className="w-6 h-6 text-violet-400 animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-400">Loading data...</p>
          </div>
        </div>
      );
    }

    // Error state
    if (error) {
      return (
        <div className="flex items-center justify-center h-full p-4">
          <div className="text-center max-w-[200px]">
            <AlertCircle className="w-6 h-6 text-red-400 mx-auto mb-2" />
            <p className="text-xs text-red-600 font-medium">Error</p>
            <p className="text-[10px] text-red-400 mt-1 break-words">{error}</p>
            <button
              onClick={executeReport}
              className="mt-3 px-3 py-1 bg-red-50 text-red-600 rounded-md text-[10px] font-semibold hover:bg-red-100"
            >
              Retry
            </button>
          </div>
        </div>
      );
    }

    // No report linked
    if (!widget.reportId) {
      return (
        <div className="flex items-center justify-center h-full p-4">
          <div className="text-center">
            <FileText className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-400">No report linked</p>
          </div>
        </div>
      );
    }

    // No data
    if (data.length === 0) {
      return (
        <div className="flex items-center justify-center h-full p-4">
          <div className="text-center">
            <TableIcon className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-400">No data available</p>
          </div>
        </div>
      );
    }

    if (!spec) return null;

    // Render based on view type
    const viewType = widget.viewTypeOverride || spec.viewType;

    if (viewType === 'bar' || viewType === 'line' || viewType === 'kpi') {
      return (
        <div className="p-2 h-full">
          <ChartRenderer
            viewType={viewType}
            data={chartData}
            dimensions={spec.dimensions}
            measures={spec.measures}
            labels={fieldLabels}
          />
        </div>
      );
    }

    // Table / Summary
    return (
      <div className="h-full overflow-auto">
        <PivotTable
          data={data}
          rows={spec.dimensions}
          columns={spec.columns}
          measures={spec.measures}
          labels={fieldLabels}
          showSubtotals={spec.showSubtotals}
          showGrandTotal={spec.showGrandTotal}
        />
      </div>
    );
  };

  const ViewIcon = VIEW_ICON[spec?.viewType || widget.viewTypeOverride || 'table'] || TableIcon;

  return (
    <div className="flex flex-col h-full">
      {/* Widget header */}
      {widget.showHeader !== false && (
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50/50 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <ViewIcon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <h3 className="text-xs font-bold text-slate-700 truncate">{widget.title}</h3>
            {crossFilters && crossFilters.sourceWidgetId !== widget.id && (
              <span className="flex items-center gap-0.5 text-[9px] font-bold text-violet-600 bg-violet-50 px-1.5 py-0.5 rounded-full flex-shrink-0">
                <MousePointerClick className="w-2.5 h-2.5" />
                Filtered
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            {lastRefresh && (
              <span className="text-[9px] text-slate-400 mr-1">
                {lastRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <button
              onClick={executeReport}
              className="p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-all"
              title="Refresh"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {/* Menu */}
            <div className="relative">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-all"
              >
                <MoreVertical className="w-3 h-3" />
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl z-50 py-1 w-36">
                    {widget.reportId && (
                      <a
                        href={`/reports/run?reportId=${widget.reportId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 w-full"
                        onClick={() => setMenuOpen(false)}
                      >
                        <ExternalLink className="w-3 h-3 text-slate-400" /> Open Report
                      </a>
                    )}
                    <button
                      onClick={() => { executeReport(); setMenuOpen(false); }}
                      className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 w-full"
                    >
                      <RefreshCw className="w-3 h-3 text-slate-400" /> Refresh
                    </button>
                    {onExport && (
                      <button
                        onClick={() => { onExport(widget.id); setMenuOpen(false); }}
                        className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 w-full"
                      >
                        <Download className="w-3 h-3 text-slate-400" /> Export CSV
                      </button>
                    )}
                    {editable && (
                      <>
                        <div className="border-t border-slate-100 my-1" />
                        {onEdit && (
                          <button
                            onClick={() => { onEdit(widget.id); setMenuOpen(false); }}
                            className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 w-full"
                          >
                            <Edit3 className="w-3 h-3 text-slate-400" /> Configure
                          </button>
                        )}
                        {onRemove && (
                          <button
                            onClick={() => { onRemove(widget.id); setMenuOpen(false); }}
                            className="flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 w-full"
                          >
                            <Trash2 className="w-3 h-3" /> Remove
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Widget body */}
      <div className="flex-1 overflow-hidden">
        {renderContent()}
      </div>
    </div>
  );
};

// ── CSV Export helper ───────────────────────────────────────
export function exportWidgetCSV(data: any[], columns: string[], labels: Record<string, string>, title: string) {
  if (!data.length) return;

  const headers = columns.map(col => labels[col] || col);
  const csvRows = [
    headers.join(','),
    ...data.map(row =>
      columns.map(col => {
        const val = row[col];
        if (val == null) return '';
        const str = String(val);
        // Escape commas and quotes
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      }).join(',')
    ),
  ];

  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.replace(/[^a-z0-9]/gi, '_')}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Helper: Flatten nested Salesforce record ────────────────
function flattenRecord(record: any, prefix = ''): any {
  const flat: any = {};
  if (!record || typeof record !== 'object') return flat;

  for (const [key, value] of Object.entries(record)) {
    if (key === 'attributes') continue;
    const fullKey = prefix ? `${prefix}.${key}` : key;

    if (value && typeof value === 'object' && !Array.isArray(value) && (value as any).records) {
      // Child relationship (subquery)
      const childRecords = (value as any).records || [];
      childRecords.forEach((child: any) => {
        for (const [ck, cv] of Object.entries(child)) {
          if (ck === 'attributes') continue;
          const childKey = `${fullKey}.${ck}`;
          flat[childKey] = flat[childKey] || cv;
        }
      });
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      // Parent lookup
      const nested = flattenRecord(value, fullKey);
      Object.assign(flat, nested);
    } else {
      flat[fullKey] = value;
    }
  }
  return flat;
}

