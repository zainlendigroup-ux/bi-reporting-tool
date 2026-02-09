'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Database,
  ChevronRight,
  Plus,
  Save,
  RefreshCw,
  Search,
  Filter,
  Layout,
  Table as TableIcon,
  BarChart3,
  AlertCircle,
  ArrowLeft,
  X,
  ChevronDown,
  GripVertical,
  Settings,
  Undo2,
  Redo2,
  Play,
  Edit2,
  TrendingUp,
  Hash,
  ArrowUpDown,
} from 'lucide-react';
import { PivotTable } from '@/components/PivotTable';
import { ChartRenderer } from '@/components/ChartRenderer';
import { FilterBuilder } from '@/components/FilterBuilder';
import { useToast } from '@/components/Toast';
import {
  ViewType,
  MeasureSpec,
  FilterSpec,
  SortSpec,
  measureKey,
  migrateSpecV1,
  NUMERIC_SF_TYPES,
} from '@/lib/report-spec';
import { aggregateRows } from '@/lib/aggregation-engine';

// ── View type options ──────────────────────────────────────
const VIEW_TYPES: { key: ViewType; label: string; icon: any }[] = [
  { key: 'table', label: 'Table', icon: TableIcon },
  { key: 'summary', label: 'Summary', icon: Layout },
  { key: 'bar', label: 'Bar', icon: BarChart3 },
  { key: 'line', label: 'Line', icon: TrendingUp },
  { key: 'kpi', label: 'KPI', icon: Hash },
];

function ReportBuilderContent() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const typeId = searchParams.get('typeId');
  const editId = searchParams.get('editId');

  // ── Core state ───────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [reportType, setReportType] = useState<any>(null);
  const [availableFields, setAvailableFields] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [fieldLabels, setFieldLabels] = useState<Record<string, string>>({});
  const [previewData, setData] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reportName, setReportName] = useState('New Report');
  const [isSavingReport, setIsSavingReport] = useState(false);
  const [isFieldsVisible, setIsFieldsVisible] = useState(false);

  // ── V2 spec state ────────────────────────────────────────
  const [viewType, setViewType] = useState<ViewType>('table');
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [groupRows, setGroupRows] = useState<string[]>([]);
  const [measures, setMeasures] = useState<MeasureSpec[]>([]);
  const [filters, setFilters] = useState<FilterSpec[]>([]);
  const [sorting, setSorting] = useState<SortSpec[]>([]);
  const [showSubtotals, setShowSubtotals] = useState(false);
  const [showGrandTotal, setShowGrandTotal] = useState(true);

  // ── UI state ─────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'outline' | 'filters'>('outline');
  const [groupSearch, setGroupSearch] = useState('');
  const [columnSearch, setColumnSearch] = useState('');
  const [measureSearch, setMeasureSearch] = useState('');
  const [sortSearch, setSortSearch] = useState('');

  // ════════════════════════════════════════════════════════
  // 1. Load Metadata & Existing Report
  // ════════════════════════════════════════════════════════
  useEffect(() => {
    if (!typeId) return;

    async function loadMetadata() {
      setLoading(true);
      try {
        const typeRes = await fetch(`/api/report-types`);
        const types = await typeRes.json();
        const currentType = types.find((t: any) => t.id === typeId);
        if (!currentType) throw new Error('Report Type not found');
        setReportType(currentType);

        if (!currentType.base_object) throw new Error('Base object is missing');

        const metaRes = await fetch(`/api/metadata?sourceId=${currentType.datasource_id}&object=${currentType.base_object}`);
        const meta = await metaRes.json();
        let allFields = (meta.fields || []).map((f: any) => ({ ...f, objectName: currentType.base_object }));

        // RecordType.Name helper
        const addRecordTypeField = (fields: any[], objectName: string, prefix?: string) => {
          const hasRecordType = fields.some((f: any) => f.name === 'RecordTypeId' || f.name.endsWith('.RecordTypeId'));
          if (hasRecordType) {
            const fieldName = prefix ? `${prefix}.RecordType.Name` : 'RecordType.Name';
            const labelPrefix = prefix ? `${objectName}: ` : '';
            fields.push({
              name: fieldName,
              label: `${labelPrefix}Record Type Name`,
              type: 'string',
              objectName,
              relationshipName: prefix,
              isChild: false,
              isRecordType: true,
            });
          }
          return fields;
        };

        allFields = addRecordTypeField(allFields, currentType.base_object);

        // Native joins
        if (currentType.config?.joins) {
          for (const join of currentType.config.joins) {
            const relatedObjectName = join.relatedObject || join.childObject;
            const joinMetaRes = await fetch(`/api/metadata?sourceId=${currentType.datasource_id}&object=${relatedObjectName}`);
            const joinMeta = await joinMetaRes.json();
            if (joinMeta.fields) {
              const isChild = join.isChild === true;
              const prefix = join.name || join.relationshipName;
              let joinedFields = joinMeta.fields.map((f: any) => ({
                ...f,
                name: `${prefix}.${f.name}`,
                label: `${relatedObjectName}: ${f.label}`,
                objectName: relatedObjectName,
                relationshipName: prefix,
                isChild,
              }));
              const hasRecordType = joinMeta.fields.some((f: any) => f.name === 'RecordTypeId');
              if (hasRecordType) {
                joinedFields.push({
                  name: `${prefix}.RecordType.Name`,
                  label: `${relatedObjectName}: Record Type Name`,
                  type: 'string',
                  objectName: relatedObjectName,
                  relationshipName: prefix,
                  isChild,
                  isRecordType: true,
                });
              }
              allFields = [...allFields, ...joinedFields];
            }
          }
        }

        // Virtual joins
        if (currentType.config?.virtualJoins) {
          const fetchVJ = async (vjs: any[], parentPrefix?: string) => {
            for (const vj of vjs) {
              try {
                const vjMetaRes = await fetch(`/api/metadata?sourceId=${currentType.datasource_id}&object=${vj.targetObject}`);
                const vjMeta = await vjMetaRes.json();
                if (vjMeta.fields) {
                  const prefix = parentPrefix ? `${parentPrefix}.${vj.name}` : vj.name;
                  const vjFields = vjMeta.fields.map((f: any) => ({
                    ...f,
                    name: `${prefix}.${f.name}`,
                    label: `⚡ ${vj.name}: ${f.label}`,
                    objectName: vj.targetObject,
                    relationshipName: prefix,
                    isChild: false,
                    isVirtual: true,
                    virtualJoinId: vj.id,
                  }));
                  allFields = [...allFields, ...vjFields];
                  if (vj.children?.length) await fetchVJ(vj.children, prefix);
                }
              } catch (err) {
                console.error(`Failed to fetch virtual join fields for ${vj.name}:`, err);
              }
            }
          };
          await fetchVJ(currentType.config.virtualJoins);
        }

        const labels: Record<string, string> = {};
        allFields.forEach((f: any) => (labels[f.name] = f.label));
        setFieldLabels(labels);
        setAvailableFields(allFields);

        // Load existing report if editing
        if (editId) {
          const reportRes = await fetch(`/api/reports`);
          const reports = await reportRes.json();
          const existing = reports.find((r: any) => r.id === editId);
          if (existing) {
            setReportName(existing.name);
            const spec = existing.spec?.version === 2 ? existing.spec : migrateSpecV1(existing.spec);
            setSelectedFields(spec.columns || []);
            setGroupRows(spec.dimensions || []);
            setMeasures(spec.measures || []);
            setFilters(spec.filters || []);
            setSorting(spec.sorting || []);
            setViewType(spec.viewType || 'table');
            setShowSubtotals(spec.showSubtotals ?? false);
            setShowGrandTotal(spec.showGrandTotal ?? true);
          }
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadMetadata();
  }, [typeId, editId]);

  // ════════════════════════════════════════════════════════
  // 2. Build field metadata for planner
  // ════════════════════════════════════════════════════════
  const fieldMetadata = useMemo(() => {
    return availableFields.reduce((acc, f) => {
      acc[f.name] = {
        isChild: !!f.isChild,
        isVirtual: !!f.isVirtual,
        virtualJoinId: f.virtualJoinId,
      };
      return acc;
    }, {} as Record<string, any>);
  }, [availableFields]);

  // ════════════════════════════════════════════════════════
  // 3. Client-side chart data (aggregate preview data)
  // ════════════════════════════════════════════════════════
  const chartData = useMemo(() => {
    if (!['bar', 'line', 'kpi'].includes(viewType)) return [];
    if (previewData.length === 0 || measures.length === 0) return [];
    // If data is already aggregated (has measure keys), use directly
    if (previewData[0] && previewData[0][measureKey(measures[0])] != null) return previewData;
    // Otherwise aggregate from raw detail data
    return aggregateRows(previewData, groupRows, measures);
  }, [previewData, viewType, groupRows, measures]);

  // ════════════════════════════════════════════════════════
  // 4. Run Preview
  // ════════════════════════════════════════════════════════
  const runPreview = async () => {
    if (selectedFields.length === 0 && measures.length === 0) return;
    setExecuting(true);
    try {
      const virtualJoins = reportType.config?.virtualJoins || [];

      const res = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          credentials: reportType.data_sources.config,
          sourceType: reportType.data_sources.type,
          sourceId: reportType.data_sources.id,
          baseObject: reportType.base_object,
          spec: {
            version: 2,
            viewType,
            columns: selectedFields,
            dimensions: groupRows,
            measures,
            filters,
            sorting,
            limit: ['bar', 'line', 'kpi'].includes(viewType) ? 2000 : 100,
            showSubtotals,
            showGrandTotal,
          },
          fieldMetadata,
          virtualJoins: virtualJoins.length > 0 ? virtualJoins : undefined,
        }),
      });
      const result = await res.json();
      if (result.error) throw new Error(result.error);

      // If data is already aggregated by backend, use directly
      if (result.meta?.aggregated) {
        setData(result.data || []);
        return;
      }

      // Flatten raw records (same logic as before for nested SF objects)
      const records = (result.data || []).map((record: any) => {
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

        // All fields that might be in the data
        const allSpecFields = [...selectedFields, ...groupRows, ...measures.filter(m => m.field !== '*').map(m => m.field)];
        const uniqueFields = Array.from(new Set(allSpecFields));
        uniqueFields.forEach(fieldName => {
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
                  if (childVal && typeof childVal === 'object' && !Array.isArray(childVal)) {
                    Object.keys(childVal).forEach(nestedKey => {
                      if (nestedKey !== 'attributes') {
                        flat[`${key}.${childKey}.${nestedKey}`] = childVal[nestedKey];
                      }
                    });
                  } else {
                    flat[`${key}.${childKey}`] = childVal;
                  }
                }
              });
            }
          }
        });

        return flat;
      });

      setData(records);
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setExecuting(false);
    }
  };

  // ════════════════════════════════════════════════════════
  // 5. Save Report
  // ════════════════════════════════════════════════════════
  const saveReport = async () => {
    setIsSavingReport(true);
    try {
      const method = editId ? 'PATCH' : 'POST';
      const res = await fetch('/api/reports', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editId,
          name: reportName,
          typeId,
          datasourceId: reportType.datasource_id,
          spec: {
            version: 2,
            viewType,
            columns: selectedFields,
            dimensions: groupRows,
            measures,
            filters,
            sorting,
            limit: 2000,
            showSubtotals,
            showGrandTotal,
          },
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      showToast('Report saved successfully', 'success');
      router.push('/reports');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setIsSavingReport(false);
    }
  };

  // ── Helpers ──────────────────────────────────────────────
  const toggleField = (name: string) => {
    setSelectedFields(prev => (prev.includes(name) ? prev.filter(f => f !== name) : [...prev, name]));
  };

  const addGroup = (name: string) => {
    if (!groupRows.includes(name)) setGroupRows([...groupRows, name]);
  };

  const addMeasure = (field: { name: string; label: string; type: string }) => {
    const defaultAgg = NUMERIC_SF_TYPES.has(field.type) ? 'SUM' : 'COUNT';
    setMeasures([...measures, { field: field.name, aggregation: defaultAgg as any, label: `${defaultAgg} of ${field.label}` }]);
    setMeasureSearch('');
  };

  const addSort = (field: { name: string; label: string }) => {
    if (!sorting.find(s => s.field === field.name)) {
      setSorting([...sorting, { field: field.name, direction: 'ASC' }]);
    }
    setSortSearch('');
  };

  const filteredFields = availableFields.filter(
    f =>
      f.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) return <div className="p-20 text-center animate-pulse text-slate-400 italic">Loading Builder...</div>;

  // ════════════════════════════════════════════════════════
  // RENDER
  // ════════════════════════════════════════════════════════
  return (
    <div className="flex flex-col h-screen bg-white overflow-hidden relative">
      {/* ── Top Header Bar ──────────────────────────────── */}
      <header className="h-14 border-b border-slate-200 flex items-center px-4 justify-between bg-white shrink-0 z-[70]">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">Report</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={reportName}
              onChange={e => setReportName(e.target.value)}
              className="text-lg font-bold text-slate-900 border-none focus:ring-0 p-0 bg-transparent hover:bg-slate-50 rounded px-1"
            />
            <Edit2 className="w-3 h-3 text-slate-400" />
          </div>
          <div className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-bold text-slate-500 uppercase">
            {reportType?.name}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* View Type Switcher */}
          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-slate-50 mr-2">
            {VIEW_TYPES.map(v => (
              <button
                key={v.key}
                onClick={() => setViewType(v.key)}
                className={`px-2.5 py-1.5 text-[10px] font-bold flex items-center gap-1 transition-all ${
                  viewType === v.key
                    ? 'bg-blue-600 text-white shadow-inner'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
                title={v.label}
              >
                <v.icon className="w-3.5 h-3.5" />
                {v.label}
              </button>
            ))}
          </div>

          <div className="flex items-center border border-slate-300 rounded-md overflow-hidden mr-2">
            <button className="p-1.5 hover:bg-slate-50 border-r border-slate-300"><Undo2 className="w-4 h-4 text-slate-600" /></button>
            <button className="p-1.5 hover:bg-slate-50"><Redo2 className="w-4 h-4 text-slate-600" /></button>
          </div>
          <div className="flex items-center border border-slate-300 rounded-md overflow-hidden">
            <button onClick={saveReport} disabled={isSavingReport} className="px-4 py-1.5 bg-white text-blue-600 text-sm font-bold hover:bg-slate-50 border-r border-slate-300 disabled:opacity-50">
              {isSavingReport ? 'Saving…' : 'Save'}
            </button>
            <button className="p-1.5 hover:bg-slate-50 text-blue-600"><ChevronDown className="w-4 h-4" /></button>
          </div>
          <button onClick={() => router.push('/reports')} className="px-4 py-1.5 border border-slate-300 rounded-md text-sm font-bold text-slate-700 hover:bg-slate-50">Close</button>
          <button onClick={runPreview} disabled={executing} className="px-6 py-1.5 bg-blue-600 text-white rounded-md text-sm font-bold hover:bg-blue-700 shadow-sm disabled:opacity-60 flex items-center gap-2">
            {executing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            Run
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {/* ── Fields Toggle Tab (Vertical) ─────────────── */}
        <button
          onClick={() => setIsFieldsVisible(!isFieldsVisible)}
          className={`absolute left-0 top-1/2 -translate-y-1/2 z-[55] bg-white border border-slate-200 border-l-0 rounded-r-md py-4 px-1 shadow-md hover:bg-slate-50 transition-all flex flex-col items-center gap-2 group ${
            isFieldsVisible ? 'translate-x-72' : 'translate-x-0'
          }`}
        >
          <ChevronRight className={`w-3 h-3 text-slate-400 transition-transform duration-300 ${isFieldsVisible ? 'rotate-180' : ''}`} />
          <span className="[writing-mode:vertical-lr] text-[10px] font-bold text-slate-500 uppercase tracking-widest group-hover:text-blue-600">Fields</span>
        </button>

        {/* ── Fields Slider Panel ──────────────────────── */}
        <div className={`bg-white border-r border-slate-200 transition-all duration-300 ease-in-out overflow-hidden flex flex-col ${isFieldsVisible ? 'w-72 opacity-100' : 'w-0 opacity-0'}`}>
          <div className="w-72 flex flex-col h-full shrink-0">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-600" /> Fields
              </h2>
              <button onClick={() => setIsFieldsVisible(false)} className="p-1 hover:bg-slate-200 rounded-md"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" placeholder="Search fields..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2 bg-slate-100 border-transparent rounded-lg text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              <div className="space-y-1">
                {filteredFields.map(field => (
                  <button
                    key={field.name}
                    onClick={() => toggleField(field.name)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center justify-between group ${
                      selectedFields.includes(field.name) ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="truncate">{field.label}</span>
                      {NUMERIC_SF_TYPES.has(field.type) && <span className="text-[8px] text-amber-600 bg-amber-50 px-1 rounded font-bold">#</span>}
                    </div>
                    {selectedFields.includes(field.name) && <Plus className="w-3 h-3 rotate-45" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ── Left Panel: Outline & Filters ────────────── */}
        <aside className="w-80 border-r border-slate-200 flex flex-col bg-white shrink-0">
          <div className="flex border-b border-slate-200">
            <button
              onClick={() => setActiveTab('outline')}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-all ${activeTab === 'outline' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              Outline
            </button>
            <button
              onClick={() => setActiveTab('filters')}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-widest transition-all ${activeTab === 'filters' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              Filters <span className="ml-1 px-1.5 py-0.5 bg-blue-600 text-white rounded-full text-[9px]">{filters.length}</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {activeTab === 'outline' ? (
              <>
                {/* ── Dimensions (Group By) ───────────── */}
                <div className="space-y-3">
                  <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Layout className="w-3 h-3" /> Dimensions (Group By)
                  </h3>
                  <SearchDropdown
                    placeholder="Add dimension..."
                    value={groupSearch}
                    onChange={setGroupSearch}
                    items={availableFields.filter(f => f.label.toLowerCase().includes(groupSearch.toLowerCase()))}
                    onSelect={f => { addGroup(f.name); setGroupSearch(''); }}
                  />
                  <div className="space-y-1">
                    {groupRows.map(f => (
                      <div key={f} className="flex items-center justify-between p-2 bg-white border border-slate-200 rounded text-xs group hover:border-blue-300">
                        <span className="text-slate-700 font-medium">{fieldLabels[f] || f}</span>
                        <button onClick={() => setGroupRows(groupRows.filter(g => g !== f))}><X className="w-3 h-3 text-slate-400 hover:text-red-500" /></button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* ── Measures ────────────────────────── */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Hash className="w-3 h-3" /> Measures
                  </h3>
                  <div className="relative">
                    <Search className="w-3 h-3 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Add measure..."
                      value={measureSearch}
                      onChange={e => setMeasureSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-100 border border-transparent rounded text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 outline-none"
                    />
                    {measureSearch && (
                      <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded shadow-xl z-50 max-h-48 overflow-y-auto">
                        {/* Numeric fields */}
                        {availableFields
                          .filter(f => NUMERIC_SF_TYPES.has(f.type))
                          .filter(f => f.label.toLowerCase().includes(measureSearch.toLowerCase()))
                          .map(f => (
                            <button key={f.name} onClick={() => addMeasure(f)} className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 text-slate-700 border-b border-slate-50 last:border-0">
                              {f.label} <span className="text-[9px] text-slate-400">({f.type})</span>
                            </button>
                          ))}
                        {/* COUNT(*) option */}
                        <button
                          onClick={() => {
                            setMeasures([...measures, { field: '*', aggregation: 'COUNT', label: 'Record Count' }]);
                            setMeasureSearch('');
                          }}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 text-blue-600 font-bold"
                        >
                          ⚡ Record Count (COUNT)
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    {measures.map((m, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 bg-white border border-slate-200 rounded text-xs group hover:border-blue-300">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="text-slate-700 truncate">{m.label || fieldLabels[m.field] || m.field}</span>
                          <select
                            value={m.aggregation}
                            onChange={e => {
                              const updated = [...measures];
                              updated[idx] = { ...m, aggregation: e.target.value as any, label: `${e.target.value} of ${fieldLabels[m.field] || m.field}` };
                              setMeasures(updated);
                            }}
                            className="text-[10px] bg-blue-50 border-0 rounded px-1.5 py-0.5 font-bold text-blue-600 cursor-pointer"
                          >
                            <option value="SUM">SUM</option>
                            <option value="COUNT">COUNT</option>
                            <option value="AVG">AVG</option>
                            <option value="MIN">MIN</option>
                            <option value="MAX">MAX</option>
                            <option value="COUNT_DISTINCT">DISTINCT</option>
                          </select>
                        </div>
                        <button onClick={() => setMeasures(measures.filter((_, i) => i !== idx))}><X className="w-3 h-3 text-slate-400 hover:text-red-500" /></button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* ── Columns ─────────────────────────── */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Columns</h3>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </div>
                  <SearchDropdown
                    placeholder="Add column..."
                    value={columnSearch}
                    onChange={setColumnSearch}
                    items={availableFields.filter(f => f.label.toLowerCase().includes(columnSearch.toLowerCase()))}
                    onSelect={f => { toggleField(f.name); setColumnSearch(''); }}
                  />
                  <div className="space-y-1">
                    {selectedFields.map(f => (
                      <div key={f} className="flex items-center justify-between p-2 bg-white border border-slate-200 rounded text-xs group hover:border-blue-300">
                        <div className="flex items-center gap-2">
                          <GripVertical className="w-3 h-3 text-slate-300" />
                          <span className="text-slate-700">{fieldLabels[f] || f}</span>
                        </div>
                        <button onClick={() => toggleField(f)}><X className="w-3 h-3 text-slate-400 hover:text-red-500" /></button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* ── Sorting ─────────────────────────── */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <ArrowUpDown className="w-3 h-3" /> Sort
                  </h3>
                  <SearchDropdown
                    placeholder="Add sort field..."
                    value={sortSearch}
                    onChange={setSortSearch}
                    items={availableFields.filter(f => f.label.toLowerCase().includes(sortSearch.toLowerCase()))}
                    onSelect={f => { addSort(f); setSortSearch(''); }}
                  />
                  <div className="space-y-1">
                    {sorting.map((s, idx) => (
                      <div key={s.field} className="flex items-center justify-between p-2 bg-white border border-slate-200 rounded text-xs group hover:border-blue-300">
                        <span className="text-slate-700">{fieldLabels[s.field] || s.field}</span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              const updated = [...sorting];
                              updated[idx] = { ...s, direction: s.direction === 'ASC' ? 'DESC' : 'ASC' };
                              setSorting(updated);
                            }}
                            className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${s.direction === 'ASC' ? 'bg-emerald-50 text-emerald-600' : 'bg-orange-50 text-orange-600'}`}
                          >
                            {s.direction}
                          </button>
                          <button onClick={() => setSorting(sorting.filter((_, i) => i !== idx))}><X className="w-3 h-3 text-slate-400 hover:text-red-500" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* ── Toggles ─────────────────────────── */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <label className="flex items-center justify-between text-xs text-slate-600 cursor-pointer">
                    <span>Show Subtotals</span>
                    <input type="checkbox" checked={showSubtotals} onChange={e => setShowSubtotals(e.target.checked)} className="rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                  </label>
                  <label className="flex items-center justify-between text-xs text-slate-600 cursor-pointer">
                    <span>Show Grand Total</span>
                    <input type="checkbox" checked={showGrandTotal} onChange={e => setShowGrandTotal(e.target.checked)} className="rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                  </label>
                </div>
              </>
            ) : (
              /* ── Filters Tab ────────────────────────── */
              <FilterBuilder
                filters={filters}
                availableFields={availableFields}
                labels={fieldLabels}
                onChange={setFilters}
              />
            )}
          </div>
        </aside>

        {/* ── Main Canvas ──────────────────────────────── */}
        <main className="flex-1 flex flex-col bg-slate-100 overflow-hidden">
          {/* Preview bar */}
          <div className="h-10 bg-white border-b border-slate-200 flex items-center px-4 justify-between shrink-0">
            <div className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
              <CheckCircle className="w-3 h-3 text-emerald-500" />
              {executing ? 'Running query…' : `Previewing ${previewData.length} records`}
            </div>
            <div className="flex items-center gap-4">
              {measures.length > 0 && (
                <span className="text-[10px] bg-purple-50 text-purple-700 font-bold px-2 py-0.5 rounded">
                  {measures.map(m => `${m.aggregation}(${m.field === '*' ? 'Records' : fieldLabels[m.field] || m.field})`).join(', ')}
                </span>
              )}
              {filters.length > 0 && (
                <span className="text-[10px] bg-amber-50 text-amber-700 font-bold px-2 py-0.5 rounded">
                  {filters.length} filter{filters.length > 1 ? 's' : ''}
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 p-6 overflow-auto">
            {/* ── Table / Summary View ──────────────── */}
            {(viewType === 'table' || viewType === 'summary' || viewType === 'matrix') && (
              selectedFields.length > 0 ? (
                <div className="bg-white shadow-sm border border-slate-200 rounded overflow-hidden">
                  <PivotTable
                    data={previewData}
                    rows={groupRows}
                    columns={selectedFields}
                    measures={measures}
                    labels={fieldLabels}
                    showSubtotals={showSubtotals && groupRows.length > 0}
                    showGrandTotal={showGrandTotal}
                  />
                  {previewData.length === 0 && !executing && (
                    <div className="p-20 text-center text-slate-400 text-sm italic bg-white">
                      Click <strong>Run</strong> to preview data, or edit columns/filters.
                    </div>
                  )}
                </div>
              ) : (
                <EmptyCanvas viewType={viewType} />
              )
            )}

            {/* ── Chart Views ───────────────────────── */}
            {(viewType === 'bar' || viewType === 'line') && (
              (groupRows.length > 0 && measures.length > 0) ? (
                chartData.length > 0 ? (
                  <ChartRenderer
                    viewType={viewType}
                    data={chartData}
                    dimensions={groupRows}
                    measures={measures}
                    labels={fieldLabels}
                  />
                ) : (
                  <EmptyCanvas viewType={viewType} message="Click Run to load data." />
                )
              ) : (
                <EmptyCanvas viewType={viewType} message="Add at least one Dimension and one Measure to render a chart." />
              )
            )}

            {/* ── KPI View ──────────────────────────── */}
            {viewType === 'kpi' && (
              measures.length > 0 ? (
                chartData.length > 0 ? (
                  <ChartRenderer
                    viewType="kpi"
                    data={chartData}
                    dimensions={groupRows}
                    measures={measures}
                    labels={fieldLabels}
                  />
                ) : (
                  <EmptyCanvas viewType="kpi" message="Click Run to compute KPI values." />
                )
              ) : (
                <EmptyCanvas viewType="kpi" message="Add at least one Measure to display a KPI card." />
              )
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

// ── Reusable search dropdown ───────────────────────────────
function SearchDropdown({
  placeholder,
  value,
  onChange,
  items,
  onSelect,
}: {
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  items: any[];
  onSelect: (item: any) => void;
}) {
  return (
    <div className="relative">
      <Search className="w-3 h-3 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full pl-8 pr-3 py-1.5 bg-slate-100 border border-transparent rounded text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 outline-none"
      />
      {value && (
        <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded shadow-xl z-50 max-h-48 overflow-y-auto">
          {items.slice(0, 30).map(f => (
            <button
              key={f.name}
              onClick={() => onSelect(f)}
              className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 text-slate-700 border-b border-slate-50 last:border-0"
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Empty canvas state ─────────────────────────────────────
function EmptyCanvas({ viewType, message }: { viewType: string; message?: string }) {
  const icons: Record<string, string> = {
    table: 'Add columns to start building your report.',
    summary: 'Add columns and dimensions to build a summary.',
    bar: 'Add dimensions and measures to render a bar chart.',
    line: 'Add dimensions and measures to render a line chart.',
    kpi: 'Add measures to display KPI cards.',
  };
  return (
    <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4">
      <Layout className="w-16 h-16 opacity-10" />
      <p className="font-medium">{message || icons[viewType] || 'Configure your report.'}</p>
    </div>
  );
}

// ── Custom SVG ─────────────────────────────────────────────
const CheckCircle = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);

export default function ReportBuilder() {
  return (
    <Suspense fallback={<div className="p-20 text-center italic text-slate-400">Loading Report Engine...</div>}>
      <ReportBuilderContent />
    </Suspense>
  );
}
