import React from 'react';

interface PivotTableProps {
  data: any[];
  rows: string[];
  columns: string[];
  measures: { field: string; aggregation: 'SUM' | 'AVG' | 'COUNT' }[];
}

export const PivotTable: React.FC<PivotTableProps> = ({ data, rows, columns, measures }) => {
  // Logic for pivoting data would go here in a real implementation
  // Using a library like @tanstack/react-table for virtualization and complex layouts
  
  return (
    <div className="overflow-x-auto shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
      <table className="min-w-full divide-y divide-gray-300">
        <thead className="bg-gray-50">
          <tr>
            {rows.map(row => (
              <th key={row} className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900">{row}</th>
            ))}
            {columns.map(col => (
              <th key={col} className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">{col}</th>
            ))}
            {measures.map(m => (
              <th key={m.field} className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">{m.aggregation}({m.field})</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {data.slice(0, 10).map((record, i) => (
            <tr key={i}>
              {rows.map(row => <td key={row} className="whitespace-nowrap py-4 pl-4 pr-3 text-sm text-gray-500">{record[row]}</td>)}
              {columns.map(col => <td key={col} className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{record[col]}</td>)}
              {measures.map(m => <td key={m.field} className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">{record[m.field]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

