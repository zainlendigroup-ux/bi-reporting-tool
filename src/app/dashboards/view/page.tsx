'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Edit3,
  RefreshCw,
  Download,
  Share2,
  LayoutDashboard,
  Globe,
  Lock,
  Clock,
  BarChart3,
  Filter,
  X,
  Maximize2,
  Minimize2,
  XCircle,
} from 'lucide-react';
import { DashboardGrid } from '@/components/DashboardGrid';
import { DashboardWidgetComponent } from '@/components/DashboardWidget';
import { useToast } from '@/components/Toast';
import {
  DashboardSpec,
  DashboardWidget,
  WidgetPosition,
  CrossFilterEvent,
} from '@/lib/dashboard-spec';

function DashboardViewContent() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const router = useRouter();
  const dashboardId = searchParams.get('id');

  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<DashboardSpec | null>(null);
  const [crossFilter, setCrossFilter] = useState<CrossFilterEvent | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  // Load dashboard
  useEffect(() => {
    if (!dashboardId) return;
    loadDashboard();
  }, [dashboardId]);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/dashboards');
      const data = await res.json();
      const found = (data || []).find((d: any) => d.id === dashboardId);
      if (!found) throw new Error('Dashboard not found');

      setDashboard({
        id: found.id,
        name: found.name,
        description: found.description || '',
        layout: found.layout || [],
        widgets: found.widgets || [],
        globalFilters: found.global_filters || [],
        isPublished: found.is_published,
        updatedAt: found.updated_at,
      });
    } catch (err: any) {
      showToast(err.message || 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Cross-filter handler
  const handleCrossFilter = useCallback((event: CrossFilterEvent) => {
    // Toggle: if clicking the same source with same filters, clear
    if (crossFilter?.sourceWidgetId === event.sourceWidgetId) {
      setCrossFilter(null);
    } else {
      setCrossFilter(event);
    }
  }, [crossFilter]);

  // Clear cross-filters
  const clearCrossFilters = () => setCrossFilter(null);

  // Refresh all widgets
  const handleRefreshAll = () => {
    setRefreshKey(prev => prev + 1);
    setLastRefresh(new Date());
    showToast('Refreshing all widgets...', 'info');
  };

  // Export all widget data as CSV
  const handleExportWidget = useCallback((widgetId: string) => {
    showToast('Export started...', 'info');
    // Individual widget export is handled by each widget component
  }, []);

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-10 h-10 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm text-slate-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <LayoutDashboard className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-700 mb-2">Dashboard Not Found</h3>
          <p className="text-sm text-slate-400 mb-6">The dashboard you&apos;re looking for doesn&apos;t exist.</p>
          <button
            onClick={() => router.push('/dashboards')}
            className="px-4 py-2 bg-violet-600 text-white rounded-lg text-sm font-semibold hover:bg-violet-700"
          >
            Back to Dashboards
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-100 min-h-screen">
      {/* ── Header ──────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 shadow-sm z-30 flex-shrink-0">
        <div className="flex items-center justify-between px-6 py-3">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/dashboards')}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm">
                <LayoutDashboard className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold text-slate-900">{dashboard.name}</h1>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                    dashboard.isPublished ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {dashboard.isPublished ? <Globe className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                    {dashboard.isPublished ? 'Published' : 'Draft'}
                  </span>
                </div>
                {dashboard.description && (
                  <p className="text-xs text-slate-400">{dashboard.description}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Cross-filter indicator */}
            {crossFilter && (
              <button
                onClick={clearCrossFilters}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-50 text-violet-700 rounded-lg text-xs font-semibold hover:bg-violet-100 transition-all border border-violet-200"
              >
                <XCircle className="w-3.5 h-3.5" />
                Clear Filter
              </button>
            )}

            {/* Timestamps */}
            {dashboard.updatedAt && (
              <span className="text-[10px] text-slate-400 flex items-center gap-1 mr-2">
                <Clock className="w-3 h-3" />
                {formatDate(dashboard.updatedAt)}
              </span>
            )}

            {/* Refresh all */}
            <button
              onClick={handleRefreshAll}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold hover:bg-slate-200 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>

            {/* Fullscreen */}
            <button
              onClick={toggleFullscreen}
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-all"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Edit */}
            <button
              onClick={() => router.push(`/dashboards/builder?editId=${dashboard.id}`)}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-lg text-xs font-bold hover:from-violet-700 hover:to-purple-700 transition-all shadow-sm"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
          </div>
        </div>
      </div>

      {/* ── Dashboard Grid ──────────────────────────────── */}
      <div className="flex-1 overflow-auto p-6">
        {dashboard.widgets.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-16 text-center">
            <div className="w-16 h-16 rounded-2xl bg-violet-50 flex items-center justify-center mx-auto mb-6">
              <LayoutDashboard className="w-8 h-8 text-violet-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">Empty Dashboard</h3>
            <p className="text-sm text-slate-500 mb-6">This dashboard doesn&apos;t have any widgets yet.</p>
            <button
              onClick={() => router.push(`/dashboards/builder?editId=${dashboard.id}`)}
              className="px-5 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-lg text-sm font-semibold hover:from-violet-700 hover:to-purple-700 transition-all shadow-sm"
            >
              Add Widgets
            </button>
          </div>
        ) : (
          <DashboardGrid
            key={refreshKey}
            layout={dashboard.layout}
            widgets={dashboard.widgets}
            editable={false}
            renderWidget={(widget, position) => (
              <DashboardWidgetComponent
                key={`${widget.id}-${refreshKey}`}
                widget={widget}
                position={position}
                editable={false}
                crossFilters={crossFilter}
                onCrossFilter={handleCrossFilter}
                onExport={handleExportWidget}
              />
            )}
          />
        )}
      </div>

      {/* ── Footer Stats ────────────────────────────────── */}
      <div className="bg-white border-t border-slate-200 px-6 py-2 flex items-center justify-between text-[10px] text-slate-400 flex-shrink-0">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <BarChart3 className="w-3 h-3" />
            {dashboard.widgets.length} widget{dashboard.widgets.length !== 1 ? 's' : ''}
          </span>
          {crossFilter && (
            <span className="flex items-center gap-1 text-violet-600">
              <Filter className="w-3 h-3" />
              Cross-filter active ({crossFilter.filters.length} condition{crossFilter.filters.length !== 1 ? 's' : ''})
            </span>
          )}
        </div>
        {lastRefresh && (
          <span>Last refresh: {lastRefresh.toLocaleTimeString()}</span>
        )}
      </div>
    </div>
  );
}

export default function DashboardViewPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
      </div>
    }>
      <DashboardViewContent />
    </Suspense>
  );
}

