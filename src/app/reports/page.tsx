'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  FileText, 
  Plus, 
  Search, 
  Filter, 
  RefreshCw, 
  ChevronRight, 
  Edit2, 
  Trash2,
  Calendar,
  Database,
  Layout,
  Play,
  Folder,
  User,
  Star,
  ChevronDown,
  Settings,
  MoreVertical
} from 'lucide-react';
import { useToast } from '@/components/Toast';

export default function ReportsListPage() {
  const { showToast } = useToast();
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('Recent');

  const fetchReports = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/reports');
      const data = await res.json();
      if (Array.isArray(data)) setReports(data);
    } catch (err) {
      console.error('Failed to fetch reports', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this report?')) return;
    
    try {
      const res = await fetch(`/api/reports?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        showToast('Report deleted successfully', 'success');
        fetchReports();
      } else {
        const err = await res.json();
        showToast(`Error: ${err.error}`, 'error');
      }
    } catch (err) {
      showToast('Failed to delete report', 'error');
    }
  };

  const filteredReports = reports.filter(r => 
    r.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sidebarSections = [
    {
      title: 'REPORTS',
      items: [
        { name: 'Recent', icon: FileText },
        { name: 'Created by Me', icon: User },
        { name: 'Private Reports', icon: FileText },
        { name: 'Public Reports', icon: FileText },
        { name: 'All Reports', icon: FileText },
      ],
      section: 'reports'
    },
    {
      title: 'FOLDERS',
      items: [
        { name: 'All Folders', icon: Folder },
        { name: 'Created by Me', icon: Folder },
        { name: 'Shared with Me', icon: Folder },
      ],
      section: 'folders'
    },
    {
      title: 'FAVORITES',
      items: [
        { name: 'All Favorites', icon: Star },
      ],
      section: 'favorites'
    }
  ];

  return (
    <div className="flex h-screen bg-white overflow-hidden">
      {/* Internal Sidebar (Salesforce Style) */}
      <aside className="w-64 border-r border-slate-200 flex flex-col bg-slate-50/50">
        <div className="p-4">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Reports</div>
          <h1 className="text-2xl font-bold text-slate-900 mb-6">Recent</h1>
          <div className="text-xs text-slate-500 mb-6">{filteredReports.length} items</div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 space-y-6">
          {sidebarSections.map((section) => (
            <div key={section.title}>
              <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{section.title}</p>
              <ul className="space-y-0.5">
                {section.items.map((item) => (
                  <li key={item.name}>
                    <button
                      onClick={() => setActiveTab(item.name)}
                      className={`w-full text-left px-3 py-1.5 text-sm rounded transition-colors ${
                        activeTab === item.name 
                          ? 'bg-blue-50 text-blue-700 font-medium border-l-4 border-blue-600 rounded-l-none' 
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {item.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Content Canvas */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Toolbar Section */}
        <header className="h-16 border-b border-slate-200 flex items-center px-6 justify-between bg-white">
          <div className="flex-1 max-w-md relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text"
              placeholder="Search recent reports..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-1.5 bg-white border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all"
            />
          </div>
          <div className="flex items-center gap-2">
            <Link 
              href="/report-types"
              className="px-4 py-1.5 bg-white border border-slate-300 text-blue-600 text-sm font-bold rounded hover:bg-slate-50 transition-all shadow-sm"
            >
              New Report
            </Link>
            <button className="px-4 py-1.5 bg-white border border-slate-300 text-blue-600 text-sm font-bold rounded hover:bg-slate-50 transition-all shadow-sm">
              New Folder
            </button>
            <button className="p-1.5 border border-slate-300 rounded hover:bg-slate-50">
              <Settings className="w-4 h-4 text-slate-600" />
            </button>
          </div>
        </header>

        {/* Table Section */}
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse min-w-[1000px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50">
                <th className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer group">
                  <div className="flex items-center gap-1">
                    Report Name <ChevronDown className="w-3 h-3 opacity-0 group-hover:opacity-100" />
                  </div>
                </th>
                <th className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer group border-l border-slate-200">
                  <div className="flex items-center gap-1">
                    Description <ChevronDown className="w-3 h-3 opacity-0 group-hover:opacity-100" />
                  </div>
                </th>
                <th className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer group border-l border-slate-200">
                  <div className="flex items-center gap-1">
                    Folder <ChevronDown className="w-3 h-3 opacity-0 group-hover:opacity-100" />
                  </div>
                </th>
                <th className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer group border-l border-slate-200">
                  <div className="flex items-center gap-1">
                    Created By <ChevronDown className="w-3 h-3 opacity-0 group-hover:opacity-100" />
                  </div>
                </th>
                <th className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer group border-l border-slate-200">
                  <div className="flex items-center gap-1">
                    Created On <ChevronDown className="w-3 h-3 opacity-0 group-hover:opacity-100" />
                  </div>
                </th>
                <th className="px-4 py-2 text-xs font-bold text-slate-600 border-l border-slate-200">Subscribed</th>
                <th className="px-4 py-2 w-10 border-l border-slate-200"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [1, 2, 3, 4, 5].map(i => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={7} className="px-4 py-3"><div className="h-4 bg-slate-50 rounded w-full"></div></td>
                  </tr>
                ))
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-20 text-center">
                    <div className="flex flex-col items-center gap-3 text-slate-400">
                      <FileText className="w-12 h-12 opacity-20" />
                      <p className="font-medium text-sm">No reports found in this view.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredReports.map((report) => (
                  <tr key={report.id} className="hover:bg-slate-50/80 transition-colors group">
                    <td className="px-4 py-2.5">
                      <Link 
                        href={`/reports/run?reportId=${report.id}`}
                        className="text-sm font-bold text-blue-600 hover:underline"
                      >
                        {report.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-sm text-slate-500 truncate max-w-xs">
                      {report.description || ''}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="text-sm text-blue-600 hover:underline cursor-pointer">
                        {report.report_types?.name || 'Private Folder'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-sm text-blue-600 hover:underline cursor-pointer">
                      Admin User
                    </td>
                    <td className="px-4 py-2.5 text-sm text-slate-600">
                      {new Date(report.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-2.5"></td>
                    <td className="px-4 py-2.5 text-right relative">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/reports/run?reportId=${report.id}`}
                          className="p-1 text-slate-400 hover:text-green-600 opacity-0 group-hover:opacity-100 transition-all"
                          title="Run Report"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          href={`/reports/new?typeId=${report.report_type_id}&editId=${report.id}`}
                          className="p-1 text-slate-400 hover:text-blue-600 opacity-0 group-hover:opacity-100 transition-all"
                          title="Edit Report"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Link>
                        <button 
                          onClick={() => handleDelete(report.id)}
                          className="p-1 text-slate-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-all"
                          title="Delete Report"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button className="p-1 text-slate-400 hover:bg-slate-100 rounded border border-slate-200">
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
