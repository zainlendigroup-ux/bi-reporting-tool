'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Plus,
  Search,
  MoreVertical,
  Eye,
  Edit3,
  Trash2,
  Copy,
  Clock,
  Globe,
  Lock,
  ChevronRight,
  FileText,
  BarChart3,
  Star,
  StarOff,
  Filter,
  SortAsc,
  Grid3X3,
  List,
} from 'lucide-react';
import { useToast } from '@/components/Toast';

interface Dashboard {
  id: string;
  name: string;
  description: string;
  is_published: boolean;
  widgets: any[];
  layout: any[];
  created_at: string;
  updated_at: string;
}

export default function DashboardsPage() {
  const { showToast } = useToast();
  const router = useRouter();

  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<'updated' | 'name' | 'created'>('updated');
  const [filterPublished, setFilterPublished] = useState<'all' | 'published' | 'draft'>('all');
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadDashboards();
    // Load favorites from localStorage
    const saved = localStorage.getItem('dashboard-favorites');
    if (saved) setFavorites(new Set(JSON.parse(saved)));
  }, []);

  const loadDashboards = async () => {
    try {
      const res = await fetch('/api/dashboards');
      const data = await res.json();
      setDashboards(Array.isArray(data) ? data : []);
    } catch (e) {
      showToast('Failed to load dashboards', 'error');
    } finally {
      setLoading(false);
    }
  };

  const deleteDashboard = async (id: string) => {
    if (!confirm('Delete this dashboard? This cannot be undone.')) return;
    try {
      await fetch(`/api/dashboards?id=${id}`, { method: 'DELETE' });
      showToast('Dashboard deleted', 'success');
      loadDashboards();
    } catch {
      showToast('Failed to delete', 'error');
    }
  };

  const duplicateDashboard = async (dash: Dashboard) => {
    try {
      const res = await fetch('/api/dashboards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${dash.name} (Copy)`,
          description: dash.description,
          layout: dash.layout,
          widgets: dash.widgets,
          isPublished: false,
        }),
      });
      if (res.ok) {
        showToast('Dashboard duplicated', 'success');
        loadDashboards();
      }
    } catch {
      showToast('Failed to duplicate', 'error');
    }
  };

  const toggleFavorite = (id: string) => {
    const next = new Set(favorites);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setFavorites(next);
    localStorage.setItem('dashboard-favorites', JSON.stringify(Array.from(next)));
  };

  // Filtered & sorted dashboards
  const filtered = dashboards
    .filter(d => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (!d.name.toLowerCase().includes(q) && !(d.description || '').toLowerCase().includes(q)) return false;
      }
      if (filterPublished === 'published' && !d.is_published) return false;
      if (filterPublished === 'draft' && d.is_published) return false;
      return true;
    })
    .sort((a, b) => {
      // Favorites first
      const aFav = favorites.has(a.id) ? 0 : 1;
      const bFav = favorites.has(b.id) ? 0 : 1;
      if (aFav !== bFav) return aFav - bFav;

      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'created') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const formatRelative = (d: string) => {
    const diff = Date.now() - new Date(d).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return formatDate(d);
  };

  return (
    <div className="flex-1 bg-slate-50 min-h-screen">
      {/* ── Header ────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-200">
                <LayoutDashboard className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboards</h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  Compose interactive dashboards from your saved reports
                </p>
              </div>
            </div>

            <Link
              href="/dashboards/builder"
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-lg text-sm font-semibold hover:from-violet-700 hover:to-purple-700 transition-all shadow-lg shadow-violet-200 active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              New Dashboard
            </Link>
          </div>
        </div>
      </div>

      {/* ── Toolbar ───────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-8 py-4">
        <div className="flex items-center justify-between gap-4">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search dashboards..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none transition-all"
            />
          </div>

          <div className="flex items-center gap-3">
            {/* Filter: Published */}
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
              {(['all', 'published', 'draft'] as const).map(val => (
                <button
                  key={val}
                  onClick={() => setFilterPublished(val)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all capitalize ${
                    filterPublished === val
                      ? 'bg-violet-100 text-violet-700'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>

            {/* Sort */}
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-600 focus:ring-2 focus:ring-violet-500 outline-none"
            >
              <option value="updated">Last Modified</option>
              <option value="name">Name</option>
              <option value="created">Date Created</option>
            </select>

            {/* View toggle */}
            <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-md transition-all ${viewMode === 'grid' ? 'bg-violet-100 text-violet-700' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-md transition-all ${viewMode === 'list' ? 'bg-violet-100 text-violet-700' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Content ───────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-8 pb-12">
        {loading ? (
          <div className="flex items-center justify-center py-32">
            <div className="w-8 h-8 border-3 border-violet-200 border-t-violet-600 rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-16 text-center">
            <div className="w-20 h-20 mx-auto rounded-2xl bg-violet-50 flex items-center justify-center mb-6">
              <LayoutDashboard className="w-10 h-10 text-violet-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">
              {searchQuery ? 'No dashboards found' : 'Create Your First Dashboard'}
            </h3>
            <p className="text-slate-500 text-sm max-w-md mx-auto mb-8">
              {searchQuery
                ? 'Try a different search term or create a new dashboard.'
                : 'Dashboards let you compose multiple reports, charts, and KPIs into a single interactive view.'}
            </p>
            {!searchQuery && (
              <Link
                href="/dashboards/builder"
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-lg text-sm font-semibold hover:from-violet-700 hover:to-purple-700 transition-all shadow-lg shadow-violet-200"
              >
                <Plus className="w-4 h-4" />
                New Dashboard
              </Link>
            )}
          </div>
        ) : viewMode === 'grid' ? (
          /* ── Grid View ───────────────────────────── */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(dash => (
              <div
                key={dash.id}
                className="group bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-violet-200 transition-all duration-200 overflow-hidden"
              >
                {/* Card preview area */}
                <div
                  className="h-40 bg-gradient-to-br from-slate-50 to-slate-100 relative cursor-pointer border-b border-slate-100"
                  onClick={() => router.push(`/dashboards/view?id=${dash.id}`)}
                >
                  {/* Mini widget preview */}
                  <div className="absolute inset-4 flex flex-wrap gap-2">
                    {(dash.widgets || []).slice(0, 6).map((w: any, i: number) => (
                      <div
                        key={i}
                        className={`rounded-md border border-slate-200 bg-white shadow-sm ${
                          i < 2 ? 'w-[calc(50%-4px)] h-14' : 'w-[calc(33%-5px)] h-10'
                        }`}
                      >
                        <div className="p-1.5">
                          <div className="h-1.5 w-2/3 bg-slate-200 rounded-full mb-1" />
                          <div className="h-1 w-1/2 bg-slate-100 rounded-full" />
                        </div>
                      </div>
                    ))}
                    {(dash.widgets || []).length === 0 && (
                      <div className="flex items-center justify-center w-full h-full text-slate-300">
                        <Grid3X3 className="w-8 h-8" />
                      </div>
                    )}
                  </div>

                  {/* Hover overlay */}
                  <div className="absolute inset-0 bg-violet-600/0 group-hover:bg-violet-600/5 transition-all flex items-center justify-center">
                    <div className="opacity-0 group-hover:opacity-100 transition-all bg-white rounded-lg shadow-lg px-4 py-2 flex items-center gap-2 text-sm font-semibold text-violet-700">
                      <Eye className="w-4 h-4" />
                      View Dashboard
                    </div>
                  </div>

                  {/* Status badge */}
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    <button
                      onClick={e => { e.stopPropagation(); toggleFavorite(dash.id); }}
                      className="p-1 rounded-md bg-white/80 hover:bg-white shadow-sm transition-all"
                    >
                      {favorites.has(dash.id) ? (
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      ) : (
                        <StarOff className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                      dash.is_published
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}>
                      {dash.is_published ? <Globe className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                      {dash.is_published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                </div>

                {/* Card info */}
                <div className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-slate-900 text-sm truncate">{dash.name}</h3>
                      {dash.description && (
                        <p className="text-xs text-slate-500 mt-0.5 truncate">{dash.description}</p>
                      )}
                    </div>
                    <div className="relative">
                      <button
                        onClick={() => setActiveMenu(activeMenu === dash.id ? null : dash.id)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 transition-all text-slate-400 hover:text-slate-600"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {activeMenu === dash.id && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setActiveMenu(null)} />
                          <div className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1 w-44">
                            <button
                              onClick={() => { router.push(`/dashboards/view?id=${dash.id}`); setActiveMenu(null); }}
                              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                            >
                              <Eye className="w-4 h-4 text-slate-400" /> View
                            </button>
                            <button
                              onClick={() => { router.push(`/dashboards/builder?editId=${dash.id}`); setActiveMenu(null); }}
                              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                            >
                              <Edit3 className="w-4 h-4 text-slate-400" /> Edit
                            </button>
                            <button
                              onClick={() => { duplicateDashboard(dash); setActiveMenu(null); }}
                              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                            >
                              <Copy className="w-4 h-4 text-slate-400" /> Duplicate
                            </button>
                            <div className="border-t border-slate-100 my-1" />
                            <button
                              onClick={() => { deleteDashboard(dash.id); setActiveMenu(null); }}
                              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" /> Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 mt-3 text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <BarChart3 className="w-3 h-3" />
                      {(dash.widgets || []).length} widget{(dash.widgets || []).length !== 1 ? 's' : ''}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatRelative(dash.updated_at)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* ── List View ───────────────────────────── */
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left py-3 px-5 text-xs font-bold text-slate-500 uppercase tracking-wider">Dashboard</th>
                  <th className="text-left py-3 px-5 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="text-center py-3 px-5 text-xs font-bold text-slate-500 uppercase tracking-wider">Widgets</th>
                  <th className="text-left py-3 px-5 text-xs font-bold text-slate-500 uppercase tracking-wider">Last Modified</th>
                  <th className="text-right py-3 px-5 text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(dash => (
                  <tr key={dash.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <button onClick={() => toggleFavorite(dash.id)} className="flex-shrink-0">
                          {favorites.has(dash.id) ? (
                            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                          ) : (
                            <StarOff className="w-4 h-4 text-slate-300 hover:text-slate-400" />
                          )}
                        </button>
                        <div>
                          <Link
                            href={`/dashboards/view?id=${dash.id}`}
                            className="text-sm font-semibold text-slate-900 hover:text-violet-700 transition-colors"
                          >
                            {dash.name}
                          </Link>
                          {dash.description && (
                            <p className="text-xs text-slate-400 mt-0.5 max-w-md truncate">{dash.description}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                        dash.is_published ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}>
                        {dash.is_published ? <Globe className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                        {dash.is_published ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-center text-sm text-slate-600 font-medium">
                      {(dash.widgets || []).length}
                    </td>
                    <td className="py-3.5 px-5 text-sm text-slate-500">
                      {formatRelative(dash.updated_at)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => router.push(`/dashboards/view?id=${dash.id}`)}
                          className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-violet-600 transition-all"
                          title="View"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => router.push(`/dashboards/builder?editId=${dash.id}`)}
                          className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-blue-600 transition-all"
                          title="Edit"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deleteDashboard(dash.id)}
                          className="p-2 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-all"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Stats footer */}
        {!loading && dashboards.length > 0 && (
          <div className="mt-6 flex items-center justify-between text-xs text-slate-400">
            <span>
              Showing {filtered.length} of {dashboards.length} dashboard{dashboards.length !== 1 ? 's' : ''}
            </span>
            <span>
              {dashboards.filter(d => d.is_published).length} published • {dashboards.filter(d => !d.is_published).length} drafts
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

