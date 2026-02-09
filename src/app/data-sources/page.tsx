'use client';

import React, { useState, useEffect } from 'react';
import { 
  Database, 
  Plus, 
  ShieldCheck, 
  CheckCircle2, 
  ExternalLink,
  MoreVertical,
  RefreshCw,
  Lock,
  Snowflake,
  Cloud,
  AlertCircle,
  X,
  Sparkles,
} from 'lucide-react';
import AdminCopilot from '@/components/AdminCopilot';
import { translateError } from '@/lib/connectors/contracts';

type DataSourceType = 'salesforce' | 'snowflake';

export default function DataSourcesPage() {
  
  const [sources, setSources] = useState<any[]>([]);
  const [connectionStatuses, setConnectionStatuses] = useState<Record<string, 'loading' | 'success' | 'failed'>>({});
  const [connectionErrors, setConnectionErrors] = useState<Record<string, string>>({});
  const [showForm, setShowForm] = useState(false);
  const [showCopilot, setShowCopilot] = useState(false);
  const [editingSource, setEditingSource] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  
  // Toast notification
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Data Source Type
  const [sourceType, setSourceType] = useState<DataSourceType>('salesforce');

  // Common Form State
  const [name, setName] = useState('');

  // Salesforce Form State
  const [accessToken, setAccessToken] = useState('');
  const [instanceUrl, setInstanceUrl] = useState('');
  const [refreshToken, setRefreshToken] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [showOAuthFields, setShowOAuthFields] = useState(false);

  // Snowflake Form State
  const [sfAccount, setSfAccount] = useState('');
  const [sfUsername, setSfUsername] = useState('');
  const [sfPassword, setSfPassword] = useState('');
  const [sfWarehouse, setSfWarehouse] = useState('');
  const [sfDatabase, setSfDatabase] = useState('');
  const [sfSchema, setSfSchema] = useState('');
  const [sfRole, setSfRole] = useState('');
  const [sfAuthType, setSfAuthType] = useState<'password' | 'keypair'>('password');
  const [sfPrivateKey, setSfPrivateKey] = useState('');
  const [sfPrivateKeyPass, setSfPrivateKeyPass] = useState('');

  // Auto-hide toast
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 8000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    fetchSources();
  }, []);

  const fetchSources = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/data-sources');
      const data = await res.json();
      if (Array.isArray(data)) {
        setSources(data);
        // Verify each connection
        data.forEach(source => verifyConnection(source));
      }
    } catch (err) {
      console.error('Failed to fetch sources', err);
    } finally {
      setLoading(false);
    }
  };

  const verifyConnection = async (source: any) => {
    setConnectionStatuses(prev => ({ ...prev, [source.id]: 'loading' }));
    setConnectionErrors(prev => ({ ...prev, [source.id]: '' }));
    try {
      const res = await fetch(`/api/metadata?sourceId=${source.id}`);
      const data = await res.json();
      if (data.error) {
        setConnectionStatuses(prev => ({ ...prev, [source.id]: 'failed' }));
        // Use contract-based error translation first
        const sourceType = source.type || 'salesforce';
        const translated = translateError(sourceType, data.error);
        let errorMsg = translated?.userMessage || data.error;
        
        // Fallback to legacy translations
        if (!translated) {
          if (errorMsg.includes('INVALID_SESSION_ID') || 
              errorMsg.includes('Session expired') ||
              errorMsg.includes('Unable to refresh session')) {
            errorMsg = 'Access token expired. Click Edit to update credentials.';
          } else if (errorMsg.includes('token refresh failed')) {
            errorMsg = 'Token refresh failed. Update access token or check OAuth settings.';
          } else if (errorMsg.includes('INVALID_LOGIN')) {
            errorMsg = 'Invalid credentials. Check instance URL and token.';
          } else if (errorMsg.includes('Refresh token not configured')) {
            errorMsg = 'Session expired. Add a refresh token to enable auto-refresh.';
          } else if (errorMsg.includes('OAuth credentials not configured')) {
            errorMsg = 'Missing OAuth credentials. Set SALESFORCE_CLIENT_ID in .env';
          }
        }
        setConnectionErrors(prev => ({ ...prev, [source.id]: errorMsg }));
      } else {
        setConnectionStatuses(prev => ({ ...prev, [source.id]: 'success' }));
      }
    } catch (err: any) {
      setConnectionStatuses(prev => ({ ...prev, [source.id]: 'failed' }));
      setConnectionErrors(prev => ({ ...prev, [source.id]: err.message || 'Connection failed' }));
    }
  };

  const handleEdit = (source: any) => {
    setEditingSource(source);
    setName(source.name);
    setSourceType(source.type || 'salesforce');
    
    if (source.type === 'snowflake') {
      // Snowflake fields
      setSfAccount(source.config.account || '');
      setSfUsername(source.config.username || '');
      setSfPassword(source.config.password || '');
      setSfWarehouse(source.config.warehouse || '');
      setSfDatabase(source.config.database || '');
      setSfSchema(source.config.schema || '');
      setSfRole(source.config.role || '');
      setSfAuthType(source.config.privateKey ? 'keypair' : 'password');
      setSfPrivateKey(source.config.privateKey || '');
      setSfPrivateKeyPass(source.config.privateKeyPass || '');
    } else {
      // Salesforce fields
      setAccessToken(source.config.accessToken || '');
      setInstanceUrl(source.config.instanceUrl || '');
      setRefreshToken(source.config.refreshToken || '');
      setClientId(source.config.clientId || '');
      setClientSecret(source.config.clientSecret || '');
      setShowOAuthFields(!!(source.config.refreshToken || source.config.clientId));
    }
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingSource(null);
    setSourceType('salesforce');
    setName('');
    // Reset Salesforce fields
    setAccessToken('');
    setInstanceUrl('');
    setRefreshToken('');
    setClientId('');
    setClientSecret('');
    setShowOAuthFields(false);
    // Reset Snowflake fields
    setSfAccount('');
    setSfUsername('');
    setSfPassword('');
    setSfWarehouse('');
    setSfDatabase('');
    setSfSchema('');
    setSfRole('');
    setSfAuthType('password');
    setSfPrivateKey('');
    setSfPrivateKeyPass('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const url = '/api/data-sources';
      const method = editingSource ? 'PATCH' : 'POST';
      
      // Build config based on source type
      let config: any;
      
      if (sourceType === 'snowflake') {
        config = {
          account: sfAccount,
          username: sfUsername,
          warehouse: sfWarehouse,
          database: sfDatabase,
          schema: sfSchema || 'PUBLIC',
          role: sfRole || undefined,
        };
        if (sfAuthType === 'password') {
          config.password = sfPassword;
        } else {
          config.privateKey = sfPrivateKey;
          if (sfPrivateKeyPass) config.privateKeyPass = sfPrivateKeyPass;
        }
      } else {
        // Salesforce config
        config = { accessToken, instanceUrl };
        if (refreshToken) config.refreshToken = refreshToken;
        if (clientId) config.clientId = clientId;
        if (clientSecret) config.clientSecret = clientSecret;
      }
      
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingSource?.id,
          name,
          type: sourceType,
          config,
          tenantId: '00000000-0000-0000-0000-000000000000'
        }),
      });

      if (res.ok) {
        handleCloseForm();
        fetchSources();
        setToast({ type: 'success', message: '✅ Data source saved successfully!' });
      } else {
        const errorData = await res.json();
        setToast({ type: 'error', message: `Error: ${errorData.error || 'Failed to save data source'}` });
      }
    } catch (err: any) {
      setToast({ type: 'error', message: `Connection Error: ${err.message}` });
    } finally {
      setIsSaving(false);
    }
  };

  // ── Admin Copilot completion handler ─────────────────
  const handleCopilotComplete = async (result: { type: string; name: string; config: Record<string, any> }) => {
    setShowCopilot(false);
    setIsSaving(true);
    try {
      const res = await fetch('/api/data-sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: result.name,
          type: result.type,
          config: result.config,
          tenantId: '00000000-0000-0000-0000-000000000000',
        }),
      });
      if (res.ok) {
        fetchSources();
        setToast({ type: 'success', message: `✅ ${result.name} connected successfully!` });
      } else {
        const errorData = await res.json();
        setToast({ type: 'error', message: `Error: ${errorData.error || 'Failed to save data source'}` });
      }
    } catch (err: any) {
      setToast({ type: 'error', message: `Connection Error: ${err.message}` });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      {/* Admin Copilot Modal */}
      {showCopilot && (
        <AdminCopilot
          onComplete={handleCopilotComplete}
          onClose={() => setShowCopilot(false)}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 right-4 z-[100] flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg animate-in slide-in-from-top ${
          toast.type === 'success' ? 'bg-emerald-50 border border-emerald-200 text-emerald-800' : 'bg-red-50 border border-red-200 text-red-800'
        }`}>
          {toast.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          <span className="text-sm font-medium">{toast.message}</span>
          <button onClick={() => setToast(null)} className="p-1 hover:bg-black/5 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Data Sources</h1>
          <p className="text-slate-500 mt-1">Manage enterprise connections and data lake integrations.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={fetchSources}
            className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-all"
            title="Refresh list"
          >
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button 
            onClick={() => setShowCopilot(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all shadow-md shadow-blue-200"
          >
            <Sparkles className="w-4 h-4" />
            Add Data Source
          </button>
        </div>
      </div>

      {/* Security Banner */}
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-start gap-4">
        <div className="p-2 bg-blue-100 rounded-lg text-blue-600">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-blue-900">Enterprise Security Enforced</h4>
          <p className="text-sm text-blue-700 mt-0.5">
            All connections are strictly <span className="font-bold underline text-blue-800">Read-Only</span>. 
            Nexus BI uses AES-256 encryption for stored credentials and never modifies your source data.
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading && sources.length === 0 ? (
          <div className="p-20 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-50 text-slate-300 animate-pulse">
              <Database className="w-8 h-8" />
            </div>
            <p className="text-slate-400 font-medium italic">Discovering connected sources...</p>
          </div>
        ) : sources.length === 0 ? (
          <div className="p-20 text-center max-w-md mx-auto space-y-6">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-slate-50 text-slate-400">
              <Database className="w-10 h-10" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">No Sources Connected</h3>
              <p className="text-slate-500 mt-2 text-sm leading-relaxed">
                Connect your first Salesforce instance or Data Cloud lake to start building multi-level relationship reports.
              </p>
            </div>
            <button 
              onClick={() => setShowCopilot(true)}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all shadow-md shadow-blue-200 mx-auto"
            >
              <Sparkles className="w-4 h-4" />
              Get Started with AI Setup
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-100">
                  <th className="px-6 py-4 font-semibold">Source Name</th>
                  <th className="px-6 py-4 font-semibold">Type</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 font-semibold">Last Sync</th>
                  <th className="px-6 py-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sources.map((source) => (
                  <tr key={source.id} className="hover:bg-slate-50/50 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          source.type === 'snowflake' 
                            ? 'bg-cyan-50 text-cyan-600' 
                            : 'bg-blue-50 text-blue-600'
                        }`}>
                          {source.type === 'snowflake' 
                            ? <Snowflake className="w-5 h-5" />
                            : <Cloud className="w-5 h-5" />
                          }
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900">{source.name}</p>
                          <p className="text-xs text-slate-500 font-mono truncate max-w-[200px]">
                            {source.type === 'snowflake' 
                              ? `${source.config.account} / ${source.config.database}`
                              : source.config.instanceUrl
                            }
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-tight ${
                        source.type === 'snowflake' 
                          ? 'bg-cyan-100 text-cyan-700' 
                          : 'bg-blue-100 text-blue-700'
                      }`}>
                        {source.type === 'snowflake' ? '❄️' : '☁️'} {source.type}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {connectionStatuses[source.id] === 'loading' ? (
                          <>
                            <RefreshCw className="w-3 h-3 animate-spin text-slate-400" />
                            <span className="text-sm font-medium text-slate-500">Verifying...</span>
                          </>
                        ) : connectionStatuses[source.id] === 'success' ? (
                          <>
                            <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                            <span className="text-sm font-medium text-slate-700">Connected</span>
                          </>
                        ) : (
                          <div>
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
                              <span className="text-sm font-medium text-red-600">Connection Failed</span>
                            </div>
                            {connectionErrors[source.id] && (
                              <p className="text-[10px] text-red-500 mt-1 max-w-[200px]">{connectionErrors[source.id]}</p>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500">
                      {new Date(source.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={() => handleEdit(source)}
                          className="p-2 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 transition-all border border-transparent hover:border-blue-100"
                          title="Edit Source"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleEdit(source)}
                          className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-white transition-all border border-transparent hover:border-slate-200"
                          title="View Details"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Form */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg text-white ${sourceType === 'snowflake' ? 'bg-cyan-500' : 'bg-blue-600'}`}>
                  {sourceType === 'snowflake' ? <Snowflake className="w-5 h-5" /> : <Cloud className="w-5 h-5" />}
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  {editingSource ? 'Edit Connection' : `Connect ${sourceType === 'snowflake' ? 'Snowflake' : 'Salesforce'}`}
                </h2>
              </div>
              <button 
                onClick={handleCloseForm}
                className="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 rounded-md transition-all"
              >
                <Plus className="w-6 h-6 rotate-45" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              {/* Data Source Type Selector */}
              {!editingSource && (
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-700 ml-1">Data Source Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setSourceType('salesforce')}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        sourceType === 'salesforce' 
                          ? 'border-blue-500 bg-blue-50' 
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Cloud className={`w-6 h-6 ${sourceType === 'salesforce' ? 'text-blue-600' : 'text-slate-400'}`} />
                        <div>
                          <div className="font-bold text-slate-800">Salesforce</div>
                          <div className="text-[10px] text-slate-500">CRM & Data Cloud</div>
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceType('snowflake')}
                      className={`p-4 rounded-xl border-2 text-left transition-all ${
                        sourceType === 'snowflake' 
                          ? 'border-cyan-500 bg-cyan-50' 
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Snowflake className={`w-6 h-6 ${sourceType === 'snowflake' ? 'text-cyan-600' : 'text-slate-400'}`} />
                        <div>
                          <div className="font-bold text-slate-800">Snowflake</div>
                          <div className="text-[10px] text-slate-500">Data Warehouse</div>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 flex gap-3">
                <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800 leading-relaxed font-medium">
                  Nexus BI will only have <span className="font-bold uppercase">Read-Only</span> access. 
                  {sourceType === 'snowflake' 
                    ? ' Ensure the user has SELECT permissions on the required tables/views.'
                    : ' Ensure your Integration User profile has "API Enabled" and "Data Cloud Read" permissions.'}
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-slate-700 ml-1">Connection Label</label>
                  <input 
                    type="text" required value={name} onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400" 
                    placeholder={sourceType === 'snowflake' ? 'e.g. Analytics Warehouse' : 'e.g. Production CRM'}
                  />
                </div>

                {/* Salesforce Fields */}
                {sourceType === 'salesforce' && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-slate-700 ml-1 flex justify-between">
                        Access Token
                        <span className="text-[10px] font-medium text-slate-400 uppercase tracking-widest">Encrypted</span>
                      </label>
                      <input 
                        type="text" required value={accessToken} onChange={(e) => setAccessToken(e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all text-slate-900"
                        placeholder="OAuth 2.0 Access Token"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-slate-700 ml-1">Instance URL</label>
                      <input 
                        type="url" required value={instanceUrl} onChange={(e) => setInstanceUrl(e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400" 
                        placeholder="https://your-domain.my.salesforce.com"
                      />
                    </div>

                    {/* OAuth Auto-Refresh Section */}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => setShowOAuthFields(!showOAuthFields)}
                        className="text-sm font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
                      >
                        <Plus className={`w-4 h-4 transition-transform ${showOAuthFields ? 'rotate-45' : ''}`} />
                        {showOAuthFields ? 'Hide Auto-Refresh Settings' : 'Enable Auto Token Refresh (OAuth)'}
                      </button>
                      <p className="text-[10px] text-slate-500 mt-1">
                        Configure OAuth to automatically refresh expired tokens
                      </p>
                    </div>

                    {showOAuthFields && (
                      <div className="space-y-4 p-4 bg-blue-50/50 rounded-xl border border-blue-100">
                        <div className="flex items-start gap-2 pb-2 border-b border-blue-100">
                          <RefreshCw className="w-4 h-4 text-blue-600 mt-0.5" />
                          <div>
                            <p className="text-xs font-bold text-blue-800">OAuth Auto-Refresh</p>
                            <p className="text-[10px] text-blue-600">Tokens will automatically refresh when they expire</p>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-sm font-bold text-slate-700 ml-1">Refresh Token <span className="text-red-500">*</span></label>
                          <input 
                            type="text" 
                            value={refreshToken} 
                            onChange={(e) => setRefreshToken(e.target.value)}
                            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-900 placeholder:text-slate-400 text-sm" 
                            placeholder="Long-lived refresh token from OAuth flow"
                          />
                        </div>

                        <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                          <div className="flex items-center gap-2 text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            <p className="text-xs font-bold">Client ID & Secret from Environment</p>
                          </div>
                          <p className="text-[10px] text-emerald-600 mt-1">
                            Using <code className="bg-emerald-100 px-1 rounded">SALESFORCE_CLIENT_ID</code> and <code className="bg-emerald-100 px-1 rounded">SALESFORCE_CLIENT_SECRET</code> from your .env file.
                            Override below if needed.
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-sm font-bold text-slate-700 ml-1">Client ID <span className="text-slate-400 font-normal text-xs">(optional)</span></label>
                            <input 
                              type="text" 
                              value={clientId} 
                              onChange={(e) => setClientId(e.target.value)}
                              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-900 placeholder:text-slate-400 text-sm" 
                              placeholder="Override env var"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-sm font-bold text-slate-700 ml-1">Client Secret <span className="text-slate-400 font-normal text-xs">(optional)</span></label>
                            <input 
                              type="password" 
                              value={clientSecret} 
                              onChange={(e) => setClientSecret(e.target.value)}
                              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all text-slate-900 placeholder:text-slate-400 text-sm" 
                              placeholder="Override env var"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Snowflake Fields */}
                {sourceType === 'snowflake' && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-slate-700 ml-1">Account Identifier</label>
                      <input 
                        type="text" required value={sfAccount} onChange={(e) => setSfAccount(e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-cyan-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400" 
                        placeholder="e.g. xy12345.us-east-1"
                      />
                      <p className="text-[10px] text-slate-400 ml-1">From your Snowflake URL: https://[account].snowflakecomputing.com</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-sm font-bold text-slate-700 ml-1">Warehouse</label>
                        <input 
                          type="text" required value={sfWarehouse} onChange={(e) => setSfWarehouse(e.target.value)}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-cyan-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400" 
                          placeholder="e.g. COMPUTE_WH"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-bold text-slate-700 ml-1">Database</label>
                        <input 
                          type="text" required value={sfDatabase} onChange={(e) => setSfDatabase(e.target.value)}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-cyan-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400" 
                          placeholder="e.g. ANALYTICS_DB"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-sm font-bold text-slate-700 ml-1">Schema <span className="text-slate-400 font-normal text-xs">(optional)</span></label>
                        <input 
                          type="text" value={sfSchema} onChange={(e) => setSfSchema(e.target.value)}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-cyan-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400" 
                          placeholder="PUBLIC"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-sm font-bold text-slate-700 ml-1">Role <span className="text-slate-400 font-normal text-xs">(optional)</span></label>
                        <input 
                          type="text" value={sfRole} onChange={(e) => setSfRole(e.target.value)}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-cyan-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400" 
                          placeholder="e.g. ANALYST_ROLE"
                        />
                      </div>
                    </div>

                    {/* Authentication Type */}
                    <div className="space-y-2 pt-2">
                      <label className="text-sm font-bold text-slate-700 ml-1">Authentication Method</label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setSfAuthType('password')}
                          className={`p-3 rounded-lg border-2 text-left transition-all ${
                            sfAuthType === 'password' 
                              ? 'border-cyan-500 bg-cyan-50' 
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="text-sm font-bold text-slate-800">Username/Password</div>
                          <p className="text-[10px] text-slate-500">Simple authentication</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSfAuthType('keypair')}
                          className={`p-3 rounded-lg border-2 text-left transition-all ${
                            sfAuthType === 'keypair' 
                              ? 'border-cyan-500 bg-cyan-50' 
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="text-sm font-bold text-slate-800">Key-Pair (JWT)</div>
                          <p className="text-[10px] text-slate-500">More secure</p>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-bold text-slate-700 ml-1">Username</label>
                      <input 
                        type="text" required value={sfUsername} onChange={(e) => setSfUsername(e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-cyan-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400" 
                        placeholder="e.g. BI_REPORTING_USER"
                      />
                    </div>

                    {sfAuthType === 'password' ? (
                      <div className="space-y-1.5">
                        <label className="text-sm font-bold text-slate-700 ml-1">Password</label>
                        <input 
                          type="password" required value={sfPassword} onChange={(e) => setSfPassword(e.target.value)}
                          className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-cyan-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400" 
                          placeholder="••••••••"
                        />
                      </div>
                    ) : (
                      <>
                        <div className="space-y-1.5">
                          <label className="text-sm font-bold text-slate-700 ml-1">Private Key (PEM)</label>
                          <textarea 
                            required value={sfPrivateKey} onChange={(e) => setSfPrivateKey(e.target.value)}
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-cyan-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400 font-mono text-xs" 
                            placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                            rows={4}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-sm font-bold text-slate-700 ml-1">Passphrase <span className="text-slate-400 font-normal text-xs">(if encrypted)</span></label>
                          <input 
                            type="password" value={sfPrivateKeyPass} onChange={(e) => setSfPrivateKeyPass(e.target.value)}
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-cyan-500 focus:bg-white outline-none transition-all text-slate-900 placeholder:text-slate-400" 
                            placeholder="Private key passphrase"
                          />
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>

              <div className="pt-4 flex gap-3">
                <button 
                  type="button"
                  onClick={handleCloseForm}
                  className="flex-1 px-4 py-3 text-sm font-bold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" disabled={isSaving}
                  className="flex-[2] px-4 py-3 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      {editingSource ? 'Updating...' : 'Establishing Connection...'}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      {editingSource ? 'Update & Verify' : 'Authorize & Save'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
