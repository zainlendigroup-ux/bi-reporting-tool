'use client';

import React, { useEffect, useState } from 'react';
import { PivotTable } from '@/components/PivotTable';
import { 
  TrendingUp, 
  Database, 
  FileText, 
  Clock, 
  ArrowUpRight, 
  MoreVertical,
  Plus
} from 'lucide-react';

export default function DashboardPage() {
  const [stats, setStats] = useState({ reports: 0, sources: 0, lastRefresh: '...' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const res = await fetch('/api/stats');
        const data = await res.json();
        setStats(data);
      } catch (err) {
        console.error('Failed to fetch stats', err);
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  const metrics = [
    { label: 'Total Reports', value: stats.reports, icon: FileText, trend: '+12%', color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Active Sources', value: stats.sources, icon: Database, trend: 'Stable', color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: 'System Health', value: '99.9%', icon: TrendingUp, trend: '+0.1%', color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Last Sync', value: stats.lastRefresh, icon: Clock, trend: '2m ago', color: 'text-amber-600', bg: 'bg-amber-50' },
  ];

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Executive Overview</h1>
          <p className="text-slate-500 mt-1">Real-time intelligence across your enterprise data sources.</p>
        </div>
        <div className="flex gap-3">
          <button className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-all shadow-sm">
            Export PDF
          </button>
          <a href="/reports/new" className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-all shadow-md shadow-blue-200">
            <Plus className="w-4 h-4" />
            Create Report
          </a>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((m) => (
          <div key={m.label} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all group">
            <div className="flex justify-between items-start mb-4">
              <div className={`p-3 rounded-lg ${m.bg} ${m.color}`}>
                <m.icon className="w-6 h-6" />
              </div>
              <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full flex items-center gap-1">
                <ArrowUpRight className="w-3 h-3" />
                {m.trend}
              </span>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">{m.label}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {loading ? <span className="animate-pulse">...</span> : m.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Large Report Preview */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex justify-between items-center">
            <h2 className="text-lg font-bold text-slate-900">Recent Performance Data</h2>
            <button className="text-slate-400 hover:text-slate-600">
              <MoreVertical className="w-5 h-5" />
            </button>
          </div>
          <div className="p-6">
            <PivotTable 
              data={[
                { Name: 'Acme Corp', Industry: 'Tech', Amount: 50000, Status: 'Won' },
                { Name: 'Global Industries', Industry: 'Manufacturing', Amount: 75000, Status: 'Negotiation' },
                { Name: 'Stellar Soft', Industry: 'Tech', Amount: 120000, Status: 'Won' },
                { Name: 'Apex Logistics', Industry: 'Transport', Amount: 45000, Status: 'Closed' },
              ]}
              rows={['Name']}
              columns={['Industry']}
              measures={[{ field: 'Amount', aggregation: 'SUM' }]}
            />
          </div>
        </div>

        {/* Side Panel: Recent Activity */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-6">System Activity</h2>
          <div className="space-y-6">
            {[
              { user: 'Zain A.', action: 'Created "Q1 Sales Report"', time: '12m ago' },
              { user: 'System', action: 'Salesforce sync completed', time: '1h ago' },
              { user: 'Admin', action: 'Added Postgres Warehouse', time: '3h ago' },
              { user: 'Zain A.', action: 'Updated "Revenue Pivot"', time: '5h ago' },
            ].map((activity, i) => (
              <div key={i} className="flex gap-4">
                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-600">
                  {activity.user.substring(0, 2)}
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900">{activity.action}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{activity.time} • {activity.user}</p>
                </div>
              </div>
            ))}
          </div>
          <button className="w-full mt-8 py-2 text-sm font-medium text-blue-600 hover:text-blue-700 border border-blue-100 rounded-lg hover:bg-blue-50 transition-all">
            View Audit Logs
          </button>
        </div>
      </div>
    </div>
  );
}
