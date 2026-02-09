'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  Network, 
  Plus, 
  Database, 
  ArrowRight,
  Search,
  FileText,
  ChevronRight,
  Edit2,
  Trash2,
  Settings,
  Filter,
  RefreshCw,
  MoreHorizontal,
  Calendar,
  User,
  Tag
} from 'lucide-react';

import { useToast } from '@/components/Toast';

export default function ReportTypesPage() {
  const { showToast } = useToast();
  const [reportTypes, setReportTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchReportTypes = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/report-types');
      const data = await res.json();
      if (Array.isArray(data)) setReportTypes(data);
    } catch (err) {
      console.error('Failed to fetch report types', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportTypes();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this report type? This will affect any reports built on it.')) return;
    
    try {
      const res = await fetch(`/api/report-types?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Report type deleted successfully', 'success');
        fetchReportTypes();
      } else {
        const err = await res.json();
        showToast(`Error: ${err.error}`, 'error');
      }
    } catch (err) {
      showToast('Failed to delete report type', 'error');
    }
  };

  const filteredTypes = reportTypes.filter(t => 
    t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header Section */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-[1600px] mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-600 rounded-xl shadow-lg shadow-blue-200">
                <Settings className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-blue-600 uppercase tracking-widest">
                  Setup
                </div>
                <h1 className="text-2xl font-bold text-slate-900">Custom Report Types</h1>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={fetchReportTypes}
                className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 bg-white"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <Link 
                href="/report-types/new"
                className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 text-blue-600 font-bold rounded-lg hover:bg-slate-50 transition-all shadow-sm"
              >
                New Custom Report Type
              </Link>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="mt-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-800">All Custom Report Types</h2>
              <ChevronRight className="w-4 h-4 text-slate-400 rotate-90" />
            </div>
            <div className="flex-1 max-w-md relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text"
                placeholder="Search report types..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-100 border-transparent rounded-lg text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
              />
            </div>
            <div className="flex items-center gap-2">
              <button className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg border border-slate-200">
                <Filter className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Table Section */}
      <div className="max-w-[1600px] mx-auto px-6 py-8">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-200">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Label</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Name</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Description</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Base Object</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Created Date</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  [1, 2, 3].map(i => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={6} className="px-6 py-4"><div className="h-4 bg-slate-100 rounded w-full"></div></td>
                    </tr>
                  ))
                ) : filteredTypes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-20 text-center">
                      <div className="flex flex-col items-center gap-3 text-slate-400">
                        <FileText className="w-12 h-12 opacity-20" />
                        <p className="font-medium">No report types found</p>
                        <Link href="/report-types/new" className="text-blue-600 font-bold hover:underline">Create your first one</Link>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredTypes.map((type) => (
                    <tr key={type.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-6 py-4">
                        <Link 
                          href={`/reports/new?typeId=${type.id}`}
                          className="text-sm font-bold text-blue-600 hover:underline flex items-center gap-2"
                        >
                          {type.name}
                        </Link>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-slate-600 font-mono bg-slate-100 px-2 py-0.5 rounded">
                          {type.name.replace(/\s+/g, '_')}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-slate-500 max-w-xs truncate">
                          {type.description || 'No description provided'}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Tag className="w-3 h-3 text-slate-400" />
                          <span className="text-sm text-slate-700 font-medium">{type.base_object}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-slate-500">
                          <Calendar className="w-3 h-3" />
                          <span className="text-sm">{new Date(type.created_at).toLocaleDateString()}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Link 
                            href={`/report-types/new?editId=${type.id}`}
                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </Link>
                          <button 
                            onClick={() => handleDelete(type.id)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <div className="w-px h-4 bg-slate-200 mx-1"></div>
                          <Link 
                            href={`/reports/new?typeId=${type.id}`}
                            className="flex items-center gap-1 px-3 py-1.5 bg-blue-50 text-blue-600 text-xs font-bold rounded-lg hover:bg-blue-600 hover:text-white transition-all"
                          >
                            Build Report
                            <ChevronRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
              {filteredTypes.length} items • Sorted by Label • Updated just now
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
