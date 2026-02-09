'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, AreaChart, Area, RadialBarChart, RadialBar,
  ComposedChart, Legend
} from 'recharts';
import { 
  Plus, Download, Filter, Calendar, Settings, Trash2, Move, 
  BarChart3, LineChart as LineChartIcon, PieChart as PieChartIcon, 
  TrendingUp, Activity, Target, Layers, Save, RefreshCw, 
  ChevronDown, X, GripVertical, Maximize2, Minimize2,
  LayoutGrid, Copy, Edit3, Eye, Sparkles, Zap, Database,
  FileText, Clock, ArrowUpRight, ArrowDownRight, MoreVertical
} from 'lucide-react';

// Types
interface WidgetConfig {
  id: string;
  type: 'kpi' | 'line' | 'bar' | 'pie' | 'area' | 'gauge' | 'table' | 'trend';
  title: string;
  size: 'small' | 'medium' | 'large' | 'full';
  dataSource?: string;
  metric?: string;
  filters?: Record<string, any>;
  color?: string;
  showLegend?: boolean;
  reportId?: string;
}

interface DashboardConfig {
  id: string;
  name: string;
  widgets: WidgetConfig[];
  createdAt: string;
  updatedAt: string;
}

// Sample data generators
// Note: These use Math.random() but are only called in useEffect on client side
const generateTrendData = (days: number = 7) => {
  return Array.from({ length: days }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (days - i - 1));
    return {
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      value: Math.floor(Math.random() * 100) + 50,
      target: 75,
      previous: Math.floor(Math.random() * 80) + 40,
    };
  });
};

const generatePieData = () => [
  { name: 'Salesforce', value: 45, color: '#3B82F6' },
  { name: 'Snowflake', value: 30, color: '#10B981' },
  { name: 'PostgreSQL', value: 15, color: '#F59E0B' },
  { name: 'Other', value: 10, color: '#8B5CF6' },
];

const generateBarData = () => [
  { name: 'Jan', current: 4000, previous: 3500 },
  { name: 'Feb', current: 3000, previous: 2800 },
  { name: 'Mar', current: 5000, previous: 4200 },
  { name: 'Apr', current: 2780, previous: 3100 },
  { name: 'May', current: 4890, previous: 4000 },
  { name: 'Jun', current: 3390, previous: 3200 },
];

const WIDGET_TYPES = [
  { type: 'kpi', icon: Target, label: 'KPI Card', description: 'Single metric with trend' },
  { type: 'line', icon: LineChartIcon, label: 'Line Chart', description: 'Trends over time' },
  { type: 'bar', icon: BarChart3, label: 'Bar Chart', description: 'Compare values' },
  { type: 'pie', icon: PieChartIcon, label: 'Pie Chart', description: 'Distribution breakdown' },
  { type: 'area', icon: Activity, label: 'Area Chart', description: 'Cumulative trends' },
  { type: 'gauge', icon: Zap, label: 'Gauge', description: 'Progress indicator' },
  { type: 'trend', icon: TrendingUp, label: 'Trend Card', description: 'Mini sparkline' },
  { type: 'table', icon: Layers, label: 'Data Table', description: 'Tabular data view' },
];

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

const SIZE_CLASSES: Record<string, string> = {
  small: 'col-span-1',
  medium: 'col-span-1 lg:col-span-2',
  large: 'col-span-1 lg:col-span-2 xl:col-span-3',
  full: 'col-span-full',
};

// Widget Components
const KPIWidget = ({ config, onEdit, onDelete }: { config: WidgetConfig; onEdit: () => void; onDelete: () => void }) => {
  // Use useState + useEffect to generate values only on client to avoid hydration mismatch
  const [value, setValue] = useState<number | null>(null);
  const [change, setChange] = useState<string>('');
  const [isPositive, setIsPositive] = useState(false);

  useEffect(() => {
    // Generate values only on client side
    const val = Math.floor(Math.random() * 10000) + 1000;
    const chg = (Math.random() * 30 - 10).toFixed(1);
    setValue(val);
    setChange(chg);
    setIsPositive(parseFloat(chg) > 0);
  }, []);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6 hover:shadow-xl transition-all group relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-50 to-transparent rounded-full -translate-y-1/2 translate-x-1/2 opacity-50"></div>
      
      <div className="flex justify-between items-start mb-4 relative">
        <div className={`p-3 rounded-xl bg-gradient-to-br ${config.color || 'from-blue-500 to-blue-600'} text-white shadow-lg`}>
          <Target className="w-5 h-5" />
        </div>
        <WidgetActions onEdit={onEdit} onDelete={onDelete} />
      </div>
      
      <div className="relative">
        <p className="text-sm font-medium text-slate-500 mb-1">{config.title}</p>
        <p className="text-3xl font-bold text-slate-900 mb-2">
          {value !== null ? value.toLocaleString('en-US') : '—'}
        </p>
        {change && (
          <div className={`flex items-center gap-1 text-sm font-medium ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
            {isPositive ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
            {change}% vs last period
          </div>
        )}
      </div>
    </div>
  );
};

const LineChartWidget = ({ config, onEdit, onDelete }: { config: WidgetConfig; onEdit: () => void; onDelete: () => void }) => {
  const [data, setData] = useState<any[]>([]);

  useEffect(() => {
    setData(generateTrendData(14));
  }, []);
  
  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6 hover:shadow-xl transition-all">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{config.title}</h3>
          <p className="text-sm text-slate-500">Last 14 days performance</p>
        </div>
        <WidgetActions onEdit={onEdit} onDelete={onDelete} />
      </div>
      <div className="h-64">
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <defs>
                <linearGradient id={`line-${config.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} tickLine={false} />
              <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 40px rgba(0,0,0,0.1)' }} />
              <Line type="monotone" dataKey="value" stroke="#3B82F6" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="target" stroke="#10B981" strokeWidth={2} strokeDasharray="5 5" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400">Loading...</div>
        )}
      </div>
    </div>
  );
};

const BarChartWidget = ({ config, onEdit, onDelete }: { config: WidgetConfig; onEdit: () => void; onDelete: () => void }) => {
  const [data, setData] = useState<any[]>([]);

  useEffect(() => {
    setData(generateBarData());
  }, []);
  
  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6 hover:shadow-xl transition-all">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{config.title}</h3>
          <p className="text-sm text-slate-500">Current vs Previous Period</p>
        </div>
        <WidgetActions onEdit={onEdit} onDelete={onDelete} />
      </div>
      <div className="h-64">
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} />
              <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 40px rgba(0,0,0,0.1)' }} />
              <Legend />
              <Bar dataKey="current" name="Current" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="previous" name="Previous" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400">Loading...</div>
        )}
      </div>
    </div>
  );
};

const PieChartWidget = ({ config, onEdit, onDelete }: { config: WidgetConfig; onEdit: () => void; onDelete: () => void }) => {
  const [data, setData] = useState<any[]>([]);

  useEffect(() => {
    setData(generatePieData());
  }, []);
  
  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6 hover:shadow-xl transition-all">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{config.title}</h3>
          <p className="text-sm text-slate-500">Distribution breakdown</p>
        </div>
        <WidgetActions onEdit={onEdit} onDelete={onDelete} />
      </div>
      <div className="h-64 flex items-center">
        {data.length > 0 ? (
          <>
            <div className="w-1/2 h-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {data.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-1/2 space-y-3">
              {data.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
                    <span className="text-sm text-slate-600">{item.name}</span>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">{item.value}%</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400">Loading...</div>
        )}
      </div>
    </div>
  );
};

const AreaChartWidget = ({ config, onEdit, onDelete }: { config: WidgetConfig; onEdit: () => void; onDelete: () => void }) => {
  const [data, setData] = useState<any[]>([]);

  useEffect(() => {
    setData(generateTrendData(30));
  }, []);
  
  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6 hover:shadow-xl transition-all">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{config.title}</h3>
          <p className="text-sm text-slate-500">30-day cumulative trend</p>
        </div>
        <WidgetActions onEdit={onEdit} onDelete={onDelete} />
      </div>
      <div className="h-64">
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id={`area-${config.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="date" stroke="#94A3B8" fontSize={10} tickLine={false} interval={4} />
              <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 40px rgba(0,0,0,0.1)' }} />
              <Area type="monotone" dataKey="value" stroke="#8B5CF6" strokeWidth={2} fillOpacity={1} fill={`url(#area-${config.id})`} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400">Loading...</div>
        )}
      </div>
    </div>
  );
};

const GaugeWidget = ({ config, onEdit, onDelete }: { config: WidgetConfig; onEdit: () => void; onDelete: () => void }) => {
  const [value, setValue] = useState<number | null>(null);
  const [data, setData] = useState<Array<{ name: string; value: number; fill: string }>>([]);

  useEffect(() => {
    // Generate value only on client side
    const val = Math.floor(Math.random() * 40) + 60;
    setValue(val);
    setData([{ name: 'Score', value: val, fill: val > 80 ? '#10B981' : val > 60 ? '#F59E0B' : '#EF4444' }]);
  }, []);
  
  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6 hover:shadow-xl transition-all">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold text-slate-900">{config.title}</h3>
        <WidgetActions onEdit={onEdit} onDelete={onDelete} />
      </div>
      <div className="h-48 relative">
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <RadialBarChart cx="50%" cy="50%" innerRadius="60%" outerRadius="100%" data={data} startAngle={180} endAngle={0}>
              <RadialBar
                background={{ fill: '#E2E8F0' }}
                dataKey="value"
                cornerRadius={10}
              />
            </RadialBarChart>
          </ResponsiveContainer>
        ) : null}
        <div className="absolute inset-0 flex flex-col items-center justify-center mt-8">
          <span className="text-4xl font-bold text-slate-900">{value !== null ? `${value}%` : '—'}</span>
          <span className="text-sm text-slate-500">Performance</span>
        </div>
      </div>
    </div>
  );
};

const TrendWidget = ({ config, onEdit, onDelete }: { config: WidgetConfig; onEdit: () => void; onDelete: () => void }) => {
  const [data, setData] = useState<any[]>([]);
  const [currentValue, setCurrentValue] = useState<number | null>(null);
  const [change, setChange] = useState<string>('');
  const [isPositive, setIsPositive] = useState(false);

  useEffect(() => {
    const trendData = generateTrendData(7);
    setData(trendData);
    if (trendData.length > 0) {
      const curr = trendData[trendData.length - 1].value;
      const prev = trendData[0].value;
      const chg = ((curr - prev) / prev * 100).toFixed(1);
      setCurrentValue(curr);
      setChange(chg);
      setIsPositive(parseFloat(chg) > 0);
    }
  }, []);
  
  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6 hover:shadow-xl transition-all">
      <div className="flex justify-between items-start mb-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{config.title}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{currentValue !== null ? currentValue : '—'}</p>
        </div>
        <WidgetActions onEdit={onEdit} onDelete={onDelete} />
      </div>
      <div className="h-16">
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id={`trend-${config.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={isPositive ? '#10B981' : '#EF4444'} stopOpacity={0.3}/>
                  <stop offset="95%" stopColor={isPositive ? '#10B981' : '#EF4444'} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="value" stroke={isPositive ? '#10B981' : '#EF4444'} strokeWidth={2} fill={`url(#trend-${config.id})`} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">Loading...</div>
        )}
      </div>
      {change && (
        <div className={`flex items-center gap-1 mt-2 text-sm font-medium ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
          {isPositive ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
          {change}% from last week
        </div>
      )}
    </div>
  );
};

const TableWidget = ({ config, onEdit, onDelete }: { config: WidgetConfig; onEdit: () => void; onDelete: () => void }) => {
  const tableData = [
    { report: 'Q1 Sales Summary', runs: 156, avgTime: '2.3s', lastRun: '5m ago' },
    { report: 'Customer Analytics', runs: 89, avgTime: '4.1s', lastRun: '1h ago' },
    { report: 'Pipeline Forecast', runs: 234, avgTime: '1.8s', lastRun: '10m ago' },
    { report: 'Revenue by Region', runs: 67, avgTime: '3.5s', lastRun: '2h ago' },
    { report: 'Lead Conversion', runs: 112, avgTime: '2.9s', lastRun: '30m ago' },
  ];
  
  return (
    <div className="bg-white rounded-2xl border border-slate-200/60 shadow-lg p-6 hover:shadow-xl transition-all">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{config.title}</h3>
          <p className="text-sm text-slate-500">Top performing reports</p>
        </div>
        <WidgetActions onEdit={onEdit} onDelete={onDelete} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="text-left py-3 px-2 text-xs font-semibold text-slate-500 uppercase">Report</th>
              <th className="text-right py-3 px-2 text-xs font-semibold text-slate-500 uppercase">Runs</th>
              <th className="text-right py-3 px-2 text-xs font-semibold text-slate-500 uppercase">Avg Time</th>
              <th className="text-right py-3 px-2 text-xs font-semibold text-slate-500 uppercase">Last Run</th>
            </tr>
          </thead>
          <tbody>
            {tableData.map((row, idx) => (
              <tr key={idx} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                <td className="py-3 px-2 text-sm font-medium text-slate-900">{row.report}</td>
                <td className="py-3 px-2 text-sm text-slate-600 text-right">{row.runs}</td>
                <td className="py-3 px-2 text-sm text-slate-600 text-right">{row.avgTime}</td>
                <td className="py-3 px-2 text-sm text-slate-500 text-right">{row.lastRun}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// Widget Actions Component
const WidgetActions = ({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) => {
  const [showMenu, setShowMenu] = useState(false);
  
  return (
    <div className="relative">
      <button 
        onClick={() => setShowMenu(!showMenu)}
        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all opacity-0 group-hover:opacity-100"
      >
        <MoreVertical className="w-4 h-4" />
      </button>
      {showMenu && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)}></div>
          <div className="absolute right-0 top-8 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-20 min-w-[140px]">
            <button 
              onClick={() => { onEdit(); setShowMenu(false); }}
              className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
            >
              <Edit3 className="w-4 h-4" /> Edit
            </button>
            <button 
              onClick={() => { onDelete(); setShowMenu(false); }}
              className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" /> Remove
            </button>
          </div>
        </>
      )}
    </div>
  );
};

// Main Analytics Page Component
export default function AnalyticsPage() {
  const [widgets, setWidgets] = useState<WidgetConfig[]>([
    { id: '1', type: 'kpi', title: 'Total Reports', size: 'small', color: 'from-blue-500 to-blue-600' },
    { id: '2', type: 'kpi', title: 'Active Users', size: 'small', color: 'from-emerald-500 to-emerald-600' },
    { id: '3', type: 'kpi', title: 'Query Executions', size: 'small', color: 'from-violet-500 to-violet-600' },
    { id: '4', type: 'gauge', title: 'System Health', size: 'small' },
    { id: '5', type: 'line', title: 'Report Activity', size: 'medium' },
    { id: '6', type: 'bar', title: 'Monthly Comparison', size: 'medium' },
    { id: '7', type: 'pie', title: 'Data Source Usage', size: 'medium' },
    { id: '8', type: 'table', title: 'Top Reports', size: 'medium' },
  ]);
  
  const [showAddWidget, setShowAddWidget] = useState(false);
  const [editingWidget, setEditingWidget] = useState<WidgetConfig | null>(null);
  const [dashboardName, setDashboardName] = useState('My Analytics Dashboard');
  const [isEditing, setIsEditing] = useState(false);
  const [timeRange, setTimeRange] = useState('7d');
  const [isSaving, setIsSaving] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  // Save dashboard configuration
  const saveDashboard = async () => {
    setIsSaving(true);
    try {
      // In production, this would save to the database
      localStorage.setItem('analytics_dashboard', JSON.stringify({
        name: dashboardName,
        widgets,
        updatedAt: new Date().toISOString()
      }));
      setTimeout(() => setIsSaving(false), 500);
    } catch (error) {
      console.error('Failed to save dashboard', error);
      setIsSaving(false);
    }
  };

  // Load dashboard on mount
  useEffect(() => {
    const saved = localStorage.getItem('analytics_dashboard');
    if (saved) {
      const config = JSON.parse(saved);
      setDashboardName(config.name || 'My Analytics Dashboard');
      if (config.widgets?.length > 0) {
        setWidgets(config.widgets);
      }
    }
  }, []);

  // Add new widget
  const addWidget = (type: string) => {
    const newWidget: WidgetConfig = {
      id: Date.now().toString(),
      type: type as WidgetConfig['type'],
      title: `New ${type.charAt(0).toUpperCase() + type.slice(1)} Widget`,
      size: type === 'kpi' || type === 'trend' || type === 'gauge' ? 'small' : 'medium',
      color: 'from-blue-500 to-blue-600',
    };
    setWidgets([...widgets, newWidget]);
    setShowAddWidget(false);
  };

  // Delete widget
  const deleteWidget = (id: string) => {
    setWidgets(widgets.filter(w => w.id !== id));
  };

  // Update widget
  const updateWidget = (updatedWidget: WidgetConfig) => {
    setWidgets(widgets.map(w => w.id === updatedWidget.id ? updatedWidget : w));
    setEditingWidget(null);
  };

  // Apply template
  const applyTemplate = (template: string) => {
    const templates: Record<string, WidgetConfig[]> = {
      sales: [
        { id: '1', type: 'kpi', title: 'Total Revenue', size: 'small', color: 'from-emerald-500 to-emerald-600' },
        { id: '2', type: 'kpi', title: 'Deals Closed', size: 'small', color: 'from-blue-500 to-blue-600' },
        { id: '3', type: 'kpi', title: 'Pipeline Value', size: 'small', color: 'from-violet-500 to-violet-600' },
        { id: '4', type: 'gauge', title: 'Target Achievement', size: 'small' },
        { id: '5', type: 'line', title: 'Revenue Trend', size: 'large' },
        { id: '6', type: 'bar', title: 'Sales by Region', size: 'medium' },
        { id: '7', type: 'pie', title: 'Deal Sources', size: 'medium' },
      ],
      operations: [
        { id: '1', type: 'gauge', title: 'System Uptime', size: 'small' },
        { id: '2', type: 'kpi', title: 'Active Queries', size: 'small', color: 'from-cyan-500 to-cyan-600' },
        { id: '3', type: 'kpi', title: 'Avg Response Time', size: 'small', color: 'from-amber-500 to-amber-600' },
        { id: '4', type: 'kpi', title: 'Error Rate', size: 'small', color: 'from-red-500 to-red-600' },
        { id: '5', type: 'area', title: 'Query Volume', size: 'large' },
        { id: '6', type: 'table', title: 'Recent Errors', size: 'medium' },
        { id: '7', type: 'line', title: 'Performance Metrics', size: 'medium' },
      ],
      executive: [
        { id: '1', type: 'kpi', title: 'Total Reports', size: 'small', color: 'from-blue-500 to-blue-600' },
        { id: '2', type: 'kpi', title: 'Data Sources', size: 'small', color: 'from-emerald-500 to-emerald-600' },
        { id: '3', type: 'kpi', title: 'Active Users', size: 'small', color: 'from-violet-500 to-violet-600' },
        { id: '4', type: 'kpi', title: 'Queries Today', size: 'small', color: 'from-amber-500 to-amber-600' },
        { id: '5', type: 'line', title: 'Platform Usage', size: 'medium' },
        { id: '6', type: 'pie', title: 'Source Distribution', size: 'medium' },
        { id: '7', type: 'bar', title: 'Weekly Comparison', size: 'medium' },
        { id: '8', type: 'table', title: 'Top Reports', size: 'medium' },
      ],
    };
    
    setWidgets(templates[template] || []);
    setShowTemplates(false);
  };

  // Render widget based on type
  const renderWidget = (config: WidgetConfig) => {
    const props = {
      config,
      onEdit: () => setEditingWidget(config),
      onDelete: () => deleteWidget(config.id),
    };

    switch (config.type) {
      case 'kpi': return <KPIWidget {...props} />;
      case 'line': return <LineChartWidget {...props} />;
      case 'bar': return <BarChartWidget {...props} />;
      case 'pie': return <PieChartWidget {...props} />;
      case 'area': return <AreaChartWidget {...props} />;
      case 'gauge': return <GaugeWidget {...props} />;
      case 'trend': return <TrendWidget {...props} />;
      case 'table': return <TableWidget {...props} />;
      default: return null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1800px] mx-auto px-8 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-xl text-white shadow-lg shadow-indigo-200">
                <BarChart3 className="w-6 h-6" />
              </div>
              <div>
                {isEditing ? (
                  <input
                    type="text"
                    value={dashboardName}
                    onChange={(e) => setDashboardName(e.target.value)}
                    onBlur={() => setIsEditing(false)}
                    onKeyDown={(e) => e.key === 'Enter' && setIsEditing(false)}
                    className="text-2xl font-bold text-slate-900 border-b-2 border-indigo-500 focus:outline-none bg-transparent"
                    autoFocus
                  />
                ) : (
                  <h1 
                    className="text-2xl font-bold text-slate-900 cursor-pointer hover:text-indigo-600 transition-colors"
                    onClick={() => setIsEditing(true)}
                  >
                    {dashboardName}
                    <Edit3 className="inline-block w-4 h-4 ml-2 opacity-50" />
                  </h1>
                )}
                <p className="text-sm text-slate-500">Customize your analytics view</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 flex-wrap">
              {/* Time Range */}
              <div className="flex items-center bg-slate-100 rounded-lg p-1">
                {['24h', '7d', '30d', '90d'].map((range) => (
                  <button
                    key={range}
                    onClick={() => setTimeRange(range)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                      timeRange === range 
                        ? 'bg-white text-slate-900 shadow-sm' 
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {range}
                  </button>
                ))}
              </div>

              <div className="h-6 w-px bg-slate-200"></div>

              {/* Templates */}
              <div className="relative">
                <button 
                  onClick={() => setShowTemplates(!showTemplates)}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  Templates
                  <ChevronDown className="w-4 h-4" />
                </button>
                {showTemplates && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowTemplates(false)}></div>
                    <div className="absolute right-0 top-12 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 z-20 min-w-[200px]">
                      <button onClick={() => applyTemplate('sales')} className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-3">
                        <div className="p-1.5 bg-emerald-100 rounded-lg"><TrendingUp className="w-4 h-4 text-emerald-600" /></div>
                        Sales Dashboard
                      </button>
                      <button onClick={() => applyTemplate('operations')} className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-3">
                        <div className="p-1.5 bg-amber-100 rounded-lg"><Activity className="w-4 h-4 text-amber-600" /></div>
                        Operations
                      </button>
                      <button onClick={() => applyTemplate('executive')} className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-3">
                        <div className="p-1.5 bg-violet-100 rounded-lg"><Target className="w-4 h-4 text-violet-600" /></div>
                        Overview
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Add Widget */}
              <button 
                onClick={() => setShowAddWidget(true)}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-all shadow-lg shadow-indigo-200"
              >
                <Plus className="w-4 h-4" />
                Add Widget
              </button>

              {/* Save */}
              <button 
                onClick={saveDashboard}
                disabled={isSaving}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
              >
                {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {isSaving ? 'Saving...' : 'Save'}
              </button>

              {/* Export */}
              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all">
                <Download className="w-4 h-4" />
                Export
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Widget Grid */}
      <div className="max-w-[1800px] mx-auto px-8 py-8">
        {widgets.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-20 h-20 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <LayoutGrid className="w-10 h-10 text-slate-400" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">No widgets yet</h2>
            <p className="text-slate-500 mb-6">Start building your custom analytics dashboard</p>
            <button 
              onClick={() => setShowAddWidget(true)}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-all shadow-lg shadow-indigo-200"
            >
              <Plus className="w-5 h-5" />
              Add Your First Widget
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {widgets.map((widget) => (
              <div key={widget.id} className={`${SIZE_CLASSES[widget.size]} group`}>
                {renderWidget(widget)}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Widget Modal */}
      {showAddWidget && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Add Widget</h2>
                <p className="text-sm text-slate-500">Choose a widget type to add to your dashboard</p>
              </div>
              <button onClick={() => setShowAddWidget(false)} className="p-2 hover:bg-slate-100 rounded-lg transition-all">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[60vh]">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {WIDGET_TYPES.map((wt) => (
                  <button
                    key={wt.type}
                    onClick={() => addWidget(wt.type)}
                    className="p-4 border border-slate-200 rounded-xl hover:border-indigo-300 hover:bg-indigo-50 transition-all text-center group"
                  >
                    <div className="w-12 h-12 bg-slate-100 group-hover:bg-indigo-100 rounded-xl flex items-center justify-center mx-auto mb-3 transition-colors">
                      <wt.icon className="w-6 h-6 text-slate-600 group-hover:text-indigo-600 transition-colors" />
                    </div>
                    <p className="font-semibold text-slate-900 text-sm mb-1">{wt.label}</p>
                    <p className="text-xs text-slate-500">{wt.description}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Widget Modal */}
      {editingWidget && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="p-6 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-900">Edit Widget</h2>
              <button onClick={() => setEditingWidget(null)} className="p-2 hover:bg-slate-100 rounded-lg transition-all">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Widget Title</label>
                <input
                  type="text"
                  value={editingWidget.title}
                  onChange={(e) => setEditingWidget({ ...editingWidget, title: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Size</label>
                <select
                  value={editingWidget.size}
                  onChange={(e) => setEditingWidget({ ...editingWidget, size: e.target.value as WidgetConfig['size'] })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="small">Small (1 column)</option>
                  <option value="medium">Medium (2 columns)</option>
                  <option value="large">Large (3 columns)</option>
                  <option value="full">Full Width</option>
                </select>
              </div>
              {editingWidget.type === 'kpi' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Color Theme</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      'from-blue-500 to-blue-600',
                      'from-emerald-500 to-emerald-600',
                      'from-violet-500 to-violet-600',
                      'from-amber-500 to-amber-600',
                      'from-red-500 to-red-600',
                      'from-pink-500 to-pink-600',
                      'from-cyan-500 to-cyan-600',
                      'from-indigo-500 to-indigo-600',
                    ].map((color) => (
                      <button
                        key={color}
                        onClick={() => setEditingWidget({ ...editingWidget, color })}
                        className={`h-10 rounded-lg bg-gradient-to-br ${color} ${editingWidget.color === color ? 'ring-2 ring-offset-2 ring-slate-900' : ''}`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="p-6 border-t border-slate-200 flex justify-end gap-3">
              <button 
                onClick={() => setEditingWidget(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={() => updateWidget(editingWidget)}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-all"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
