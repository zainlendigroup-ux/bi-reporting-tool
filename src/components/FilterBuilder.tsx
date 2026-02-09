'use client';

import React, { useState } from 'react';
import { Plus, X, Search } from 'lucide-react';
import {
  FilterSpec,
  FilterOperator,
  DataType,
  OPERATORS_BY_TYPE,
  sfTypeToDataType,
} from '@/lib/report-spec';

interface FilterBuilderProps {
  filters: FilterSpec[];
  availableFields: Array<{ name: string; label: string; type: string }>;
  labels: Record<string, string>;
  onChange: (filters: FilterSpec[]) => void;
}

export const FilterBuilder: React.FC<FilterBuilderProps> = ({
  filters,
  availableFields,
  labels,
  onChange,
}) => {
  const [fieldSearch, setFieldSearch] = useState('');
  const [showFieldPicker, setShowFieldPicker] = useState(false);

  const addFilter = (field: { name: string; label: string; type: string }) => {
    const dataType = sfTypeToDataType(field.type);
    const defaultOp = OPERATORS_BY_TYPE[dataType]?.[0]?.value || 'equals';

    const newFilter: FilterSpec = {
      id: `filter-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      field: field.name,
      operator: defaultOp,
      value: '',
      dataType,
      label: field.label,
    };

    onChange([...filters, newFilter]);
    setShowFieldPicker(false);
    setFieldSearch('');
  };

  const updateFilter = (id: string, updates: Partial<FilterSpec>) => {
    onChange(filters.map(f => (f.id === id ? { ...f, ...updates } : f)));
  };

  const removeFilter = (id: string) => {
    onChange(filters.filter(f => f.id !== id));
  };

  const getOperators = (dataType: DataType = 'string') => {
    return OPERATORS_BY_TYPE[dataType] || OPERATORS_BY_TYPE.string;
  };

  const needsValue = (op: FilterOperator): boolean => {
    return op !== 'is_null' && op !== 'is_not_null';
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
          Filters
        </h3>
        <button
          onClick={() => setShowFieldPicker(!showFieldPicker)}
          className="flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-700"
        >
          <Plus className="w-3 h-3" /> Add
        </button>
      </div>

      {/* Field picker dropdown */}
      {showFieldPicker && (
        <div className="relative">
          <div className="relative">
            <Search className="w-3 h-3 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search fields..."
              value={fieldSearch}
              onChange={e => setFieldSearch(e.target.value)}
              autoFocus
              className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded text-xs focus:ring-1 focus:ring-blue-500 outline-none"
            />
          </div>
          <div className="mt-1 bg-white border border-slate-200 rounded shadow-xl z-50 max-h-48 overflow-y-auto">
            {availableFields
              .filter(f => f.label.toLowerCase().includes(fieldSearch.toLowerCase()) || f.name.toLowerCase().includes(fieldSearch.toLowerCase()))
              .slice(0, 30)
              .map(f => (
                <button
                  key={f.name}
                  onClick={() => addFilter(f)}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 text-slate-700 border-b border-slate-50 last:border-0 flex items-center justify-between"
                >
                  <span>{f.label}</span>
                  <span className="text-[9px] text-slate-400 uppercase">{f.type}</span>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Active filters */}
      <div className="space-y-2">
        {filters.map(filter => {
          const ops = getOperators(filter.dataType);
          return (
            <div
              key={filter.id}
              className="bg-white border border-slate-200 rounded-lg p-3 space-y-2 hover:border-blue-300 transition-colors"
            >
              {/* Header: field name + remove */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 truncate flex-1">
                  {filter.label || labels[filter.field] || filter.field}
                </span>
                <button
                  onClick={() => removeFilter(filter.id)}
                  className="p-0.5 hover:bg-red-50 rounded"
                >
                  <X className="w-3 h-3 text-slate-400 hover:text-red-500" />
                </button>
              </div>

              {/* Operator + Value */}
              <div className="flex items-center gap-2">
                <select
                  value={filter.operator}
                  onChange={e => updateFilter(filter.id, { operator: e.target.value as FilterOperator })}
                  className="text-[11px] bg-slate-50 border border-slate-200 rounded px-2 py-1 font-medium text-slate-700 focus:ring-1 focus:ring-blue-500 outline-none"
                >
                  {ops.map(op => (
                    <option key={op.value} value={op.value}>
                      {op.label}
                    </option>
                  ))}
                </select>

                {needsValue(filter.operator) && (
                  <input
                    type={filter.dataType === 'number' || filter.dataType === 'currency' || filter.dataType === 'percent' ? 'number' : filter.dataType === 'date' ? 'date' : 'text'}
                    value={filter.value ?? ''}
                    onChange={e => {
                      let val: any = e.target.value;
                      if (filter.dataType === 'number' || filter.dataType === 'currency' || filter.dataType === 'percent') {
                        val = val === '' ? '' : parseFloat(val);
                      }
                      if (filter.dataType === 'boolean') {
                        val = val === 'true';
                      }
                      updateFilter(filter.id, { value: val });
                    }}
                    placeholder="Value..."
                    className="flex-1 text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-700 focus:ring-1 focus:ring-blue-500 outline-none min-w-0"
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filters.length === 0 && !showFieldPicker && (
        <p className="text-xs text-slate-400 italic text-center py-4">
          No filters applied. Click + Add to create one.
        </p>
      )}
    </div>
  );
};

