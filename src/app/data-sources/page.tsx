'use client';

import React, { useState, useEffect } from 'react';

export default function DataSourcesPage() {
  const [sources, setSources] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

  // Form State
  const [name, setName] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [instanceUrl, setInstanceUrl] = useState('');

  useEffect(() => {
    fetchSources();
  }, []);

  const fetchSources = async () => {
    try {
      const res = await fetch('/api/data-sources');
      const data = await res.json();
      if (Array.isArray(data)) setSources(data);
    } catch (err) {
      console.error('Failed to fetch sources', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/data-sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          type: 'salesforce',
          config: { accessToken, instanceUrl },
          tenantId: '00000000-0000-0000-0000-000000000000' // Placeholder for Phase 1
        }),
      });

      if (res.ok) {
        setName('');
        setAccessToken('');
        setInstanceUrl('');
        setShowForm(false);
        fetchSources();
      }
    } catch (err) {
      alert('Failed to save data source');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Data Sources</h1>
        <button 
          onClick={() => setShowForm(!showForm)}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
        >
          {showForm ? 'Cancel' : 'Add Salesforce Source'}
        </button>
      </div>

      {showForm && (
          <div className="bg-amber-50 border-l-4 border-amber-400 p-4 mb-6">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-amber-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-amber-700">
                  <span className="font-bold">Security Notice:</span> All data sources are established as <span className="font-bold">Read-Only</span>. This platform does not support or permit any data modification or deletion in your source systems.
                </p>
              </div>
            </div>
          </div>

          <h2 className="text-lg font-semibold">New Salesforce Connection</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700">Display Name</label>
            <input 
              type="text" required value={name} onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full border rounded-md px-3 py-2" placeholder="My Salesforce Org"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Access Token</label>
            <input 
              type="password" required value={accessToken} onChange={(e) => setAccessToken(e.target.value)}
              className="mt-1 block w-full border rounded-md px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Instance URL</label>
            <input 
              type="url" required value={instanceUrl} onChange={(e) => setInstanceUrl(e.target.value)}
              className="mt-1 block w-full border rounded-md px-3 py-2" placeholder="https://na1.salesforce.com"
            />
          </div>
          <button 
            type="submit" disabled={loading}
            className="w-full bg-green-600 text-white py-2 rounded-md hover:bg-green-700 disabled:opacity-50"
          >
            {loading ? 'Saving...' : 'Save Connection'}
          </button>
        </form>
      )}

      <div className="space-y-4">
        {loading && !showForm ? (
          <p>Loading sources...</p>
        ) : sources.length === 0 ? (
          <p className="text-gray-500 italic">No data sources connected yet.</p>
        ) : (
          sources.map((source) => (
            <div key={source.id} className="bg-white p-4 rounded-lg shadow border flex justify-between items-center">
              <div>
                <h3 className="font-semibold">{source.name}</h3>
                <p className="text-sm text-gray-500">Type: {source.type} • Created: {new Date(source.created_at).toLocaleDateString()}</p>
              </div>
              <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full font-medium">
                {source.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
