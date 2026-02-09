'use client';

import React, { useState } from 'react';
import { Plus, X, Paintbrush, AlertCircle, CheckCircle2, XCircle, MinusCircle } from 'lucide-react';
import {
  ConditionalFormatRule,
  ConditionalFormatCondition,
  CF_COLORS,
} from '@/lib/dashboard-spec';

// ── Evaluate conditional formatting for a cell ──────────────
export function evaluateConditionalFormat(
  value: any,
  rules: ConditionalFormatRule[],
  fieldName: string
): { backgroundColor?: string; color?: string; icon?: string } | null {
  if (!rules || rules.length === 0) return null;

  const fieldRules = rules.filter(r => r.field === fieldName);
  if (fieldRules.length === 0) return null;

  for (const rule of fieldRules) {
    for (const condition of rule.rules) {
      if (matchesCondition(value, condition)) {
        const result: any = {};
        if (rule.style === 'background' || rule.style === 'bar') {
          result.backgroundColor = condition.color + '20'; // Add alpha
          result.color = condition.color;
        } else if (rule.style === 'text') {
          result.color = condition.color;
        } else if (rule.style === 'icon') {
          result.icon = condition.icon || 'circle';
          result.color = condition.color;
        }
        return result;
      }
    }
  }

  return null;
}

function matchesCondition(value: any, condition: ConditionalFormatCondition): boolean {
  const numVal = typeof value === 'number' ? value : parseFloat(value);
  const numCondVal = typeof condition.value === 'number' ? condition.value : parseFloat(condition.value);

  switch (condition.operator) {
    case 'greater_than':
      return !isNaN(numVal) && !isNaN(numCondVal) && numVal > numCondVal;
    case 'less_than':
      return !isNaN(numVal) && !isNaN(numCondVal) && numVal < numCondVal;
    case 'greater_equal':
      return !isNaN(numVal) && !isNaN(numCondVal) && numVal >= numCondVal;
    case 'less_equal':
      return !isNaN(numVal) && !isNaN(numCondVal) && numVal <= numCondVal;
    case 'equals':
      return String(value) === String(condition.value);
    case 'not_equals':
      return String(value) !== String(condition.value);
    case 'between':
      return !isNaN(numVal) && numVal >= numCondVal && numVal <= parseFloat(condition.value2);
    case 'contains':
      return String(value).toLowerCase().includes(String(condition.value).toLowerCase());
    default:
      return false;
  }
}

// ── Format Icon component ───────────────────────────────────
export function FormatIcon({ icon, color }: { icon: string; color: string }) {
  switch (icon) {
    case 'check':
      return <CheckCircle2 className="w-4 h-4" style={{ color }} />;
    case 'x':
      return <XCircle className="w-4 h-4" style={{ color }} />;
    case 'alert':
      return <AlertCircle className="w-4 h-4" style={{ color }} />;
    case 'minus':
      return <MinusCircle className="w-4 h-4" style={{ color }} />;
    default:
      return <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />;
  }
}

// ── Conditional Format Builder UI ───────────────────────────
interface ConditionalFormatBuilderProps {
  rules: ConditionalFormatRule[];
  availableFields: Array<{ name: string; label: string; type: string }>;
  labels: Record<string, string>;
  onChange: (rules: ConditionalFormatRule[]) => void;
}

const OPERATORS = [
  { value: 'greater_than', label: 'Greater Than' },
  { value: 'less_than', label: 'Less Than' },
  { value: 'greater_equal', label: 'Greater or Equal' },
  { value: 'less_equal', label: 'Less or Equal' },
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Not Equals' },
  { value: 'between', label: 'Between' },
  { value: 'contains', label: 'Contains' },
];

const STYLE_OPTIONS = [
  { value: 'background', label: 'Cell Background' },
  { value: 'text', label: 'Text Color' },
  { value: 'icon', label: 'Status Icon' },
];

const COLOR_PRESETS = [
  { label: 'Green', color: '#16a34a' },
  { label: 'Yellow', color: '#ca8a04' },
  { label: 'Red', color: '#dc2626' },
  { label: 'Blue', color: '#2563eb' },
  { label: 'Purple', color: '#7c3aed' },
  { label: 'Orange', color: '#ea580c' },
];

export const ConditionalFormatBuilder: React.FC<ConditionalFormatBuilderProps> = ({
  rules,
  availableFields,
  labels,
  onChange,
}) => {
  const addRule = () => {
    const newRule: ConditionalFormatRule = {
      id: `cf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      field: availableFields[0]?.name || '',
      target: 'cell',
      style: 'background',
      rules: [
        {
          operator: 'greater_than',
          value: 0,
          color: '#16a34a',
        },
      ],
    };
    onChange([...rules, newRule]);
  };

  const removeRule = (id: string) => {
    onChange(rules.filter(r => r.id !== id));
  };

  const updateRule = (id: string, updates: Partial<ConditionalFormatRule>) => {
    onChange(rules.map(r => r.id === id ? { ...r, ...updates } : r));
  };

  const addCondition = (ruleId: string) => {
    onChange(rules.map(r => {
      if (r.id !== ruleId) return r;
      return {
        ...r,
        rules: [...r.rules, { operator: 'greater_than' as const, value: 0, color: '#dc2626' }],
      };
    }));
  };

  const updateCondition = (ruleId: string, condIdx: number, updates: Partial<ConditionalFormatCondition>) => {
    onChange(rules.map(r => {
      if (r.id !== ruleId) return r;
      return {
        ...r,
        rules: r.rules.map((c, i) => i === condIdx ? { ...c, ...updates } : c),
      };
    }));
  };

  const removeCondition = (ruleId: string, condIdx: number) => {
    onChange(rules.map(r => {
      if (r.id !== ruleId) return r;
      return { ...r, rules: r.rules.filter((_, i) => i !== condIdx) };
    }));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
          <Paintbrush className="w-3 h-3" />
          Conditional Formatting
        </h3>
        <button
          onClick={addRule}
          className="flex items-center gap-1 text-[11px] font-bold text-violet-600 hover:text-violet-700"
        >
          <Plus className="w-3 h-3" /> Add Rule
        </button>
      </div>

      {rules.length === 0 && (
        <p className="text-xs text-slate-400 italic text-center py-4">
          No formatting rules. Click + Add Rule to highlight cells.
        </p>
      )}

      {rules.map(rule => (
        <div key={rule.id} className="bg-white border border-slate-200 rounded-lg p-3 space-y-3 hover:border-violet-200 transition-colors">
          {/* Rule header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 flex-1">
              <select
                value={rule.field}
                onChange={e => updateRule(rule.id, { field: e.target.value })}
                className="text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1 font-medium text-slate-700 focus:ring-1 focus:ring-violet-500 outline-none flex-1"
              >
                {availableFields.map(f => (
                  <option key={f.name} value={f.name}>{labels[f.name] || f.label || f.name}</option>
                ))}
              </select>
              <select
                value={rule.style}
                onChange={e => updateRule(rule.id, { style: e.target.value as any })}
                className="text-[10px] bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-600 focus:ring-1 focus:ring-violet-500 outline-none"
              >
                {STYLE_OPTIONS.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
            <button onClick={() => removeRule(rule.id)} className="p-0.5 hover:bg-red-50 rounded">
              <X className="w-3 h-3 text-slate-400 hover:text-red-500" />
            </button>
          </div>

          {/* Conditions */}
          {rule.rules.map((cond, ci) => (
            <div key={ci} className="flex items-center gap-1.5 pl-2 border-l-2 border-slate-200">
              <select
                value={cond.operator}
                onChange={e => updateCondition(rule.id, ci, { operator: e.target.value as any })}
                className="text-[10px] bg-slate-50 border border-slate-200 rounded px-1.5 py-1 text-slate-600 focus:ring-1 focus:ring-violet-500 outline-none"
              >
                {OPERATORS.map(op => (
                  <option key={op.value} value={op.value}>{op.label}</option>
                ))}
              </select>
              <input
                type="text"
                value={cond.value ?? ''}
                onChange={e => updateCondition(rule.id, ci, { value: e.target.value })}
                className="w-16 text-[10px] bg-slate-50 border border-slate-200 rounded px-1.5 py-1 text-slate-700 focus:ring-1 focus:ring-violet-500 outline-none"
                placeholder="Value"
              />
              {cond.operator === 'between' && (
                <>
                  <span className="text-[10px] text-slate-400">and</span>
                  <input
                    type="text"
                    value={cond.value2 ?? ''}
                    onChange={e => updateCondition(rule.id, ci, { value2: e.target.value })}
                    className="w-16 text-[10px] bg-slate-50 border border-slate-200 rounded px-1.5 py-1 text-slate-700 focus:ring-1 focus:ring-violet-500 outline-none"
                    placeholder="Value 2"
                  />
                </>
              )}
              {/* Color picker */}
              <div className="flex items-center gap-0.5">
                {COLOR_PRESETS.map(cp => (
                  <button
                    key={cp.color}
                    onClick={() => updateCondition(rule.id, ci, { color: cp.color })}
                    className={`w-4 h-4 rounded-full transition-all ${
                      cond.color === cp.color ? 'ring-2 ring-offset-1 ring-violet-400 scale-110' : 'hover:scale-110'
                    }`}
                    style={{ backgroundColor: cp.color }}
                    title={cp.label}
                  />
                ))}
              </div>
              <button
                onClick={() => removeCondition(rule.id, ci)}
                className="p-0.5 hover:bg-red-50 rounded flex-shrink-0"
              >
                <X className="w-2.5 h-2.5 text-slate-300 hover:text-red-500" />
              </button>
            </div>
          ))}

          <button
            onClick={() => addCondition(rule.id)}
            className="text-[10px] text-violet-600 font-semibold hover:text-violet-700 pl-2"
          >
            + Add Condition
          </button>
        </div>
      ))}
    </div>
  );
};

