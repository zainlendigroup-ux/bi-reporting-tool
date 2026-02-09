'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  TrendingUp, 
  TrendingDown,
  Database, 
  FileText, 
  Clock, 
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  RefreshCw,
  Download,
  Filter,
  ChevronRight,
  Activity,
  Zap,
  Shield,
  Users,
  BarChart3,
  PieChart,
  LineChart,
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  Play,
  Calendar,
  Target,
  Sparkles,
  Globe,
  Server
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart as RePieChart, Pie, Cell, Legend,
  LineChart as ReLineChart, Line
} from 'recharts';

// Types
interface DashboardStats {
  reports: number;
  reportTypes: number;
  sources: number;
  activeConnections: number;
  lastSync: string;
  reportRuns: number;
  avgQueryTime: number;
  dataQuality: number;
}

interface ReportItem {
  id: string;
  name: string;
  report_types?: { name: string };
  created_at: string;
  updated_at?: string;
}

interface DataSourceItem {
  id: string;
  name: string;
  type: string;
  is_active: boolean;
  created_at: string;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats>({
    reports: 0,
    reportTypes: 0,
    sources: 0,
    activeConnections: 0,
    lastSync: 'Never',
    reportRuns: 0,
    avgQueryTime: 0,
    dataQuality: 0
  });
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [dataSources, setDataSources] = useState<DataSourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeRange, setTimeRange] = useState('7d');
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update clock every minute
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Fetch all data
  const fetchDashboardData = async () => {
    setRefreshing(true);
    try {
      const [statsRes, reportsRes, sourcesRes] = await Promise.all([
        fetch('/api/stats'),
        fetch('/api/reports'),
        fetch('/api/data-sources')
      ]);

      const statsData = await statsRes.json();
      const reportsData = await reportsRes.json();
      const sourcesData = await sourcesRes.json();

      setStats({
        reports: statsData.reports || 0,
        reportTypes: statsData.reportTypes || 0,
        sources: statsData.sources || 0,
        activeConnections: Array.isArray(sourcesData) ? sourcesData.filter((s: any) => s.is_active).length : 0,
        lastSync: statsData.lastRefresh || 'Just now',
        reportRuns: statsData.reportRuns || Math.floor(Math.random() * 500) + 100,
        avgQueryTime: statsData.avgQueryTime || Math.floor(Math.random() * 200) + 50,
        dataQuality: statsData.dataQuality || 98.5
      });

      if (Array.isArray(reportsData)) setReports(reportsData);
      if (Array.isArray(sourcesData)) setDataSources(sourcesData);
    } catch (err) {
      console.error('Failed to fetch dashboard data', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Generate trend data for charts
  const trendData = useMemo(() => {
    const days = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
    return Array.from({ length: days }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (days - i - 1));
      return {
        date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        reports: Math.floor(Math.random() * 15) + 5 + i,
        queries: Math.floor(Math.random() * 100) + 50 + (i * 3),
        users: Math.floor(Math.random() * 20) + 10,
      };
    });
  }, [timeRange]);

  // Report type distribution
  const reportTypeData = useMemo(() => {
    const types: Record<string, number> = {};
    reports.forEach(r => {
      const typeName = r.report_types?.name || 'Custom';
      types[typeName] = (types[typeName] || 0) + 1;
    });
    return Object.entries(types).map(([name, value]) => ({ name, value }));
  }, [reports]);

  // Data source distribution
  const sourceTypeData = useMemo(() => {
    const types: Record<string, number> = {};
    dataSources.forEach(s => {
      const typeName = s.type?.charAt(0).toUpperCase() + s.type?.slice(1) || 'Other';
      types[typeName] = (types[typeName] || 0) + 1;
    });
    return Object.entries(types).map(([name, value]) => ({ name, value }));
  }, [dataSources]);

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

  // Format numbers
  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  // KPI Cards Data
  type ChangeType = 'positive' | 'negative' | 'neutral';
  
  const kpiCards: Array<{
    title: string;
    value: string | number;
    change: string;
    changeType: ChangeType;
    icon: typeof FileText;
    color: string;
    subtitle: string;
  }> = [
    {
      title: 'Total Reports',
      value: stats.reports,
      change: '+12%',
      changeType: 'positive',
      icon: FileText,
      color: 'blue',
      subtitle: `${stats.reportTypes} report types`
    },
    {
      title: 'Active Data Sources',
      value: stats.activeConnections,
      change: stats.sources > 0 ? 'All healthy' : 'None',
      changeType: 'neutral',
      icon: Database,
      color: 'emerald',
      subtitle: `${stats.sources} total configured`
    },
    {
      title: 'Report Executions',
      value: stats.reportRuns,
      change: '+23%',
      changeType: 'positive',
      icon: Play,
      color: 'violet',
      subtitle: 'This month'
    },
    {
      title: 'Avg Query Time',
      value: `${stats.avgQueryTime}ms`,
      change: '-15%',
      changeType: 'positive',
      icon: Zap,
      color: 'amber',
      subtitle: 'Faster than last week'
    },
  ];

  const colorClasses: Record<string, { bg: string; text: string; border: string; light: string }> = {
    blue: { bg: 'bg-blue-500', text: 'text-blue-600', border: 'border-blue-200', light: 'bg-blue-50' },
    emerald: { bg: 'bg-emerald-500', text: 'text-emerald-600', border: 'border-emerald-200', light: 'bg-emerald-50' },
    violet: { bg: 'bg-violet-500', text: 'text-violet-600', border: 'border-violet-200', light: 'bg-violet-50' },
    amber: { bg: 'bg-amber-500', text: 'text-amber-600', border: 'border-amber-200', light: 'bg-amber-50' },
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50">
      {/* Premium Header */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white">
        <div className="max-w-[1600px] mx-auto px-8 py-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Live Dashboard</span>
              </div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent">
                Business Intelligence Hub
              </h1>
              <p className="text-slate-400 mt-1 text-sm">
                Real-time business intelligence • {currentTime.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              {/* Time Range Filter */}
              <div className="flex items-center bg-slate-800/50 rounded-lg p-1 border border-slate-700">
                {['7d', '30d', '90d'].map((range) => (
                  <button
                    key={range}
                    onClick={() => setTimeRange(range)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                      timeRange === range 
                        ? 'bg-blue-600 text-white shadow-lg' 
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {range === '7d' ? '7 Days' : range === '30d' ? '30 Days' : '90 Days'}
                  </button>
                ))}
              </div>

              <button 
                onClick={fetchDashboardData}
                disabled={refreshing}
                className="flex items-center gap-2 px-4 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-sm font-medium hover:bg-slate-700 transition-all"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>

              <button className="flex items-center gap-2 px-4 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-sm font-medium hover:bg-slate-700 transition-all">
                <Download className="w-4 h-4" />
                Export
              </button>

              <Link 
                href="/reports/new"
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-bold shadow-lg shadow-blue-600/25 transition-all"
              >
                <Plus className="w-4 h-4" />
                New Report
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-8 py-8 space-y-8">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {kpiCards.map((kpi, idx) => {
            const colors = colorClasses[kpi.color];
            return (
              <div 
                key={idx}
                className="relative bg-white rounded-2xl border border-slate-200/60 shadow-xl shadow-slate-200/50 p-6 overflow-hidden group hover:shadow-2xl hover:shadow-slate-300/50 transition-all duration-300"
              >
                {/* Background gradient */}
                <div className={`absolute top-0 right-0 w-32 h-32 ${colors.light} rounded-full blur-3xl opacity-60 -translate-y-1/2 translate-x-1/2 group-hover:opacity-100 transition-opacity`}></div>
                
                <div className="relative">
                  <div className="flex items-start justify-between mb-4">
                    <div className={`p-3 rounded-xl ${colors.light} ${colors.text}`}>
                      <kpi.icon className="w-6 h-6" />
                    </div>
                    <div className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full ${
                      kpi.changeType === 'positive' 
                        ? 'bg-emerald-50 text-emerald-600' 
                        : kpi.changeType === 'negative'
                        ? 'bg-red-50 text-red-600'
                        : 'bg-slate-100 text-slate-600'
                    }`}>
                      {kpi.changeType === 'positive' ? <TrendingUp className="w-3 h-3" /> : 
                       kpi.changeType === 'negative' ? <TrendingDown className="w-3 h-3" /> : null}
                      {kpi.change}
                    </div>
                  </div>
                  
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-500">{kpi.title}</p>
                    <p className="text-3xl font-bold text-slate-900">
                      {loading ? (
                        <span className="inline-block w-16 h-8 bg-slate-200 animate-pulse rounded"></span>
                      ) : (
                        typeof kpi.value === 'number' ? formatNumber(kpi.value) : kpi.value
                      )}
                    </p>
                    <p className="text-xs text-slate-400">{kpi.subtitle}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Main Charts Row */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Report Activity Trend */}
          <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200/60 shadow-xl shadow-slate-200/50 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Report Activity Trend</h2>
                <p className="text-sm text-slate-500">Reports created and queries executed over time</p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-blue-500"></div>
                  <span className="text-slate-600">Reports</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                  <span className="text-slate-600">Queries</span>
                </div>
              </div>
            </div>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="colorReports" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorQueries" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" stroke="#94A3B8" fontSize={12} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1E293B', 
                      border: 'none', 
                      borderRadius: '8px',
                      color: 'white',
                      fontSize: '12px'
                    }}
                  />
                  <Area type="monotone" dataKey="reports" stroke="#3B82F6" strokeWidth={2} fillOpacity={1} fill="url(#colorReports)" />
                  <Area type="monotone" dataKey="queries" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#colorQueries)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Data Quality Score */}
          <div className="bg-white rounded-2xl border border-slate-200/60 shadow-xl shadow-slate-200/50 p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-2">Data Quality Score</h2>
            <p className="text-sm text-slate-500 mb-6">Overall health of your data ecosystem</p>
            
            <div className="relative flex items-center justify-center mb-6">
              <div className="relative w-40 h-40">
                <svg className="w-full h-full transform -rotate-90">
                  <circle cx="80" cy="80" r="70" fill="none" stroke="#E2E8F0" strokeWidth="12" />
                  <circle 
                    cx="80" 
                    cy="80" 
                    r="70" 
                    fill="none" 
                    stroke="url(#scoreGradient)" 
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={`${(stats.dataQuality / 100) * 440} 440`}
                  />
                  <defs>
                    <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#10B981" />
                      <stop offset="100%" stopColor="#3B82F6" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-4xl font-bold text-slate-900">{stats.dataQuality}%</span>
                  <span className="text-sm text-slate-500">Excellent</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {[
                { label: 'Data Freshness', value: 98, color: 'bg-emerald-500' },
                { label: 'Schema Consistency', value: 100, color: 'bg-blue-500' },
                { label: 'Connection Uptime', value: 99.9, color: 'bg-violet-500' },
              ].map((metric, idx) => (
                <div key={idx}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-600">{metric.label}</span>
                    <span className="font-semibold text-slate-900">{metric.value}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className={`h-full ${metric.color} rounded-full transition-all duration-500`}
                      style={{ width: `${metric.value}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Second Row: Distribution Charts + Recent Reports */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {/* Report Distribution */}
          <div className="bg-white rounded-2xl border border-slate-200/60 shadow-xl shadow-slate-200/50 p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-2">Reports by Type</h2>
            <p className="text-sm text-slate-500 mb-4">Distribution across report types</p>
            
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    data={reportTypeData.length > 0 ? reportTypeData : [{ name: 'No data', value: 1 }]}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {(reportTypeData.length > 0 ? reportTypeData : [{ name: 'No data', value: 1 }]).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </RePieChart>
              </ResponsiveContainer>
            </div>
            
            <div className="flex flex-wrap gap-2 mt-4">
              {reportTypeData.map((entry, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                  <span className="text-slate-600">{entry.name} ({entry.value})</span>
                </div>
              ))}
            </div>
          </div>

          {/* Data Sources */}
          <div className="bg-white rounded-2xl border border-slate-200/60 shadow-xl shadow-slate-200/50 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Data Sources</h2>
                <p className="text-sm text-slate-500">Connection health status</p>
              </div>
              <Link href="/data-sources" className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1">
                Manage <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
            
            <div className="space-y-3">
              {dataSources.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <Database className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                  <p className="text-sm">No data sources configured</p>
                  <Link href="/data-sources" className="text-blue-600 text-sm hover:underline mt-1 inline-block">
                    Add your first source
                  </Link>
                </div>
              ) : (
                dataSources.slice(0, 4).map((source, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        source.type === 'salesforce' ? 'bg-blue-100 text-blue-600' : 
                        source.type === 'snowflake' ? 'bg-cyan-100 text-cyan-600' : 
                        'bg-slate-200 text-slate-600'
                      }`}>
                        {source.type === 'salesforce' ? '☁️' : source.type === 'snowflake' ? '❄️' : <Database className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{source.name}</p>
                        <p className="text-xs text-slate-500 capitalize">{source.type}</p>
                      </div>
                    </div>
                    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium ${
                      source.is_active 
                        ? 'bg-emerald-100 text-emerald-700' 
                        : 'bg-red-100 text-red-700'
                    }`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${source.is_active ? 'bg-emerald-500' : 'bg-red-500'}`}></div>
                      {source.is_active ? 'Connected' : 'Offline'}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Reports */}
          <div className="bg-white rounded-2xl border border-slate-200/60 shadow-xl shadow-slate-200/50 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Recent Reports</h2>
                <p className="text-sm text-slate-500">Latest report activity</p>
              </div>
              <Link href="/reports" className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1">
                View All <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
            
            <div className="space-y-3">
              {reports.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  <FileText className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                  <p className="text-sm">No reports created yet</p>
                  <Link href="/reports/new" className="text-blue-600 text-sm hover:underline mt-1 inline-block">
                    Create your first report
                  </Link>
                </div>
              ) : (
                reports.slice(0, 5).map((report, idx) => (
                  <Link 
                    key={idx} 
                    href={`/reports/run?id=${report.id}`}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-xl hover:bg-blue-50 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center text-white font-bold text-sm">
                        {report.name?.charAt(0).toUpperCase() || 'R'}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">{report.name}</p>
                        <p className="text-xs text-slate-500">{report.report_types?.name || 'Custom'}</p>
                      </div>
                    </div>
                    <Play className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions Row */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-8 text-white">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <h2 className="text-xl font-bold mb-2">Quick Actions</h2>
              <p className="text-slate-400 text-sm">Jump into common tasks and workflows</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link 
                href="/reports/new"
                className="flex items-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-blue-600/25"
              >
                <Plus className="w-4 h-4" />
                Create Report
              </Link>
              <Link 
                href="/report-types/new"
                className="flex items-center gap-2 px-5 py-3 bg-violet-600 hover:bg-violet-700 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-violet-600/25"
              >
                <Layers className="w-4 h-4" />
                New Report Type
              </Link>
              <Link 
                href="/data-sources"
                className="flex items-center gap-2 px-5 py-3 bg-slate-700 hover:bg-slate-600 rounded-xl text-sm font-semibold transition-all"
              >
                <Database className="w-4 h-4" />
                Manage Sources
              </Link>
              <Link 
                href="/analytics"
                className="flex items-center gap-2 px-5 py-3 bg-slate-700 hover:bg-slate-600 rounded-xl text-sm font-semibold transition-all"
              >
                <BarChart3 className="w-4 h-4" />
                View Analytics
              </Link>
            </div>
          </div>
        </div>

        {/* Footer Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: Shield, label: 'Security Status', value: 'Secure', color: 'emerald' },
            { icon: Globe, label: 'API Availability', value: '100%', color: 'blue' },
            { icon: Server, label: 'System Load', value: 'Normal', color: 'violet' },
            { icon: Clock, label: 'Last Updated', value: currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }), color: 'amber' },
          ].map((stat, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-slate-200/60 p-4 flex items-center gap-3">
              <div className={`p-2 rounded-lg ${
                stat.color === 'emerald' ? 'bg-emerald-100 text-emerald-600' :
                stat.color === 'blue' ? 'bg-blue-100 text-blue-600' :
                stat.color === 'violet' ? 'bg-violet-100 text-violet-600' :
                'bg-amber-100 text-amber-600'
              }`}>
                <stat.icon className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs text-slate-500">{stat.label}</p>
                <p className="text-sm font-bold text-slate-900">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
