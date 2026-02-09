'use client';

import React, { useState, useEffect } from 'react';
import { 
  Shield, Eye, History, Key, Users, FileText,
  AlertTriangle, CheckCircle2, XCircle, Clock, Search,
  Download, RefreshCw, ChevronDown, ChevronRight, Settings,
  Database, Activity, UserCheck, AlertCircle, Info,
  MapPin, ShieldCheck, LockKeyhole,
  ClipboardCheck, Bell, Trash2, Edit3, Plus, Lock,
  BarChart3, Table, Filter, Share2, EyeOff, Layers,
  GitBranch, FileSearch, UserX, UserPlus, Unlock
} from 'lucide-react';

// Types
interface DataAccessLog {
  id: string;
  action: 'report_run' | 'report_export' | 'report_create' | 'report_edit' | 'report_share' | 'data_source_query' | 'field_access';
  user: string;
  userRole: string;
  resource: string;
  resourceType: 'report' | 'report_type' | 'data_source' | 'field';
  dataSource?: string;
  recordCount?: number;
  timestamp: string;
  status: 'success' | 'denied' | 'warning';
  details: string;
  sensitiveFields?: string[];
}

interface ReportPermission {
  id: string;
  reportName: string;
  reportType: string;
  owner: string;
  visibility: 'private' | 'team' | 'organization' | 'public';
  sharedWith: string[];
  canExport: boolean;
  rowLimit?: number;
  lastAccessed: string;
}

interface DataSourcePermission {
  id: string;
  sourceName: string;
  sourceType: string;
  accessLevel: 'full' | 'read_only' | 'restricted' | 'none';
  allowedRoles: string[];
  maskedFields: string[];
  rowLevelSecurity: boolean;
  lastQuery: string;
}

// Sample Data
const generateAccessLogs = (): DataAccessLog[] => [
  {
    id: '1',
    action: 'report_run',
    user: 'zain.ameerullah@company.com',
    userRole: 'Admin',
    resource: 'Q1 Sales Performance',
    resourceType: 'report',
    dataSource: 'Salesforce',
    recordCount: 1250,
    timestamp: new Date(Date.now() - 5 * 60000).toISOString(),
    status: 'success',
    details: 'Executed report with 3 filters applied',
  },
  {
    id: '2',
    action: 'report_export',
    user: 'sarah.chen@company.com',
    userRole: 'Analyst',
    resource: 'Customer Contact List',
    resourceType: 'report',
    dataSource: 'Salesforce',
    recordCount: 2450,
    timestamp: new Date(Date.now() - 15 * 60000).toISOString(),
    status: 'success',
    details: 'Exported to CSV (PII fields masked)',
    sensitiveFields: ['Email', 'Phone', 'Address'],
  },
  {
    id: '3',
    action: 'field_access',
    user: 'contractor@external.com',
    userRole: 'Viewer',
    resource: 'Annual Revenue Field',
    resourceType: 'field',
    dataSource: 'Salesforce',
    timestamp: new Date(Date.now() - 30 * 60000).toISOString(),
    status: 'denied',
    details: 'Access denied: Restricted field for Viewer role',
    sensitiveFields: ['Annual_Revenue__c'],
  },
  {
    id: '4',
    action: 'report_share',
    user: 'admin@company.com',
    userRole: 'Admin',
    resource: 'Pipeline Forecast',
    resourceType: 'report',
    timestamp: new Date(Date.now() - 60 * 60000).toISOString(),
    status: 'success',
    details: 'Shared with Sales Team (View Only)',
  },
  {
    id: '5',
    action: 'data_source_query',
    user: 'analyst@company.com',
    userRole: 'Analyst',
    resource: 'Opportunity Object',
    resourceType: 'data_source',
    dataSource: 'Salesforce',
    recordCount: 5000,
    timestamp: new Date(Date.now() - 2 * 60 * 60000).toISOString(),
    status: 'warning',
    details: 'Large query executed (>5000 records)',
  },
  {
    id: '6',
    action: 'report_create',
    user: 'dev@company.com',
    userRole: 'Analyst',
    resource: 'New Lead Analysis',
    resourceType: 'report',
    dataSource: 'Salesforce',
    timestamp: new Date(Date.now() - 3 * 60 * 60000).toISOString(),
    status: 'success',
    details: 'Created new report using Lead Report Type',
  },
  {
    id: '7',
    action: 'report_export',
    user: 'contractor@external.com',
    userRole: 'Viewer',
    resource: 'Full Customer Database',
    resourceType: 'report',
    recordCount: 15000,
    timestamp: new Date(Date.now() - 4 * 60 * 60000).toISOString(),
    status: 'denied',
    details: 'Export denied: Exceeds role export limit (1000 records)',
  },
];

const reportPermissions: ReportPermission[] = [
  { id: '1', reportName: 'Q1 Sales Performance', reportType: 'Account Report', owner: 'zain@company.com', visibility: 'organization', sharedWith: [], canExport: true, lastAccessed: '2h ago' },
  { id: '2', reportName: 'Customer Contact List', reportType: 'Contact Report', owner: 'sarah@company.com', visibility: 'team', sharedWith: ['Sales Team'], canExport: true, rowLimit: 5000, lastAccessed: '30m ago' },
  { id: '3', reportName: 'Pipeline Forecast', reportType: 'Opportunity Report', owner: 'admin@company.com', visibility: 'private', sharedWith: ['Executive Team'], canExport: false, lastAccessed: '1d ago' },
  { id: '4', reportName: 'Lead Analysis', reportType: 'Lead Report', owner: 'analyst@company.com', visibility: 'team', sharedWith: ['Marketing Team'], canExport: true, rowLimit: 10000, lastAccessed: '5h ago' },
];

const dataSourcePermissions: DataSourcePermission[] = [
  { id: '1', sourceName: 'Salesforce Production', sourceType: 'salesforce', accessLevel: 'full', allowedRoles: ['Admin', 'Analyst'], maskedFields: ['SSN__c', 'Credit_Card__c'], rowLevelSecurity: true, lastQuery: '5m ago' },
  { id: '2', sourceName: 'Snowflake Analytics', sourceType: 'snowflake', accessLevel: 'read_only', allowedRoles: ['Admin', 'Analyst', 'Viewer'], maskedFields: [], rowLevelSecurity: false, lastQuery: '2h ago' },
];

// Helper Components
const ActionIcon = ({ action }: { action: string }) => {
  const icons: Record<string, { icon: React.ReactNode; color: string }> = {
    report_run: { icon: <BarChart3 className="w-4 h-4" />, color: 'bg-blue-100 text-blue-600' },
    report_export: { icon: <Download className="w-4 h-4" />, color: 'bg-emerald-100 text-emerald-600' },
    report_create: { icon: <Plus className="w-4 h-4" />, color: 'bg-violet-100 text-violet-600' },
    report_edit: { icon: <Edit3 className="w-4 h-4" />, color: 'bg-amber-100 text-amber-600' },
    report_share: { icon: <Share2 className="w-4 h-4" />, color: 'bg-pink-100 text-pink-600' },
    data_source_query: { icon: <Database className="w-4 h-4" />, color: 'bg-cyan-100 text-cyan-600' },
    field_access: { icon: <Key className="w-4 h-4" />, color: 'bg-slate-100 text-slate-600' },
  };
  
  const { icon, color } = icons[action] || icons.report_run;
  return <div className={`p-2 rounded-lg ${color}`}>{icon}</div>;
};

const StatusBadge = ({ status }: { status: string }) => {
  const styles: Record<string, string> = {
    success: 'bg-emerald-100 text-emerald-700',
    denied: 'bg-red-100 text-red-700',
    warning: 'bg-amber-100 text-amber-700',
    private: 'bg-slate-100 text-slate-600',
    team: 'bg-blue-100 text-blue-700',
    organization: 'bg-violet-100 text-violet-700',
    public: 'bg-emerald-100 text-emerald-700',
    full: 'bg-emerald-100 text-emerald-700',
    read_only: 'bg-blue-100 text-blue-700',
    restricted: 'bg-amber-100 text-amber-700',
    none: 'bg-red-100 text-red-700',
  };
  
  return (
    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${styles[status] || 'bg-slate-100 text-slate-600'}`}>
      {status.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
    </span>
  );
};

export default function SecurityPage() {
  const [logs, setLogs] = useState<DataAccessLog[]>([]);
  const [activeTab, setActiveTab] = useState<'audit' | 'reports' | 'sources' | 'fields' | 'roles'>('audit');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [expandedLog, setExpandedLog] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    setLogs(generateAccessLogs());
  }, []);

  const refreshData = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setLogs(generateAccessLogs());
      setIsRefreshing(false);
    }, 1000);
  };

  const filteredLogs = logs.filter(log => {
    const matchesSearch = log.resource.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         log.user.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         log.details.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesAction = actionFilter === 'all' || log.action === actionFilter;
    const matchesStatus = statusFilter === 'all' || log.status === statusFilter;
    return matchesSearch && matchesAction && matchesStatus;
  });

  const formatTimestamp = (iso: string) => {
    const date = new Date(iso);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    
    if (mins < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return date.toLocaleDateString();
  };

  // Stats
  const stats = {
    totalQueries: logs.length,
    reportsRun: logs.filter(l => l.action === 'report_run').length,
    exportsBlocked: logs.filter(l => l.action === 'report_export' && l.status === 'denied').length,
    accessDenied: logs.filter(l => l.status === 'denied').length,
    sensitiveAccess: logs.filter(l => l.sensitiveFields && l.sensitiveFields.length > 0).length,
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1800px] mx-auto px-8 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-xl text-white shadow-lg shadow-indigo-200">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Data Governance & Access Control</h1>
                <p className="text-sm text-slate-500">Monitor report access, data exports, and field-level security</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <button 
                onClick={refreshData}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all">
                <Download className="w-4 h-4" />
                Export Audit
              </button>
              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-all shadow-lg shadow-indigo-200">
                <Bell className="w-4 h-4" />
                Configure Alerts
              </button>
            </div>
          </div>

          {/* Tabs - BI Specific */}
          <div className="flex gap-1 mt-4 -mb-px">
            {[
              { id: 'audit', label: 'Access Audit Log', icon: History },
              { id: 'reports', label: 'Report Permissions', icon: FileText },
              { id: 'sources', label: 'Data Source Access', icon: Database },
              { id: 'fields', label: 'Field-Level Security', icon: LockKeyhole },
              { id: 'roles', label: 'BI Roles & Limits', icon: Users },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-all ${
                  activeTab === tab.id
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-[1800px] mx-auto px-8 py-8">
        {/* Stats Cards - BI Specific */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          {[
            { label: 'Report Runs (24h)', value: stats.reportsRun, icon: BarChart3, color: 'blue' },
            { label: 'Data Exports', value: logs.filter(l => l.action === 'report_export' && l.status === 'success').length, icon: Download, color: 'emerald' },
            { label: 'Exports Blocked', value: stats.exportsBlocked, icon: XCircle, color: 'red' },
            { label: 'Access Denied', value: stats.accessDenied, icon: Lock, color: 'amber' },
            { label: 'Sensitive Data Access', value: stats.sensitiveAccess, icon: EyeOff, color: 'violet' },
          ].map((stat, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-lg transition-all">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${
                stat.color === 'blue' ? 'bg-blue-100 text-blue-600' :
                stat.color === 'emerald' ? 'bg-emerald-100 text-emerald-600' :
                stat.color === 'red' ? 'bg-red-100 text-red-600' :
                stat.color === 'amber' ? 'bg-amber-100 text-amber-600' :
                'bg-violet-100 text-violet-600'
              }`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <p className="text-sm text-slate-500 mb-1">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Access Audit Log Tab */}
        {activeTab === 'audit' && (
          <div className="space-y-6">
            {/* Filters */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[250px] relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search reports, users, or actions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Actions</option>
                <option value="report_run">Report Run</option>
                <option value="report_export">Report Export</option>
                <option value="report_create">Report Create</option>
                <option value="report_share">Report Share</option>
                <option value="data_source_query">Data Source Query</option>
                <option value="field_access">Field Access</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Status</option>
                <option value="success">Success</option>
                <option value="denied">Denied</option>
                <option value="warning">Warning</option>
              </select>

              <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg">
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            </div>

            {/* Logs Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Action</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">User</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Resource</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Data Source</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Records</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Time</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Status</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLogs.map((log) => (
                      <React.Fragment key={log.id}>
                        <tr 
                          className="hover:bg-slate-50 transition-colors cursor-pointer"
                          onClick={() => setExpandedLog(expandedLog === log.id ? null : log.id)}
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <ActionIcon action={log.action} />
                              <span className="text-sm font-medium text-slate-900 capitalize">
                                {log.action.replace(/_/g, ' ')}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm text-slate-900">{log.user}</p>
                            <p className="text-xs text-slate-500">{log.userRole}</p>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm font-medium text-slate-900">{log.resource}</p>
                            <p className="text-xs text-slate-500 capitalize">{log.resourceType.replace(/_/g, ' ')}</p>
                          </td>
                          <td className="px-6 py-4">
                            {log.dataSource ? (
                              <span className="text-sm text-slate-600">{log.dataSource}</span>
                            ) : (
                              <span className="text-sm text-slate-400">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            {log.recordCount ? (
                              <span className="text-sm font-mono text-slate-600">{log.recordCount.toLocaleString()}</span>
                            ) : (
                              <span className="text-sm text-slate-400">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-sm text-slate-600">{formatTimestamp(log.timestamp)}</p>
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge status={log.status} />
                          </td>
                          <td className="px-6 py-4">
                            <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${expandedLog === log.id ? 'rotate-90' : ''}`} />
                          </td>
                        </tr>
                        {expandedLog === log.id && (
                          <tr className="bg-slate-50">
                            <td colSpan={8} className="px-6 py-4">
                              <div className="flex items-start gap-4">
                                <Info className="w-4 h-4 text-slate-400 mt-0.5" />
                                <div className="space-y-2">
                                  <p className="text-sm text-slate-600">{log.details}</p>
                                  {log.sensitiveFields && log.sensitiveFields.length > 0 && (
                                    <div className="flex items-center gap-2">
                                      <EyeOff className="w-3 h-3 text-amber-500" />
                                      <span className="text-xs text-amber-600">
                                        Sensitive fields accessed: {log.sensitiveFields.join(', ')}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Report Permissions Tab */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Report Access Permissions</h2>
                  <p className="text-sm text-slate-500">Control who can view, edit, and export each report</p>
                </div>
                <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-indigo-600 border border-indigo-200 hover:bg-indigo-50 rounded-lg">
                  <Settings className="w-4 h-4" />
                  Bulk Edit
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Report</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Owner</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Visibility</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Shared With</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Export</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Row Limit</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Last Access</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportPermissions.map((report) => (
                      <tr key={report.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center text-white">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{report.reportName}</p>
                              <p className="text-xs text-slate-500">{report.reportType}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600">{report.owner}</td>
                        <td className="px-6 py-4"><StatusBadge status={report.visibility} /></td>
                        <td className="px-6 py-4">
                          {report.sharedWith.length > 0 ? (
                            <span className="text-sm text-slate-600">{report.sharedWith.join(', ')}</span>
                          ) : (
                            <span className="text-sm text-slate-400">No shares</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {report.canExport ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          ) : (
                            <XCircle className="w-5 h-5 text-red-500" />
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {report.rowLimit ? (
                            <span className="text-sm font-mono text-slate-600">{report.rowLimit.toLocaleString()}</span>
                          ) : (
                            <span className="text-sm text-slate-400">Unlimited</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-500">{report.lastAccessed}</td>
                        <td className="px-6 py-4">
                          <button className="p-2 hover:bg-slate-100 rounded-lg">
                            <Edit3 className="w-4 h-4 text-slate-400" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Data Source Access Tab */}
        {activeTab === 'sources' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {dataSourcePermissions.map((source) => (
                <div key={source.id} className="bg-white rounded-2xl border border-slate-200 shadow-lg p-6">
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white ${
                        source.sourceType === 'salesforce' ? 'bg-blue-500' : 'bg-cyan-500'
                      }`}>
                        {source.sourceType === 'salesforce' ? '☁️' : '❄️'}
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-900">{source.sourceName}</h3>
                        <p className="text-sm text-slate-500 capitalize">{source.sourceType}</p>
                      </div>
                    </div>
                    <StatusBadge status={source.accessLevel} />
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">Allowed Roles</span>
                      <div className="flex gap-1">
                        {source.allowedRoles.map((role, idx) => (
                          <span key={idx} className="text-xs font-medium bg-slate-100 text-slate-700 px-2 py-1 rounded-full">
                            {role}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">Row-Level Security</span>
                      {source.rowLevelSecurity ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <XCircle className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-slate-100">
                      <span className="text-sm text-slate-600">Masked Fields</span>
                      {source.maskedFields.length > 0 ? (
                        <span className="text-sm text-amber-600">{source.maskedFields.length} fields</span>
                      ) : (
                        <span className="text-sm text-slate-400">None</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between py-2">
                      <span className="text-sm text-slate-600">Last Query</span>
                      <span className="text-sm text-slate-500">{source.lastQuery}</span>
                    </div>
                  </div>

                  <button className="mt-4 w-full py-2 text-sm font-medium text-indigo-600 border border-indigo-200 rounded-lg hover:bg-indigo-50 transition-all">
                    Manage Access
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Field-Level Security Tab */}
        {activeTab === 'fields' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Field-Level Security Configuration</h2>
                  <p className="text-sm text-slate-500">Control visibility and masking of sensitive fields in reports</p>
                </div>
                <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg">
                  <Plus className="w-4 h-4" />
                  Add Rule
                </button>
              </div>

              <div className="space-y-4">
                {[
                  { field: 'Email', object: 'Contact', rule: 'Mask for Viewer role', action: 'Masked (show ***@***.com)' },
                  { field: 'Phone', object: 'Contact', rule: 'Mask for External users', action: 'Masked (show ***-****-****)' },
                  { field: 'Annual_Revenue__c', object: 'Account', rule: 'Hide for Viewer role', action: 'Hidden completely' },
                  { field: 'Credit_Card__c', object: 'Payment__c', rule: 'Hide for all non-Admin', action: 'Hidden completely' },
                  { field: 'SSN__c', object: 'Employee__c', rule: 'Mask for all users', action: 'Masked (show ***-**-XXXX)' },
                  { field: 'Salary__c', object: 'Employee__c', rule: 'Hide for non-HR roles', action: 'Hidden completely' },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
                        <EyeOff className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.field}</p>
                        <p className="text-xs text-slate-500">{item.object} Object</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm text-slate-700">{item.rule}</p>
                        <p className="text-xs text-slate-500">{item.action}</p>
                      </div>
                      <button className="p-2 hover:bg-white rounded-lg">
                        <Edit3 className="w-4 h-4 text-slate-400" />
                      </button>
                      <button className="p-2 hover:bg-white rounded-lg">
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* BI Roles & Limits Tab */}
        {activeTab === 'roles' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">BI User Roles & Permissions</h2>
                  <p className="text-sm text-slate-500">Configure what each role can do with reports and data</p>
                </div>
                <button className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg">
                  <Plus className="w-4 h-4" />
                  Create Role
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Role</th>
                      <th className="text-center px-6 py-4 text-xs font-semibold text-slate-500 uppercase">View Reports</th>
                      <th className="text-center px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Create Reports</th>
                      <th className="text-center px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Edit Reports</th>
                      <th className="text-center px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Export Data</th>
                      <th className="text-center px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Export Limit</th>
                      <th className="text-center px-6 py-4 text-xs font-semibold text-slate-500 uppercase">Data Sources</th>
                      <th className="text-center px-6 py-4 text-xs font-semibold text-slate-500 uppercase">See PII</th>
                      <th className="text-left px-6 py-4 text-xs font-semibold text-slate-500 uppercase"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[
                      { role: 'Admin', view: true, create: true, edit: true, export: true, limit: 'Unlimited', sources: 'All', pii: true },
                      { role: 'Analyst', view: true, create: true, edit: true, export: true, limit: '10,000/day', sources: 'All', pii: false },
                      { role: 'Report Builder', view: true, create: true, edit: 'Own', export: true, limit: '5,000/day', sources: 'Assigned', pii: false },
                      { role: 'Viewer', view: true, create: false, edit: false, export: true, limit: '1,000/day', sources: 'Assigned', pii: false },
                      { role: 'External', view: 'Shared', create: false, edit: false, export: false, limit: 'None', sources: 'None', pii: false },
                    ].map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-white text-xs font-bold">
                              {row.role.charAt(0)}
                            </div>
                            <span className="font-semibold text-slate-900">{row.role}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-center">
                          {typeof row.view === 'boolean' ? (
                            row.view ? <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto" /> : <XCircle className="w-5 h-5 text-red-500 mx-auto" />
                          ) : (
                            <span className="text-xs font-medium bg-blue-100 text-blue-700 px-2 py-1 rounded-full">{row.view}</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-center">
                          {typeof row.create === 'boolean' ? (
                            row.create ? <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto" /> : <XCircle className="w-5 h-5 text-red-500 mx-auto" />
                          ) : (
                            <span className="text-xs font-medium bg-blue-100 text-blue-700 px-2 py-1 rounded-full">{row.create}</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-center">
                          {typeof row.edit === 'boolean' ? (
                            row.edit ? <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto" /> : <XCircle className="w-5 h-5 text-red-500 mx-auto" />
                          ) : (
                            <span className="text-xs font-medium bg-blue-100 text-blue-700 px-2 py-1 rounded-full">{row.edit}</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-center">
                          {row.export ? <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto" /> : <XCircle className="w-5 h-5 text-red-500 mx-auto" />}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="text-sm font-mono text-slate-600">{row.limit}</span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="text-xs font-medium bg-slate-100 text-slate-700 px-2 py-1 rounded-full">{row.sources}</span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          {row.pii ? <Eye className="w-5 h-5 text-amber-500 mx-auto" /> : <EyeOff className="w-5 h-5 text-slate-400 mx-auto" />}
                        </td>
                        <td className="px-6 py-4">
                          <button className="p-2 hover:bg-slate-100 rounded-lg">
                            <Edit3 className="w-4 h-4 text-slate-400" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Export Limits Info */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-semibold text-amber-800">Export Limits Protect Sensitive Data</p>
                  <p className="text-sm text-amber-700 mt-1">
                    Export limits prevent bulk extraction of data. Users exceeding their limit will be blocked and the attempt logged.
                    Admins can review blocked exports in the Audit Log.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
