'use client';

import React from 'react';
import { Settings, User, Bell, Globe, Database, CreditCard, Save } from 'lucide-react';

export default function SettingsPage() {
  return (
    <div className="p-8 max-w-5xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">System Settings</h1>
        <p className="text-slate-500 mt-1">Configure your enterprise workspace and personal preferences.</p>
      </div>

      <div className="flex gap-8">
        {/* Settings Navigation */}
        <aside className="w-64 space-y-1">
          {[
            { icon: User, label: 'Profile', active: true },
            { icon: Globe, label: 'Organization', active: false },
            { icon: Bell, label: 'Notifications', active: false },
            { icon: Database, label: 'Data Retention', active: false },
            { icon: CreditCard, label: 'Billing', active: false },
          ].map((item) => (
            <button 
              key={item.label}
              className={`w-full flex items-center gap-3 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                item.active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          ))}
        </aside>

        {/* Settings Content */}
        <div className="flex-1 space-y-6">
          <div className="bg-white p-8 rounded-xl border border-slate-200 shadow-sm space-y-8">
            <section>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Profile Information</h3>
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Full Name</label>
                  <input type="text" defaultValue="Zain A." className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Email Address</label>
                  <input type="email" defaultValue="zain@example.com" className="w-full px-4 py-2 border border-slate-200 rounded-lg bg-slate-50 text-slate-500 outline-none cursor-not-allowed" disabled />
                </div>
              </div>
            </section>

            <section className="pt-8 border-t border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Regional Settings</h3>
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Timezone</label>
                  <select className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all">
                    <option>Australia/Sydney (GMT+11)</option>
                    <option>UTC</option>
                    <option>America/New_York</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Date Format</label>
                  <select className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all">
                    <option>DD/MM/YYYY</option>
                    <option>MM/DD/YYYY</option>
                    <option>YYYY-MM-DD</option>
                  </select>
                </div>
              </div>
            </section>

            <div className="pt-8 flex justify-end">
              <button className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 transition-all shadow-md shadow-blue-200">
                <Save className="w-4 h-4" />
                Save Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

