'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { computeSubtotals, computeGrandTotals, formatMeasureValue } from '@/lib/aggregation-engine';
import { ConditionalFormatRule } from '@/lib/dashboard-spec';
import { evaluateConditionalFormat, FormatIcon } from './ConditionalFormat';

interface PivotTableProps {
  data: any[];
  rows: string[];               // Grouping fields (dimensions)
  columns: string[];            // All columns to display
  measures: { field: string; aggregation: string; label?: string; format?: string }[];
  labels?: Record<string, string>;
  showSubtotals?: boolean;
  showGrandTotal?: boolean;
  conditionalFormats?: ConditionalFormatRule[];
  drillDownEnabled?: boolean;
  onDrillDown?: (groupKey: string, groupField: string, records: any[]) => void;
  onRowClick?: (record: any) => void;
  compact?: boolean;  // For dashboard widget mode
}

export const PivotTable: React.FC<PivotTableProps> = ({
  data = [],
  rows = [],
  columns = [],
  measures = [],
  labels = {},
  showSubtotals = true,
  showGrandTotal = true,
  conditionalFormats = [],
  drillDownEnabled = false,
  onDrillDown,
  onRowClick,
  compact = false,
}) => {
  const safeData = Array.isArray(data) ? data : [];
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  // Identify numeric columns for subtotal computation
  const numericColumns = useMemo(() => {
    if (safeData.length === 0) return [];
    return columns.filter(col => {
      const sample = safeData.find(r => r[col] != null);
      if (!sample) return false;
      const val = sample[col];
      return typeof val === 'number' || (!isNaN(parseFloat(val)) && isFinite(val));
    });
  }, [safeData, columns]);

  // Subtotals per group
  const subtotals = useMemo(() => {
    if (rows.length === 0 || !showSubtotals) return new Map();
    return computeSubtotals(safeData, rows[0], numericColumns);
  }, [safeData, rows, numericColumns, showSubtotals]);

  // Grand totals
  const grandTotals = useMemo(() => {
    if (!showGrandTotal) return {};
    return computeGrandTotals(safeData, numericColumns);
  }, [safeData, numericColumns, showGrandTotal]);

  // Group data
  const groups = useMemo(() => {
    if (rows.length === 0) return null;
    const groupField = rows[0];
    const map: Record<string, any[]> = {};
    safeData.forEach(record => {
      const key = String(record[groupField] ?? 'None');
      if (!map[key]) map[key] = [];
      map[key].push(record);
    });
    return map;
  }, [safeData, rows]);

  // Toggle group collapse
  const toggleGroup = (groupKey: string) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

  // Cell formatting helper
  const getCellStyle = (col: string, value: any): React.CSSProperties => {
    if (!conditionalFormats || conditionalFormats.length === 0) return {};
    const format = evaluateConditionalFormat(value, conditionalFormats, col);
    if (!format) return {};
    const style: React.CSSProperties = {};
    if (format.backgroundColor) style.backgroundColor = format.backgroundColor;
    if (format.color) style.color = format.color;
    return style;
  };

  const getCellIcon = (col: string, value: any): React.ReactNode | null => {
    if (!conditionalFormats || conditionalFormats.length === 0) return null;
    const format = evaluateConditionalFormat(value, conditionalFormats, col);
    if (!format?.icon) return null;
    return <FormatIcon icon={format.icon} color={format.color || '#64748b'} />;
  };

  const formatCell = (col: string, value: any): string => {
    if (value == null || value === '') return '-';
    if (typeof value === 'number') {
      return formatMeasureValue(value, 'number');
    }
    return String(value);
  };

  const cellPadding = compact ? 'py-1.5 px-3' : 'py-3 px-4';
  const fontSize = compact ? 'text-xs' : 'text-sm';
  const headerPadding = compact ? 'py-2 px-3' : 'py-3 px-4';

  const renderSubtotalRow = (groupKey: string) => {
    if (!showSubtotals) return null;
    const totals = subtotals.get(groupKey);
    if (!totals) return null;

    return (
      <tr className="bg-blue-50/40 font-semibold border-t border-blue-100">
        {columns.map((col, idx) => (
          <td key={col} className={`whitespace-nowrap ${cellPadding} text-xs text-blue-800 border-l border-blue-100/50 first:border-l-0`}>
            {idx === 0
              ? `Subtotal — ${labels[rows[0]] || rows[0]}: ${groupKey} (${totals._count})`
              : numericColumns.includes(col)
                ? formatMeasureValue(totals[col], 'number')
                : ''
            }
          </td>
        ))}
      </tr>
    );
  };

  const renderGroupedRows = () => {
    if (!groups) {
      // Flat table — no grouping
      return safeData.map((record, i) => (
        <tr
          key={i}
          className={`hover:bg-slate-50 transition-colors ${onRowClick ? 'cursor-pointer' : ''}`}
          onClick={() => onRowClick?.(record)}
        >
          {columns.map(col => {
            const cellStyle = getCellStyle(col, record[col]);
            const icon = getCellIcon(col, record[col]);
            return (
              <td
                key={col}
                className={`whitespace-nowrap ${cellPadding} ${fontSize} text-slate-600 border-l border-slate-100 first:border-l-0`}
                style={cellStyle}
              >
                <div className="flex items-center gap-1.5">
                  {icon}
                  <span>{formatCell(col, record[col])}</span>
                </div>
              </td>
            );
          })}
        </tr>
      ));
    }

    return Object.entries(groups).map(([groupVal, records], groupIdx) => {
      const isCollapsed = collapsedGroups.has(groupVal);

      return (
        <React.Fragment key={groupIdx}>
          {/* Group Header */}
          <tr
            className={`bg-slate-50/80 font-bold border-t border-slate-200 ${
              drillDownEnabled || true ? 'cursor-pointer hover:bg-slate-100' : ''
            }`}
            onClick={() => {
              toggleGroup(groupVal);
              if (drillDownEnabled && onDrillDown) {
                onDrillDown(groupVal, rows[0], records);
              }
            }}
          >
            <td colSpan={columns.length} className={`${cellPadding} ${fontSize} text-slate-900`}>
              <div className="flex items-center gap-1">
                {isCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span className="text-slate-500 text-xs font-medium mr-2">{labels[rows[0]] || rows[0]}:</span>
                {groupVal}
                <span className="ml-2 text-xs font-normal text-slate-400">({records.length})</span>
              </div>
            </td>
          </tr>

          {/* Detail Rows (collapsible) */}
          {!isCollapsed && records.map((record, i) => (
            <tr
              key={`${groupIdx}-${i}`}
              className={`hover:bg-slate-50 transition-colors ${onRowClick ? 'cursor-pointer' : ''}`}
              onClick={() => onRowClick?.(record)}
            >
              {columns.map(col => {
                const cellStyle = getCellStyle(col, record[col]);
                const icon = getCellIcon(col, record[col]);
                return (
                  <td
                    key={col}
                    className={`whitespace-nowrap ${cellPadding} ${fontSize} text-slate-600 border-l border-slate-100 first:border-l-0 pl-8`}
                    style={cellStyle}
                  >
                    <div className="flex items-center gap-1.5">
                      {icon}
                      <span>{formatCell(col, record[col])}</span>
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}

          {/* Subtotal */}
          {!isCollapsed && renderSubtotalRow(groupVal)}
        </React.Fragment>
      );
    });
  };

  return (
    <div className="overflow-x-auto bg-white">
      <table className="w-full text-left border-collapse min-w-full">
        <thead>
          <tr className="bg-slate-100/50 border-b border-slate-200">
            {columns.map(col => (
              <th key={col} className={`${headerPadding} text-xs font-bold text-slate-600 uppercase tracking-wider border-l border-slate-200 first:border-l-0`}>
                <div className="flex items-center justify-between group cursor-pointer">
                  {labels[col] || col}
                  <span className="text-[10px] text-slate-400 opacity-0 group-hover:opacity-100">▼</span>
                </div>
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {safeData.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="py-20 text-center text-slate-400 italic text-sm">
                No data available
              </td>
            </tr>
          ) : (
            renderGroupedRows()
          )}
        </tbody>

        {/* Grand Total Footer */}
        {safeData.length > 0 && showGrandTotal && (
          <tfoot>
            <tr className="bg-slate-100/80 font-bold border-t-2 border-slate-300">
              {columns.map((col, idx) => (
                <td key={col} className={`${cellPadding} ${fontSize} text-slate-900 border-l border-slate-200 first:border-l-0`}>
                  {idx === 0
                    ? `Grand Total (${grandTotals._count ?? safeData.length})`
                    : numericColumns.includes(col)
                      ? formatMeasureValue(grandTotals[col], 'number')
                      : ''
                  }
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};
