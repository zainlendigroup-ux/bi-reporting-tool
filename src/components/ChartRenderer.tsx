'use client';

import React from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { MeasureSpec, measureKey } from '@/lib/report-spec';
import { formatMeasureValue } from '@/lib/aggregation-engine';

const COLORS = [
  '#3b82f6', '#10b981', '#8b5cf6', '#f59e0b',
  '#ef4444', '#06b6d4', '#ec4899', '#6366f1',
];

interface ChartRendererProps {
  viewType: 'bar' | 'line' | 'kpi';
  data: any[];
  dimensions: string[];
  measures: MeasureSpec[];
  labels: Record<string, string>;
  chartConfig?: { stacked?: boolean; showLegend?: boolean };
  onBarClick?: (payload: any) => void;  // Cross-filter callback
}

// ── Bar Chart ──────────────────────────────────────────────
function BarChartView({ data, dimensions, measures, labels, chartConfig, onBarClick }: Omit<ChartRendererProps, 'viewType'>) {
  const xKey = dimensions[0] || '_groupKey';

  if (!data.length || !measures.length) {
    return <EmptyChart message="Add at least one dimension and one measure to render a bar chart." />;
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
      <ResponsiveContainer width="100%" height={420}>
        <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 11, fill: '#64748b' }}
            angle={-35}
            textAnchor="end"
            height={80}
            tickFormatter={(v) => truncate(String(v ?? ''), 20)}
          />
          <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => formatCompact(v)} />
          <Tooltip
            contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
            formatter={(value: any, name: any) => [
              formatMeasureValue(Number(value) || 0, 'number'),
              labels[String(name)] || String(name),
            ]}
            labelFormatter={(label) => labels[xKey] ? `${labels[xKey]}: ${label}` : String(label)}
          />
          {(chartConfig?.showLegend !== false) && <Legend wrapperStyle={{ fontSize: 11 }} />}
          {measures.map((m, i) => (
            <Bar
              key={measureKey(m)}
              dataKey={measureKey(m)}
              name={m.label || `${m.aggregation} of ${labels[m.field] || m.field}`}
              fill={COLORS[i % COLORS.length]}
              radius={[4, 4, 0, 0]}
              stackId={chartConfig?.stacked ? 'stack' : undefined}
              cursor={onBarClick ? 'pointer' : undefined}
              onClick={onBarClick ? (entry: any) => onBarClick(entry) : undefined}
            >
              {data.map((_, idx) => (
                <Cell key={idx} fill={measures.length === 1 ? COLORS[idx % COLORS.length] : COLORS[i % COLORS.length]} />
              ))}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
      {onBarClick && (
        <p className="text-[10px] text-slate-400 text-center mt-2 italic">
          Click a bar to cross-filter other widgets
        </p>
      )}
    </div>
  );
}

// ── Line Chart ─────────────────────────────────────────────
function LineChartView({ data, dimensions, measures, labels, chartConfig, onBarClick }: Omit<ChartRendererProps, 'viewType'>) {
  const xKey = dimensions[0] || '_groupKey';

  if (!data.length || !measures.length) {
    return <EmptyChart message="Add at least one dimension and one measure to render a line chart." />;
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
      <ResponsiveContainer width="100%" height={420}>
        <LineChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 11, fill: '#64748b' }}
            angle={-35}
            textAnchor="end"
            height={80}
            tickFormatter={(v) => truncate(String(v ?? ''), 20)}
          />
          <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => formatCompact(v)} />
          <Tooltip
            contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
            formatter={(value: any, name: any) => [
              formatMeasureValue(Number(value) || 0, 'number'),
              labels[String(name)] || String(name),
            ]}
          />
          {(chartConfig?.showLegend !== false) && <Legend wrapperStyle={{ fontSize: 11 }} />}
          {measures.map((m, i) => (
            <Line
              key={measureKey(m)}
              type="monotone"
              dataKey={measureKey(m)}
              name={m.label || `${m.aggregation} of ${labels[m.field] || m.field}`}
              stroke={COLORS[i % COLORS.length]}
              strokeWidth={2}
              dot={{ r: 4, fill: COLORS[i % COLORS.length] }}
              activeDot={onBarClick ? { r: 6, cursor: 'pointer', onClick: (_: any, entry: any) => onBarClick(entry?.payload) } : { r: 6 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      {onBarClick && (
        <p className="text-[10px] text-slate-400 text-center mt-2 italic">
          Click a data point to cross-filter other widgets
        </p>
      )}
    </div>
  );
}

// ── KPI Card ───────────────────────────────────────────────
function KPICardView({ data, measures, labels }: Omit<ChartRendererProps, 'viewType' | 'dimensions'>) {
  if (!measures.length) {
    return <EmptyChart message="Add at least one measure to display a KPI." />;
  }

  // For aggregate data, the value is in the first row under the measure key
  // For non-aggregate, sum all rows
  const computeValue = (m: MeasureSpec): number => {
    const key = measureKey(m);
    if (data.length === 1 && data[0][key] != null) {
      return data[0][key];
    }
    // Sum across all rows (if multiple groups)
    return data.reduce((sum, row) => sum + (parseFloat(row[key]) || 0), 0);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {measures.map((m, i) => {
        const value = computeValue(m);
        const fmt = m.format || (m.aggregation === 'COUNT' || m.aggregation === 'COUNT_DISTINCT' ? 'number' : 'number');

        return (
          <div
            key={measureKey(m)}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 flex flex-col items-center justify-center text-center"
          >
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
              style={{ backgroundColor: `${COLORS[i % COLORS.length]}15` }}
            >
              <div className="w-5 h-5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
            </div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              {m.label || `${m.aggregation} of ${labels[m.field] || m.field}`}
            </p>
            <p className="text-4xl font-black text-slate-900 tabular-nums">
              {formatMeasureValue(value, fmt)}
            </p>
            <p className="text-xs text-slate-400 mt-2">
              {data.length} group{data.length !== 1 ? 's' : ''}
            </p>
          </div>
        );
      })}
    </div>
  );
}

// ── Empty state ────────────────────────────────────────────
function EmptyChart({ message }: { message: string }) {
  return (
    <div className="bg-white rounded-xl border border-dashed border-slate-300 p-16 flex flex-col items-center justify-center text-center">
      <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 15l4-4 4 4 4-6 6 6" />
        </svg>
      </div>
      <p className="text-sm text-slate-500 max-w-xs">{message}</p>
    </div>
  );
}

// ── Helpers ────────────────────────────────────────────────
function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max) + '…' : s;
}

function formatCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

// ── Main router ────────────────────────────────────────────
export const ChartRenderer: React.FC<ChartRendererProps> = (props) => {
  switch (props.viewType) {
    case 'bar':
      return <BarChartView {...props} />;
    case 'line':
      return <LineChartView {...props} />;
    case 'kpi':
      return <KPICardView {...props} />;
    default:
      return null;
  }
};

export default ChartRenderer;

