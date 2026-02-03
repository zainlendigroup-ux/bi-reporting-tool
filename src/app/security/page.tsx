'use client';

import React, { useState, useEffect } from 'react';
import { Shield, Lock, Eye, History, ShieldAlert, Key } from 'lucide-react';

export default function SecurityPage() {
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    // Mock audit logs for Phase 1 UI
    setLogs([
      { id: 1, action: 'User Login', user: 'zain@example.com', ip: '192.168.1.1', time: '2 mins ago', status: 'Success' },
      { id: 2, action: 'Data Export', user: 'admin@example.com', ip: '192.168.1.5', time: '1 hour ago', status: 'Warning' },
      { id: 3, action: 'Role Changed', user: 'zain@example.com', ip: '192.168.1.1', time: '3 hours ago', status: 'Success' },
      { id: 4, action: 'Failed Login', user: 'unknown', ip: '45.12.33.1', time: '5 hours ago', status: 'Failed' },
    ]);
  }, []);

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Security & Compliance</h1>
        <p className="text-slate-500 mt-1">Manage enterprise security protocols and audit trails.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">SSO Status</p>
            <p className="text-lg font-bold text-slate-900">Active (OIDC)</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
            <Key className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Encryption</p>
            <p className="text-lg font-bold text-slate-900">AES-256 GCM</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-lg">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Security Alerts</p>
            <p className="text-lg font-bold text-slate-900">0 Active</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-slate-400" />
            System Audit Log
          </h2>
          <button className="text-sm text-blue-600 font-medium hover:underline">Download CSV</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Event</th>
                <th className="px-6 py-4 font-semibold">User</th>
                <th className="px-6 py-4 font-semibold">IP Address</th>
                <th className="px-6 py-4 font-semibold">Timestamp</th>
                <th className="px-6 py-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 text-sm font-medium text-slate-900">{log.action}</td>
                  <td className="px-6 py-4 text-sm text-slate-600">{log.user}</td>
                  <td className="px-6 py-4 text-sm text-slate-500 font-mono">{log.ip}</td>
                  <td className="px-6 py-4 text-sm text-slate-500">{log.time}</td>
                  <td className="px-6 py-4">
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${
                      log.status === 'Success' ? 'bg-emerald-50 text-emerald-700' :
                      log.status === 'Warning' ? 'bg-amber-50 text-amber-700' :
                      'bg-red-50 text-red-700'
                    }`}>
                      {log.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

