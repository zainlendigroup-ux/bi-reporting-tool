import React from 'react';

export default function ReportBuilder() {
  return (
    <div className="flex h-screen bg-gray-100">
      {/* Left Sidebar: Field Browser */}
      <aside className="w-64 bg-white border-r p-4 overflow-y-auto">
        <h2 className="font-bold mb-4">Fields</h2>
        <div className="space-y-2">
          <div className="text-sm font-medium text-gray-500">Account</div>
          <ul className="pl-4 space-y-1">
            <li className="text-sm cursor-pointer hover:text-blue-600">Name</li>
            <li className="text-sm cursor-pointer hover:text-blue-600">Industry</li>
            <li className="text-sm cursor-pointer hover:text-blue-600">AnnualRevenue</li>
          </ul>
        </div>
      </aside>

      {/* Main Canvas */}
      <main className="flex-1 flex flex-col">
        {/* Toolbar */}
        <header className="h-14 bg-white border-b flex items-center px-6 justify-between">
          <h1 className="font-semibold">New Report</h1>
          <button className="bg-blue-600 text-white px-4 py-1.5 rounded text-sm">Save</button>
        </header>

        {/* Configuration Zones */}
        <div className="p-6 grid grid-cols-4 gap-4 bg-gray-50 border-b">
          <div className="border-2 border-dashed border-gray-300 p-4 rounded bg-white min-h-[100px]">
            <span className="text-xs text-gray-400 uppercase font-bold">Columns</span>
          </div>
          <div className="border-2 border-dashed border-gray-300 p-4 rounded bg-white min-h-[100px]">
            <span className="text-xs text-gray-400 uppercase font-bold">Rows</span>
          </div>
          <div className="border-2 border-dashed border-gray-300 p-4 rounded bg-white min-h-[100px]">
            <span className="text-xs text-gray-400 uppercase font-bold">Measures</span>
          </div>
          <div className="border-2 border-dashed border-gray-300 p-4 rounded bg-white min-h-[100px]">
            <span className="text-xs text-gray-400 uppercase font-bold">Filters</span>
          </div>
        </div>

        {/* Preview Area */}
        <div className="flex-1 p-6 overflow-auto">
          <div className="bg-white shadow rounded-lg h-full p-4">
            <div className="text-gray-400 text-center mt-20">
              Drag fields to columns to see a preview
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

