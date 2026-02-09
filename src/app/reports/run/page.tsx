'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  RefreshCw,
  ArrowLeft,
  FileText,
  Database,
  Layout,
  AlertCircle,
  BarChart3,
  TrendingUp,
  Hash,
  Table as TableIcon,
  Download,
} from 'lucide-react';
import { PivotTable } from '@/components/PivotTable';
import { ChartRenderer } from '@/components/ChartRenderer';
import { migrateSpecV1, ReportSpec, ViewType, measureKey } from '@/lib/report-spec';
import { aggregateRows } from '@/lib/aggregation-engine';

const VIEW_ICONS: Record<string, any> = {
  table: TableIcon,
  summary: Layout,
  bar: BarChart3,
  line: TrendingUp,
  kpi: Hash,
};

function ReportRunContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const reportId = searchParams.get('reportId');

  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [report, setReport] = useState<any>(null);
  const [data, setData] = useState<any[]>([]);
  const [fieldLabels, setFieldLabels] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<any>({});

  // Normalized spec
  const spec: ReportSpec | null = useMemo(() => {
    if (!report?.spec) return null;
    return report.spec.version === 2 ? report.spec : migrateSpecV1(report.spec);
  }, [report]);

  // Chart data (aggregated from raw data or passed through)
  const chartData = useMemo(() => {
    if (!spec || !['bar', 'line', 'kpi'].includes(spec.viewType)) return [];
    if (data.length === 0 || spec.measures.length === 0) return [];
    // If already aggregated by backend, use directly
    if (meta?.aggregated) return data;
    // If data has measure keys, it's already aggregated
    if (data[0] && data[0][measureKey(spec.measures[0])] != null) return data;
    // Aggregate client-side
    return aggregateRows(data, spec.dimensions, spec.measures);
  }, [data, spec, meta]);

  useEffect(() => {
    if (!reportId) return;

    async function loadReport() {
      setLoading(true);
      try {
        // 1. Fetch report details
        const res = await fetch(`/api/reports`);
        const reports = await res.json();
        const currentReport = reports.find((r: any) => r.id === reportId);
        if (!currentReport) throw new Error('Report not found');
        setReport(currentReport);

        // 2. Fetch metadata for labels
        const metaRes = await fetch(`/api/metadata?sourceId=${currentReport.datasource_id}&object=${currentReport.report_types.base_object}`);
        const metaData = await metaRes.json();

        const labels: Record<string, string> = {};
        if (metaData.fields) {
          metaData.fields.forEach((f: any) => {
            labels[f.name] = f.label;
          });
        }

        // Native join labels
        if (currentReport.report_types.config?.joins) {
          for (const join of currentReport.report_types.config.joins) {
            const relatedObject = join.relatedObject || join.childObject;
            const joinMetaRes = await fetch(`/api/metadata?sourceId=${currentReport.datasource_id}&object=${relatedObject}`);
            const joinMeta = await joinMetaRes.json();
            if (joinMeta.fields) {
              joinMeta.fields.forEach((f: any) => {
                const fullApiName = `${join.name || join.relationshipName}.${f.name}`;
                labels[fullApiName] = `${relatedObject}: ${f.label}`;
              });
            }
          }
        }

        // Virtual join labels
        if (currentReport.report_types.config?.virtualJoins) {
          const fetchVJLabels = async (vjs: any[], parentPrefix?: string) => {
            for (const vj of vjs) {
              try {
                const vjRes = await fetch(`/api/metadata?sourceId=${currentReport.datasource_id}&object=${vj.targetObject}`);
                const vjMeta = await vjRes.json();
                if (vjMeta.fields) {
                  const prefix = parentPrefix ? `${parentPrefix}.${vj.name}` : vj.name;
                  vjMeta.fields.forEach((f: any) => {
                    labels[`${prefix}.${f.name}`] = `⚡ ${vj.name}: ${f.label}`;
                  });
                  if (vj.children?.length) await fetchVJLabels(vj.children, prefix);
                }
              } catch (err) {
                console.error(`Failed to fetch labels for VJ ${vj.name}:`, err);
              }
            }
          };
          await fetchVJLabels(currentReport.report_types.config.virtualJoins);
        }

        // Add measure key labels
        const rSpec = currentReport.spec?.version === 2 ? currentReport.spec : migrateSpecV1(currentReport.spec);
        if (rSpec.measures) {
          rSpec.measures.forEach((m: any) => {
            const key = measureKey(m);
            labels[key] = m.label || `${m.aggregation} of ${labels[m.field] || m.field}`;
          });
        }

        setFieldLabels(labels);
        runReport(currentReport);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadReport();
  }, [reportId]);

  const runReport = async (reportToRun = report) => {
    if (!reportToRun) return;
    setExecuting(true);
    setError(null);
    try {
      const res = await fetch(`/api/reports/run?reportId=${reportToRun.id}`);
      const result = await res.json();

      if (result.error) throw new Error(result.error);

      setMeta(result.meta || {});

      // If already aggregated, use directly
      if (result.meta?.aggregated) {
        setData(result.data || []);
        return;
      }

      // Flatten raw records
      const rawRecords = result.data || [];
      const rSpec = reportToRun.spec?.version === 2 ? reportToRun.spec : migrateSpecV1(reportToRun.spec);
      const selectedFields = [...(rSpec.columns || []), ...(rSpec.dimensions || [])];
      // Include measure fields for client aggregation
      if (rSpec.measures) {
        rSpec.measures.forEach((m: any) => { if (m.field !== '*') selectedFields.push(m.field); });
      }
      const uniqueFields = Array.from(new Set(selectedFields));

      const flattened = rawRecords.map((record: any) => {
        const flat: any = {};

        const extractValue = (obj: any, path: string): any => {
          if (obj.hasOwnProperty(path)) return obj[path];
          const parts = path.split('.');
          let current = obj;
          for (const part of parts) {
            if (current === null || current === undefined) return null;
            current = current[part];
          }
          return current;
        };

        uniqueFields.forEach((fieldName: string) => {
          flat[fieldName] = extractValue(record, fieldName);
        });

        // Child relationships
        Object.keys(record).forEach(key => {
          const val = record[key];
          if (val && typeof val === 'object' && val.records && Array.isArray(val.records)) {
            const firstChild = val.records[0];
            if (firstChild) {
              Object.keys(firstChild).forEach(childKey => {
                if (childKey !== 'attributes') {
                  const childVal = firstChild[childKey];
                  if (childVal && typeof childVal === 'object' && !Array.isArray(childVal) && !childVal.records) {
                    Object.keys(childVal).forEach(nk => {
                      if (nk !== 'attributes') flat[`${key}.${childKey}.${nk}`] = childVal[nk];
                    });
                  } else if (!childVal?.records) {
                    flat[`${key}.${childKey}`] = childVal;
                  }
                }
              });
            }
          }
        });

        return flat;
      });

      setData(flattened);
    } catch (err: any) {
      setError(`Execution failed: ${err.message}`);
    } finally {
      setExecuting(false);
    }
  };

  // Export to CSV
  const exportCSV = () => {
    if (!data.length || !spec) return;
    const cols = [...spec.columns, ...spec.dimensions, ...spec.measures.map(m => measureKey(m))];
    const uniqueCols = Array.from(new Set(cols));
    const header = uniqueCols.map(c => fieldLabels[c] || c).join(',');
    const rows = data.map(r => uniqueCols.map(c => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','));
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report?.name || 'report'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="p-20 text-center animate-pulse text-slate-400 italic">Loading Report...</div>;
  if (error && !report) return (
    <div className="p-20 text-center space-y-4">
      <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
      <h2 className="text-xl font-bold text-slate-900">Error</h2>
      <p className="text-slate-500">{error}</p>
      <button onClick={() => router.back()} className="text-blue-600 font-bold hover:underline">Go Back</button>
    </div>
  );

  const ViewIcon = VIEW_ICONS[spec?.viewType || 'table'] || TableIcon;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* ── Header ──────────────────────────────────────── */}
      <header className="bg-white border-b border-slate-200 px-8 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={() => router.push('/reports')} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-500" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{report?.name}</h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1">
                <ViewIcon className="w-3 h-3" /> {spec?.viewType || 'table'}
              </span>
              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                {report?.report_types?.name}
              </span>
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <Database className="w-3 h-3" /> {report?.data_sources?.name}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={exportCSV}
            disabled={data.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all disabled:opacity-40"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            onClick={() => runReport()}
            disabled={executing}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${executing ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            onClick={() => router.push(`/reports/new?typeId=${report.report_type_id}&editId=${report.id}`)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition-all shadow-md shadow-blue-200"
          >
            Edit Report
          </button>
        </div>
      </header>

      {/* ── Error banner ────────────────────────────────── */}
      {error && (
        <div className="bg-red-50 border-b border-red-200 px-8 py-3 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-500" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* ── Main Content ────────────────────────────────── */}
      <main className="p-8 max-w-[1600px] mx-auto">
        {/* Stats bar */}
        <div className="flex items-center gap-4 mb-6">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">
            {meta?.aggregated ? 'Aggregated' : 'Live'} Results — {data.length} {meta?.aggregated ? 'groups' : 'records'}
          </span>
          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
            Real-time Salesforce Data
          </span>
          {spec?.measures?.length ? (
            <span className="text-[10px] font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
              {spec.measures.map(m => `${m.aggregation}(${m.field === '*' ? '*' : fieldLabels[m.field] || m.field})`).join(' · ')}
            </span>
          ) : null}
        </div>

        {/* ── Table / Summary View ──────────────────────── */}
        {(!spec || spec.viewType === 'table' || spec.viewType === 'summary' || spec.viewType === 'matrix') && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <PivotTable
              data={data}
              rows={spec?.dimensions || []}
              columns={[...(spec?.columns || report?.spec?.fields || []), ...(spec?.measures || []).map(m => measureKey(m))]}
              measures={spec?.measures || []}
              labels={fieldLabels}
              showSubtotals={spec?.showSubtotals ?? false}
              showGrandTotal={spec?.showGrandTotal ?? true}
            />
          </div>
        )}

        {/* ── Chart Views ───────────────────────────────── */}
        {spec && (spec.viewType === 'bar' || spec.viewType === 'line') && (
          chartData.length > 0 ? (
            <ChartRenderer
              viewType={spec.viewType}
              data={chartData}
              dimensions={spec.dimensions}
              measures={spec.measures}
              labels={fieldLabels}
            />
          ) : (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-20 text-center text-slate-400">
              {executing ? 'Loading chart data…' : 'No data available for chart. Check dimensions and measures.'}
            </div>
          )
        )}

        {/* ── KPI View ──────────────────────────────────── */}
        {spec?.viewType === 'kpi' && (
          chartData.length > 0 ? (
            <ChartRenderer
              viewType="kpi"
              data={chartData}
              dimensions={spec.dimensions}
              measures={spec.measures}
              labels={fieldLabels}
            />
          ) : (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-20 text-center text-slate-400">
              {executing ? 'Computing KPI values…' : 'No data available. Check measures.'}
            </div>
          )
        )}
      </main>
    </div>
  );
}

export default function ReportRunPage() {
  return (
    <Suspense fallback={<div className="p-20 text-center italic text-slate-400">Initializing Engine...</div>}>
      <ReportRunContent />
    </Suspense>
  );
}
