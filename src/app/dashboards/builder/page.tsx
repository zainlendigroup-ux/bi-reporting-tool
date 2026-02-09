'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Save,
  ArrowLeft,
  Plus,
  Eye,
  Settings,
  Trash2,
  X,
  LayoutDashboard,
  FileText,
  BarChart3,
  TrendingUp,
  Hash,
  Table as TableIcon,
  Layout,
  Type,
  Filter,
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2,
  Globe,
  Lock,
  Search,
  Check,
  Undo2,
  Redo2,
  Layers,
  GripVertical,
  Copy,
  Move,
} from 'lucide-react';
import { DashboardGrid } from '@/components/DashboardGrid';
import { DashboardWidgetComponent } from '@/components/DashboardWidget';
import { useToast } from '@/components/Toast';
import {
  DashboardSpec,
  DashboardWidget,
  DashboardWidgetType,
  WidgetPosition,
  GlobalFilter,
  WIDGET_SIZE_PRESETS,
  createDefaultDashboard,
  createDefaultWidget,
  createDefaultPosition,
} from '@/lib/dashboard-spec';

// ── Widget type options ─────────────────────────────────────
const WIDGET_TYPE_OPTIONS: {
  type: DashboardWidgetType;
  label: string;
  description: string;
  icon: any;
  category: string;
}[] = [
  { type: 'report_table', label: 'Report Table', description: 'Data table from a saved report', icon: TableIcon, category: 'Reports' },
  { type: 'report_chart', label: 'Report Chart', description: 'Bar, Line, or KPI chart', icon: BarChart3, category: 'Reports' },
  { type: 'metric_card', label: 'Metric Card', description: 'Single KPI metric', icon: Hash, category: 'Metrics' },
  { type: 'text_block', label: 'Text Block', description: 'Header, label, or annotation', icon: Type, category: 'Content' },
];

// ── View Type Override Options ──────────────────────────────
const VIEW_OVERRIDES: { value: string; label: string; icon: any }[] = [
  { value: '', label: 'Auto (from report)', icon: Layout },
  { value: 'table', label: 'Table', icon: TableIcon },
  { value: 'summary', label: 'Summary', icon: Layout },
  { value: 'bar', label: 'Bar Chart', icon: BarChart3 },
  { value: 'line', label: 'Line Chart', icon: TrendingUp },
  { value: 'kpi', label: 'KPI', icon: Hash },
];

function DashboardBuilderContent() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const editId = searchParams.get('editId');

  // ── Dashboard state ───────────────────────────────────────
  const [dashboard, setDashboard] = useState<DashboardSpec>(createDefaultDashboard());
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!!editId);
  const [previewMode, setPreviewMode] = useState(false);

  // ── Panel state ───────────────────────────────────────────
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [editingWidget, setEditingWidget] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'widgets' | 'settings'>('widgets');

  // ── Report picker ─────────────────────────────────────────
  const [reports, setReports] = useState<any[]>([]);
  const [reportSearch, setReportSearch] = useState('');

  // ── Undo/Redo ────────────────────────────────────────────
  const [history, setHistory] = useState<DashboardSpec[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const pushHistory = useCallback((spec: DashboardSpec) => {
    setHistory(prev => [...prev.slice(0, historyIndex + 1), spec].slice(-30));
    setHistoryIndex(prev => prev + 1);
  }, [historyIndex]);

  const undo = useCallback(() => {
    if (historyIndex > 0) {
      setHistoryIndex(prev => prev - 1);
      setDashboard(history[historyIndex - 1]);
    }
  }, [historyIndex, history]);

  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(prev => prev + 1);
      setDashboard(history[historyIndex + 1]);
    }
  }, [historyIndex, history]);

  // ── Load dashboard for editing ────────────────────────────
  useEffect(() => {
    if (editId) {
      loadDashboard(editId);
    }
    loadReports();
  }, [editId]);

  const loadDashboard = async (id: string) => {
    try {
      const res = await fetch('/api/dashboards');
      const data = await res.json();
      const found = (data || []).find((d: any) => d.id === id);
      if (found) {
        const spec: DashboardSpec = {
          id: found.id,
          name: found.name || 'Untitled Dashboard',
          description: found.description || '',
          layout: found.layout || [],
          widgets: found.widgets || [],
          globalFilters: found.global_filters || [],
          isPublished: found.is_published || false,
        };
        setDashboard(spec);
        pushHistory(spec);
      }
    } catch {
      showToast('Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadReports = async () => {
    try {
      const res = await fetch('/api/reports');
      const data = await res.json();
      setReports(Array.isArray(data) ? data : []);
    } catch {
      // Silently fail
    }
  };

  // ── Save ─────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    try {
      const body: any = {
        name: dashboard.name,
        description: dashboard.description,
        layout: dashboard.layout,
        widgets: dashboard.widgets,
        globalFilters: dashboard.globalFilters,
        isPublished: dashboard.isPublished,
      };

      let res: Response;
      if (editId || dashboard.id) {
        body.id = editId || dashboard.id;
        res = await fetch('/api/dashboards', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      } else {
        res = await fetch('/api/dashboards', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      }

      const result = await res.json();
      if (result.error) throw new Error(result.error);

      if (!editId && result.id) {
        setDashboard(prev => ({ ...prev, id: result.id }));
      }

      showToast('Dashboard saved', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Add Widget ────────────────────────────────────────────
  const addWidget = (type: DashboardWidgetType) => {
    const widget = createDefaultWidget(type);
    const position = createDefaultPosition(widget.id, dashboard.layout);

    // Auto-size based on type
    if (type === 'metric_card') {
      position.w = 3;
      position.h = 1;
    } else if (type === 'text_block') {
      position.w = 12;
      position.h = 1;
    } else if (type === 'report_chart') {
      position.w = 6;
      position.h = 2;
    } else {
      position.w = 6;
      position.h = 2;
    }

    // Try to fit in existing row space
    const maxY = dashboard.layout.reduce((max, p) => Math.max(max, p.y + p.h), 0);
    const lastRowPositions = dashboard.layout.filter(p => p.y + p.h === maxY);
    const usedCols = lastRowPositions.reduce((sum, p) => sum + p.w, 0);
    if (usedCols + position.w <= 12 && lastRowPositions.length > 0) {
      position.x = usedCols;
      position.y = lastRowPositions[0].y;
    }

    const updated = {
      ...dashboard,
      widgets: [...dashboard.widgets, widget],
      layout: [...dashboard.layout, position],
    };
    setDashboard(updated);
    pushHistory(updated);
    setShowAddPanel(false);
    setEditingWidget(widget.id);
  };

  // ── Update Widget ─────────────────────────────────────────
  const updateWidget = (widgetId: string, updates: Partial<DashboardWidget>) => {
    const updated = {
      ...dashboard,
      widgets: dashboard.widgets.map(w => w.id === widgetId ? { ...w, ...updates } : w),
    };
    setDashboard(updated);
    pushHistory(updated);
  };

  // ── Remove Widget ─────────────────────────────────────────
  const removeWidget = (widgetId: string) => {
    const updated = {
      ...dashboard,
      widgets: dashboard.widgets.filter(w => w.id !== widgetId),
      layout: dashboard.layout.filter(p => p.widgetId !== widgetId),
    };
    setDashboard(updated);
    pushHistory(updated);
    if (editingWidget === widgetId) setEditingWidget(null);
  };

  // ── Layout change ─────────────────────────────────────────
  const handleLayoutChange = (layout: WidgetPosition[]) => {
    setDashboard(prev => ({ ...prev, layout }));
  };

  // ── Widget being edited ────────────────────────────────────
  const currentWidget = editingWidget
    ? dashboard.widgets.find(w => w.id === editingWidget) || null
    : null;

  // ── Filtered reports for picker ───────────────────────────
  const filteredReports = reports.filter(r =>
    r.name.toLowerCase().includes(reportSearch.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-100 min-h-screen">
      {/* ── Header ──────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 shadow-sm z-30 flex-shrink-0">
        <div className="flex items-center justify-between px-4 py-2.5">
          {/* Left: Back + Name */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/dashboards')}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
                <LayoutDashboard className="w-4 h-4 text-white" />
              </div>
              <input
                type="text"
                value={dashboard.name}
                onChange={e => setDashboard(prev => ({ ...prev, name: e.target.value }))}
                className="text-sm font-bold text-slate-900 border-none focus:ring-0 p-0 bg-transparent hover:bg-slate-50 rounded px-1 transition-all min-w-[200px]"
                placeholder="Dashboard name..."
              />
            </div>

            {/* Undo / Redo */}
            <div className="flex items-center gap-0.5 ml-4 border-l border-slate-200 pl-4">
              <button
                onClick={undo}
                disabled={historyIndex <= 0}
                className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-500 transition-all"
                title="Undo"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                onClick={redo}
                disabled={historyIndex >= history.length - 1}
                className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30 text-slate-500 transition-all"
                title="Redo"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2">
            {/* Published toggle */}
            <button
              onClick={() => setDashboard(prev => ({ ...prev, isPublished: !prev.isPublished }))}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                dashboard.isPublished
                  ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
              }`}
            >
              {dashboard.isPublished ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {dashboard.isPublished ? 'Published' : 'Draft'}
            </button>

            {/* Preview toggle */}
            <button
              onClick={() => setPreviewMode(!previewMode)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                previewMode ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {previewMode ? 'Editing' : 'Preview'}
            </button>

            {/* Save */}
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-lg text-xs font-bold hover:from-violet-700 hover:to-purple-700 transition-all shadow-sm disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Area ───────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden">
        {/* ── Left Sidebar (Edit mode only) ────────────── */}
        {!previewMode && (
          <div className="w-72 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 overflow-y-auto">
            {/* Tab switch */}
            <div className="flex border-b border-slate-200">
              {(['widgets', 'settings'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
                    activeTab === tab
                      ? 'border-violet-600 text-violet-700 bg-violet-50/50'
                      : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {tab === 'widgets' ? 'Widgets' : 'Settings'}
                </button>
              ))}
            </div>

            {/* Tab content */}
            {activeTab === 'widgets' ? (
              <div className="p-4 space-y-4">
                {/* Add widget button */}
                <button
                  onClick={() => { setShowAddPanel(!showAddPanel); setEditingWidget(null); }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-violet-50 text-violet-700 rounded-xl text-sm font-bold hover:bg-violet-100 transition-all border-2 border-dashed border-violet-200"
                >
                  <Plus className="w-4 h-4" />
                  Add Widget
                </button>

                {/* Add widget panel */}
                {showAddPanel && (
                  <div className="space-y-2">
                    <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Choose Widget Type</h4>
                    {WIDGET_TYPE_OPTIONS.map(opt => (
                      <button
                        key={opt.type}
                        onClick={() => addWidget(opt.type)}
                        className="w-full flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-lg hover:border-violet-300 hover:bg-violet-50/50 transition-all text-left"
                      >
                        <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                          <opt.icon className="w-4 h-4 text-slate-500" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-800">{opt.label}</p>
                          <p className="text-[10px] text-slate-400">{opt.description}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {/* Widget list */}
                {!showAddPanel && (
                  <div className="space-y-1">
                    <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Widgets ({dashboard.widgets.length})
                    </h4>
                    {dashboard.widgets.length === 0 && (
                      <p className="text-xs text-slate-400 italic py-4 text-center">
                        No widgets yet. Click "Add Widget" to start.
                      </p>
                    )}
                    {dashboard.widgets.map(w => (
                      <div
                        key={w.id}
                        className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-all ${
                          editingWidget === w.id
                            ? 'bg-violet-50 border border-violet-200'
                            : 'hover:bg-slate-50 border border-transparent'
                        }`}
                        onClick={() => setEditingWidget(editingWidget === w.id ? null : w.id)}
                      >
                        <GripVertical className="w-3 h-3 text-slate-300 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-700 truncate">{w.title}</p>
                          <p className="text-[10px] text-slate-400 capitalize">{w.type.replace('_', ' ')}</p>
                        </div>
                        <button
                          onClick={e => { e.stopPropagation(); removeWidget(w.id); }}
                          className="p-1 rounded hover:bg-red-50 text-slate-300 hover:text-red-500 transition-all"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Widget configuration panel */}
                {currentWidget && !showAddPanel && (
                  <div className="space-y-4 border-t border-slate-200 pt-4">
                    <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                      <Settings className="w-3 h-3" />
                      Configure Widget
                    </h4>

                    {/* Title */}
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Title</label>
                      <input
                        type="text"
                        value={currentWidget.title}
                        onChange={e => updateWidget(currentWidget.id, { title: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-violet-500 outline-none"
                      />
                    </div>

                    {/* Report picker (for report-linked widgets) */}
                    {(currentWidget.type === 'report_table' || currentWidget.type === 'report_chart' || currentWidget.type === 'metric_card') && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                          Linked Report
                        </label>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
                          <input
                            type="text"
                            placeholder="Search reports..."
                            value={reportSearch}
                            onChange={e => setReportSearch(e.target.value)}
                            className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-violet-500 outline-none"
                          />
                        </div>
                        <div className="mt-1 max-h-40 overflow-y-auto border border-slate-200 rounded-lg">
                          {filteredReports.map(r => (
                            <button
                              key={r.id}
                              onClick={() => {
                                updateWidget(currentWidget.id, { reportId: r.id, title: currentWidget.title === 'Report Widget' ? r.name : currentWidget.title });
                                setReportSearch('');
                              }}
                              className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-violet-50 transition-all border-b border-slate-50 last:border-0 ${
                                currentWidget.reportId === r.id ? 'bg-violet-50 text-violet-700' : 'text-slate-700'
                              }`}
                            >
                              <FileText className="w-3 h-3 text-slate-400 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="truncate font-medium">{r.name}</p>
                                {r.report_types?.name && (
                                  <p className="text-[9px] text-slate-400">{r.report_types.name}</p>
                                )}
                              </div>
                              {currentWidget.reportId === r.id && (
                                <Check className="w-3 h-3 text-violet-600 flex-shrink-0" />
                              )}
                            </button>
                          ))}
                          {filteredReports.length === 0 && (
                            <p className="text-xs text-slate-400 p-3 text-center italic">No reports found</p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* View type override (for chart widgets) */}
                    {(currentWidget.type === 'report_chart' || currentWidget.type === 'report_table') && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">View Type</label>
                        <div className="grid grid-cols-3 gap-1">
                          {VIEW_OVERRIDES.map(vo => (
                            <button
                              key={vo.value}
                              onClick={() => updateWidget(currentWidget.id, {
                                viewTypeOverride: vo.value as any || undefined,
                              })}
                              className={`flex flex-col items-center gap-1 p-2 rounded-lg text-[10px] font-semibold transition-all ${
                                (currentWidget.viewTypeOverride || '') === vo.value
                                  ? 'bg-violet-100 text-violet-700 border border-violet-200'
                                  : 'bg-slate-50 text-slate-500 hover:bg-slate-100 border border-transparent'
                              }`}
                            >
                              <vo.icon className="w-3.5 h-3.5" />
                              {vo.label.split(' ')[0]}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Text content (for text blocks) */}
                    {currentWidget.type === 'text_block' && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Content</label>
                        <textarea
                          value={currentWidget.textContent || ''}
                          onChange={e => updateWidget(currentWidget.id, { textContent: e.target.value })}
                          rows={4}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-violet-500 outline-none resize-none"
                          placeholder="Enter text content..."
                        />
                      </div>
                    )}

                    {/* Size presets */}
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Size</label>
                      <div className="grid grid-cols-2 gap-1">
                        {WIDGET_SIZE_PRESETS.map(preset => {
                          const pos = dashboard.layout.find(p => p.widgetId === currentWidget.id);
                          const isActive = pos?.w === preset.w && pos?.h === preset.h;
                          return (
                            <button
                              key={preset.label}
                              onClick={() => {
                                const newLayout = dashboard.layout.map(p =>
                                  p.widgetId === currentWidget.id ? { ...p, w: preset.w, h: preset.h } : p
                                );
                                setDashboard(prev => ({ ...prev, layout: newLayout }));
                                pushHistory({ ...dashboard, layout: newLayout });
                              }}
                              className={`px-2 py-1.5 rounded text-[10px] font-medium transition-all ${
                                isActive
                                  ? 'bg-violet-100 text-violet-700 border border-violet-200'
                                  : 'bg-slate-50 text-slate-500 hover:bg-slate-100 border border-transparent'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Show header toggle */}
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Show Header</label>
                      <button
                        onClick={() => updateWidget(currentWidget.id, { showHeader: !currentWidget.showHeader })}
                        className={`w-8 h-5 rounded-full transition-all ${
                          currentWidget.showHeader !== false ? 'bg-violet-600' : 'bg-slate-300'
                        }`}
                      >
                        <div className={`w-3.5 h-3.5 bg-white rounded-full transition-transform ${
                          currentWidget.showHeader !== false ? 'translate-x-4' : 'translate-x-0.5'
                        }`} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* ── Settings tab ────────────────────────── */
              <div className="p-4 space-y-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Dashboard Name</label>
                  <input
                    type="text"
                    value={dashboard.name}
                    onChange={e => setDashboard(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-violet-500 outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Description</label>
                  <textarea
                    value={dashboard.description || ''}
                    onChange={e => setDashboard(prev => ({ ...prev, description: e.target.value }))}
                    rows={3}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-violet-500 outline-none resize-none"
                    placeholder="Dashboard description..."
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Published</label>
                    <p className="text-[10px] text-slate-400 mt-0.5">Make visible to all users</p>
                  </div>
                  <button
                    onClick={() => setDashboard(prev => ({ ...prev, isPublished: !prev.isPublished }))}
                    className={`w-8 h-5 rounded-full transition-all ${
                      dashboard.isPublished ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  >
                    <div className={`w-3.5 h-3.5 bg-white rounded-full transition-transform ${
                      dashboard.isPublished ? 'translate-x-4' : 'translate-x-0.5'
                    }`} />
                  </button>
                </div>

                {/* Global Filters */}
                <div className="border-t border-slate-200 pt-4">
                  <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 mb-3">
                    <Filter className="w-3 h-3" />
                    Global Filters
                  </h4>
                  <p className="text-[10px] text-slate-400">
                    Global filters apply to all report widgets on this dashboard. Configure them from the viewer.
                  </p>
                </div>

                {/* Dashboard stats */}
                <div className="border-t border-slate-200 pt-4">
                  <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-3">Info</h4>
                  <div className="space-y-2 text-xs text-slate-500">
                    <div className="flex justify-between">
                      <span>Widgets</span>
                      <span className="font-bold text-slate-700">{dashboard.widgets.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Status</span>
                      <span className={`font-bold ${dashboard.isPublished ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {dashboard.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    {editId && (
                      <div className="flex justify-between">
                        <span>ID</span>
                        <span className="font-mono text-[10px] text-slate-400">{editId.slice(0, 8)}...</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Grid Canvas ──────────────────────────────── */}
        <div className="flex-1 overflow-auto p-6">
          <DashboardGrid
            layout={dashboard.layout}
            widgets={dashboard.widgets}
            editable={!previewMode}
            onLayoutChange={handleLayoutChange}
            renderWidget={(widget, position) => (
              <DashboardWidgetComponent
                widget={widget}
                position={position}
                editable={!previewMode}
                onEdit={id => setEditingWidget(id)}
                onRemove={removeWidget}
              />
            )}
          />
        </div>
      </div>
    </div>
  );
}

export default function DashboardBuilderPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
      </div>
    }>
      <DashboardBuilderContent />
    </Suspense>
  );
}

