'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  Database,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  AlertTriangle,
  Shield,
  Users,
  Zap,
  Copy,
  ExternalLink,
  Search,
  Clock,
  Info,
  XCircle,
  Loader2,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  BookOpen,
  MessageSquare,
  FileText,
  Gauge,
  X,
  Check,
} from 'lucide-react';
import { getAllContracts, getContract, translateError } from '@/lib/connectors/contracts';
import type {
  DataSourceSetupContract,
  AuthField,
  SetupStep,
  RiskItem,
  PermissionSpec,
  ReportingCapability,
} from '@/lib/connectors/contracts/types';
import { useToast } from '@/components/Toast';

// ════════════════════════════════════════════════════════════════
// Admin Copilot — AI-Guided Universal Datasource Setup
// ════════════════════════════════════════════════════════════════

interface AdminCopilotProps {
  onComplete: (config: { type: string; name: string; config: Record<string, any> }) => void;
  onClose: () => void;
  initialSourceType?: string;
}

type WizardStep = 'catalog' | 'overview' | 'stakeholders' | 'setup' | 'credentials' | 'validate' | 'done';

const WIZARD_STEPS: { id: WizardStep; label: string; icon: React.ReactNode }[] = [
  { id: 'catalog', label: 'Select Source', icon: <Database className="w-4 h-4" /> },
  { id: 'overview', label: 'Overview', icon: <BookOpen className="w-4 h-4" /> },
  { id: 'stakeholders', label: 'Who to Involve', icon: <Users className="w-4 h-4" /> },
  { id: 'setup', label: 'Setup Guide', icon: <FileText className="w-4 h-4" /> },
  { id: 'credentials', label: 'Connect', icon: <Zap className="w-4 h-4" /> },
  { id: 'validate', label: 'Validate', icon: <Shield className="w-4 h-4" /> },
  { id: 'done', label: 'Done', icon: <CheckCircle2 className="w-4 h-4" /> },
];

export default function AdminCopilot({ onComplete, onClose, initialSourceType }: AdminCopilotProps) {
  const { showToast } = useToast();
  const contracts = useMemo(() => getAllContracts(), []);

  // ── Wizard state ────────────────────────────────────────
  const [currentStep, setCurrentStep] = useState<WizardStep>(initialSourceType ? 'overview' : 'catalog');
  const [selectedSourceId, setSelectedSourceId] = useState<string>(initialSourceType || '');
  const [selectedAuthMethod, setSelectedAuthMethod] = useState<string>('');
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [displayName, setDisplayName] = useState('');
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [catalogSearch, setCatalogSearch] = useState('');
  const [activeSetupStep, setActiveSetupStep] = useState(0);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Validation state
  const [validating, setValidating] = useState(false);
  const [validationResults, setValidationResults] = useState<
    Array<{ id: string; name: string; status: 'pending' | 'running' | 'pass' | 'fail'; message?: string }>
  >([]);

  const contract = useMemo(() => (selectedSourceId ? getContract(selectedSourceId) : null), [selectedSourceId]);

  const authMethod = useMemo(() => {
    if (!contract) return null;
    if (selectedAuthMethod) return contract.authentication.methods.find(m => m.id === selectedAuthMethod);
    return contract.authentication.methods.find(m => m.recommended) || contract.authentication.methods[0];
  }, [contract, selectedAuthMethod]);

  // ── Step index for progress ─────────────────────────────
  const currentStepIndex = WIZARD_STEPS.findIndex(s => s.id === currentStep);

  // ── Handlers ────────────────────────────────────────────
  const selectSource = (id: string) => {
    setSelectedSourceId(id);
    const c = getContract(id);
    if (c) {
      const defaultAuth = c.authentication.methods.find(m => m.recommended) || c.authentication.methods[0];
      setSelectedAuthMethod(defaultAuth.id);
      setDisplayName('');
      setFormValues({});
    }
    setCurrentStep('overview');
  };

  const goTo = (step: WizardStep) => setCurrentStep(step);
  const goNext = () => {
    const idx = currentStepIndex;
    if (idx < WIZARD_STEPS.length - 1) setCurrentStep(WIZARD_STEPS[idx + 1].id);
  };
  const goPrev = () => {
    const idx = currentStepIndex;
    if (idx > 0) setCurrentStep(WIZARD_STEPS[idx - 1].id);
  };

  const copyToClipboard = async (text: string, fieldId: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 2000);
    showToast('Copied to clipboard', 'success');
  };

  const updateFormValue = (key: string, value: any) => {
    setFormValues(prev => ({ ...prev, [key]: value }));
  };

  const togglePassword = (key: string) => {
    setShowPasswords(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // ── Validation logic ────────────────────────────────────
  const runValidation = async () => {
    if (!contract) return;
    setValidating(true);
    const tests = contract.validationTests.map(t => ({
      id: t.id,
      name: t.name,
      status: 'pending' as const,
    }));
    setValidationResults(tests);

    // Call validation API
    try {
      const res = await fetch('/api/data-sources/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: contract.id,
          config: formValues,
          tests: contract.validationTests.map(t => t.id),
        }),
      });
      const data = await res.json();

      if (data.results) {
        setValidationResults(
          contract.validationTests.map(t => {
            const r = data.results[t.id];
            return {
              id: t.id,
              name: t.name,
              status: r?.passed ? 'pass' : 'fail',
              message: r?.message || (r?.passed ? 'Passed' : t.failureMessage),
            };
          })
        );
      } else if (data.error) {
        // Translate the error
        const translated = translateError(contract.id, data.error);
        setValidationResults(
          tests.map(t => ({
            ...t,
            status: 'fail' as const,
            message: translated?.userMessage || data.error,
          }))
        );
      }
    } catch {
      setValidationResults(
        tests.map(t => ({ ...t, status: 'fail' as const, message: 'Unable to reach validation server.' }))
      );
    } finally {
      setValidating(false);
    }
  };

  const handleComplete = () => {
    if (!contract) return;
    onComplete({
      type: contract.id,
      name: displayName || `${contract.name} Connection`,
      config: formValues,
    });
  };

  // ── Filtered catalog ────────────────────────────────────
  const filteredContracts = useMemo(() => {
    if (!catalogSearch) return contracts;
    const q = catalogSearch.toLowerCase();
    return contracts.filter(
      c => c.name.toLowerCase().includes(q) || c.shortDescription.toLowerCase().includes(q) || c.category.includes(q)
    );
  }, [contracts, catalogSearch]);

  const categoryGroups = useMemo(() => {
    const groups: Record<string, DataSourceSetupContract[]> = {};
    filteredContracts.forEach(c => {
      if (!groups[c.category]) groups[c.category] = [];
      groups[c.category].push(c);
    });
    return groups;
  }, [filteredContracts]);

  const categoryLabels: Record<string, string> = {
    crm: 'CRM & Sales Platforms',
    warehouse: 'Data Warehouses',
    database: 'Databases',
    lake: 'Data Lakes',
    api: 'APIs & SaaS',
  };

  // ════════════════════════════════════════════════════════
  // RENDER
  // ════════════════════════════════════════════════════════
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* ── Header ─────────────────────────────────────── */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-white font-bold text-lg">Admin Copilot</h2>
              <p className="text-blue-200 text-xs">AI-guided datasource setup</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {/* Progress dots */}
            <div className="hidden md:flex items-center gap-1">
              {WIZARD_STEPS.map((step, i) => (
                <button
                  key={step.id}
                  onClick={() => {
                    if (i <= currentStepIndex || (i === 1 && selectedSourceId)) goTo(step.id);
                  }}
                  className={`flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium transition-all ${
                    i === currentStepIndex
                      ? 'bg-white/20 text-white'
                      : i < currentStepIndex
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-white/40'
                  }`}
                  title={step.label}
                >
                  {i < currentStepIndex ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    step.icon
                  )}
                  <span className="hidden lg:inline">{step.label}</span>
                </button>
              ))}
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>

        {/* ── Content ────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto">
          {currentStep === 'catalog' && renderCatalog()}
          {currentStep === 'overview' && contract && renderOverview(contract)}
          {currentStep === 'stakeholders' && contract && renderStakeholders(contract)}
          {currentStep === 'setup' && contract && renderSetupGuide(contract)}
          {currentStep === 'credentials' && contract && authMethod && renderCredentials(contract)}
          {currentStep === 'validate' && contract && renderValidation(contract)}
          {currentStep === 'done' && contract && renderDone(contract)}
        </div>

        {/* ── Footer Navigation ──────────────────────────── */}
        {currentStep !== 'catalog' && (
          <div className="border-t border-slate-100 px-6 py-3 flex items-center justify-between bg-slate-50/50">
            <button
              onClick={goPrev}
              className="flex items-center gap-1 px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>
            <div className="text-xs text-slate-400">
              Step {currentStepIndex + 1} of {WIZARD_STEPS.length}
            </div>
            {currentStep === 'done' ? (
              <button
                onClick={handleComplete}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-lg hover:from-emerald-600 hover:to-emerald-700 shadow-md shadow-emerald-200 transition-all"
              >
                <Check className="w-4 h-4" />
                Save Connection
              </button>
            ) : currentStep === 'validate' ? (
              <button
                onClick={runValidation}
                disabled={validating}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg hover:from-blue-600 hover:to-blue-700 shadow-md shadow-blue-200 transition-all disabled:opacity-50"
              >
                {validating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                {validating ? 'Validating...' : 'Run Validation'}
              </button>
            ) : currentStep === 'credentials' ? (
              <button
                onClick={goNext}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg hover:from-blue-600 hover:to-blue-700 shadow-md shadow-blue-200 transition-all"
              >
                Validate Connection
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={goNext}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg hover:from-blue-600 hover:to-blue-700 shadow-md shadow-blue-200 transition-all"
              >
                Continue
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // ════════════════════════════════════════════════════════
  // STEP RENDERERS
  // ════════════════════════════════════════════════════════

  // ── 1. Catalog ──────────────────────────────────────────
  function renderCatalog() {
    return (
      <div className="p-6">
        {/* Copilot message */}
        <CopilotMessage>
          Welcome! I&apos;ll help you connect a data source step by step. First, <strong>select your data source</strong> from the catalog below.
          I&apos;ll explain what it is, who needs to be involved, and guide you through the entire setup process.
        </CopilotMessage>

        {/* Search */}
        <div className="relative mt-4 mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={catalogSearch}
            onChange={e => setCatalogSearch(e.target.value)}
            placeholder="Search data sources..."
            className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Categories */}
        {Object.entries(categoryGroups).map(([cat, items]) => (
          <div key={cat} className="mb-6">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
              {categoryLabels[cat] || cat}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {items.map(c => (
                <button
                  key={c.id}
                  onClick={() => selectSource(c.id)}
                  className="group p-4 bg-white border border-slate-200 rounded-xl hover:border-blue-300 hover:shadow-lg hover:shadow-blue-50 transition-all text-left"
                >
                  <div className="flex items-start gap-3">
                    <div className="text-2xl">{c.icon}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                          {c.name}
                        </h4>
                        <ArrowRight className="w-3 h-3 text-slate-300 group-hover:text-blue-500 opacity-0 group-hover:opacity-100 transition-all transform group-hover:translate-x-1" />
                      </div>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{c.shortDescription}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // ── 2. Overview ─────────────────────────────────────────
  function renderOverview(c: DataSourceSetupContract) {
    return (
      <div className="p-6">
        <CopilotMessage>
          Great choice! Here&apos;s everything you need to know about <strong>{c.name}</strong> before we get started.
        </CopilotMessage>

        {/* Hero card */}
        <div className="mt-4 bg-gradient-to-br from-slate-50 to-blue-50 border border-slate-200 rounded-xl p-6">
          <div className="flex items-start gap-4">
            <div className="text-4xl">{c.icon}</div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">{c.name}</h3>
              <p className="text-sm text-slate-500 mt-0.5">{c.vendor}</p>
              <p className="text-sm text-slate-700 mt-3 leading-relaxed">{c.longDescription}</p>
              <a
                href={c.documentationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-3 text-xs font-medium text-blue-600 hover:text-blue-800"
              >
                <ExternalLink className="w-3 h-3" />
                Official Documentation
              </a>
            </div>
          </div>
        </div>

        {/* Capabilities grid */}
        <h4 className="text-sm font-bold text-slate-700 mt-6 mb-3 flex items-center gap-2">
          <Gauge className="w-4 h-4 text-blue-500" />
          Reporting Capabilities
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {c.capabilities.map(cap => (
            <div
              key={cap.feature}
              className={`flex items-start gap-2 p-3 rounded-lg border ${
                cap.supported
                  ? 'bg-emerald-50/50 border-emerald-100'
                  : 'bg-slate-50 border-slate-100'
              }`}
            >
              {cap.supported ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
              )}
              <div>
                <span className="text-xs font-semibold text-slate-800">{cap.feature}</span>
                {cap.notes && <p className="text-[10px] text-slate-500 mt-0.5">{cap.notes}</p>}
              </div>
            </div>
          ))}
        </div>

        {/* Risks */}
        <h4 className="text-sm font-bold text-slate-700 mt-6 mb-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          Risks &amp; Limitations to Know
        </h4>
        <div className="space-y-2">
          {c.risks.map(risk => (
            <RiskCard key={risk.title} risk={risk} />
          ))}
        </div>

        {/* Quick stats */}
        <div className="mt-6 grid grid-cols-3 gap-3">
          <StatCard label="Max Rows / Query" value={c.maxRowsPerQuery.toLocaleString()} />
          <StatCard label="Live Query" value={c.supportsLiveQuery ? 'Yes' : 'No'} />
          <StatCard label="Auth Methods" value={c.authentication.methods.length.toString()} />
        </div>
      </div>
    );
  }

  // ── 3. Stakeholders ─────────────────────────────────────
  function renderStakeholders(c: DataSourceSetupContract) {
    return (
      <div className="p-6">
        <CopilotMessage>
          Before we configure anything, let&apos;s make sure the right people are involved.
          Here&apos;s who you may need to contact:
        </CopilotMessage>

        <div className="mt-4 space-y-3">
          {c.stakeholders.map((s, i) => (
            <div
              key={i}
              className={`p-4 rounded-xl border ${
                s.urgency === 'required'
                  ? 'bg-blue-50/50 border-blue-200'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Users className={`w-4 h-4 ${s.urgency === 'required' ? 'text-blue-600' : 'text-slate-400'}`} />
                  <h4 className="font-bold text-sm text-slate-900">{s.role}</h4>
                </div>
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                    s.urgency === 'required'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {s.urgency}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{s.responsibility}</p>
            </div>
          ))}
        </div>

        {/* Permissions needed */}
        <h4 className="text-sm font-bold text-slate-700 mt-6 mb-3 flex items-center gap-2">
          <Shield className="w-4 h-4 text-indigo-500" />
          Permissions Required
        </h4>
        <div className="space-y-2">
          {c.permissions.map((p, i) => (
            <div key={i} className="p-3 bg-white border border-slate-200 rounded-lg">
              <div className="flex items-center gap-2">
                {p.required ? (
                  <div className="w-5 h-5 rounded-full bg-red-100 flex items-center justify-center">
                    <span className="text-[10px] font-bold text-red-600">!</span>
                  </div>
                ) : (
                  <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center">
                    <span className="text-[10px] font-bold text-slate-400">?</span>
                  </div>
                )}
                <h5 className="text-xs font-bold text-slate-800">{p.name}</h5>
                <span className="text-[10px] text-slate-400 ml-auto">By: {p.audience}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1 ml-7">{p.description}</p>
              {p.grantCommand && (
                <div className="mt-2 ml-7">
                  <div className="bg-slate-900 rounded-lg p-2 flex items-start justify-between gap-2">
                    <code className="text-[10px] text-emerald-400 font-mono whitespace-pre-wrap">{p.grantCommand}</code>
                    <button
                      onClick={() => copyToClipboard(p.grantCommand!, `perm-${i}`)}
                      className="flex-shrink-0 p-1 hover:bg-white/10 rounded transition-colors"
                    >
                      {copiedField === `perm-${i}` ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Copy-paste internal request */}
        <h4 className="text-sm font-bold text-slate-700 mt-6 mb-3 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-purple-500" />
          Ready-to-Send Request Message
        </h4>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-600 mb-3">
            Copy and send this message to the relevant stakeholder(s) to request access:
          </p>
          <div className="bg-white rounded-lg border border-slate-200 p-4 max-h-60 overflow-y-auto">
            <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
              {c.internalRequestTemplate}
            </pre>
          </div>
          <button
            onClick={() => copyToClipboard(c.internalRequestTemplate, 'request-template')}
            className="mt-3 flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
          >
            {copiedField === 'request-template' ? (
              <><Check className="w-3 h-3" /> Copied!</>
            ) : (
              <><Copy className="w-3 h-3" /> Copy Request Message</>
            )}
          </button>
        </div>
      </div>
    );
  }

  // ── 4. Setup Guide ──────────────────────────────────────
  function renderSetupGuide(c: DataSourceSetupContract) {
    return (
      <div className="p-6">
        <CopilotMessage>
          Here&apos;s your step-by-step setup guide. Follow each step in order. I&apos;ve included ready-to-use
          templates so you don&apos;t have to write anything from scratch.
        </CopilotMessage>

        <div className="mt-4 space-y-2">
          {c.setupSteps.map((step, i) => (
            <div key={step.step} className="border border-slate-200 rounded-xl overflow-hidden">
              <button
                onClick={() => setActiveSetupStep(activeSetupStep === i ? -1 : i)}
                className={`w-full flex items-center gap-3 p-4 text-left transition-colors ${
                  activeSetupStep === i ? 'bg-blue-50' : 'hover:bg-slate-50'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                    activeSetupStep === i
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {step.step}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold text-slate-900">{step.title}</h4>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-[10px] text-slate-400">
                      <Users className="w-3 h-3 inline mr-1" />
                      {step.audience}
                    </span>
                    {step.estimatedTime && (
                      <span className="text-[10px] text-slate-400">
                        <Clock className="w-3 h-3 inline mr-1" />
                        {step.estimatedTime}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    activeSetupStep === i ? 'rotate-90' : ''
                  }`}
                />
              </button>

              {activeSetupStep === i && (
                <div className="p-4 pt-0 border-t border-slate-100 bg-white">
                  <p className="text-xs text-slate-600 mb-3">{step.description}</p>

                  {/* Actions */}
                  <div className="space-y-1.5">
                    {step.actions.map((action, ai) => (
                      <div key={ai} className="flex items-start gap-2 text-xs text-slate-700">
                        {action.startsWith('  ') || action === '' ? (
                          <span className="text-slate-400 ml-4 font-mono">{action}</span>
                        ) : (
                          <>
                            <ChevronRight className="w-3 h-3 text-blue-400 flex-shrink-0 mt-0.5" />
                            <span>{action}</span>
                          </>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Warning */}
                  {step.warningNote && (
                    <div className="mt-3 flex items-start gap-2 p-2 bg-amber-50 border border-amber-200 rounded-lg">
                      <AlertTriangle className="w-3 h-3 text-amber-600 flex-shrink-0 mt-0.5" />
                      <p className="text-[10px] text-amber-700">{step.warningNote}</p>
                    </div>
                  )}

                  {/* Copy-paste template */}
                  {step.copyPasteTemplate && (
                    <div className="mt-3">
                      <h5 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                        📋 Copy-Paste Template
                      </h5>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 max-h-40 overflow-y-auto">
                        <pre className="text-[10px] text-slate-700 whitespace-pre-wrap font-sans">{step.copyPasteTemplate}</pre>
                      </div>
                      <button
                        onClick={() => copyToClipboard(step.copyPasteTemplate!, `step-${i}`)}
                        className="mt-2 flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-blue-600 bg-blue-50 rounded hover:bg-blue-100"
                      >
                        {copiedField === `step-${i}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedField === `step-${i}` ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  )}

                  {/* External link */}
                  {step.externalLink && (
                    <a
                      href={step.externalLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {step.externalLinkLabel || 'Learn More'}
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ── 5. Credentials ──────────────────────────────────────
  function renderCredentials(c: DataSourceSetupContract) {
    return (
      <div className="p-6">
        <CopilotMessage>
          Now let&apos;s connect! Enter your credentials below. All sensitive values are encrypted before storage.
          This platform will <strong>never</strong> execute write or delete operations.
        </CopilotMessage>

        {/* Display name */}
        <div className="mt-4 mb-4">
          <label className="text-xs font-bold text-slate-600 block mb-1">Connection Display Name</label>
          <input
            type="text"
            value={displayName}
            onChange={e => setDisplayName(e.target.value)}
            placeholder={`My ${c.name} Connection`}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Auth method selector */}
        {c.authentication.methods.length > 1 && (
          <div className="mb-4">
            <label className="text-xs font-bold text-slate-600 block mb-2">Authentication Method</label>
            <div className="flex gap-2 flex-wrap">
              {c.authentication.methods.map(m => (
                <button
                  key={m.id}
                  onClick={() => setSelectedAuthMethod(m.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border transition-all ${
                    (selectedAuthMethod || c.authentication.methods.find(x => x.recommended)?.id || c.authentication.methods[0].id) === m.id
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {m.name}
                  {m.recommended && (
                    <span className="ml-1 text-[9px] bg-emerald-100 text-emerald-700 px-1 py-0.5 rounded font-bold">
                      RECOMMENDED
                    </span>
                  )}
                </button>
              ))}
            </div>
            {authMethod && (
              <p className="text-[10px] text-slate-500 mt-1">{authMethod.description}</p>
            )}
          </div>
        )}

        {/* Credential fields */}
        {authMethod && (
          <div className="space-y-3">
            {authMethod.fields
              .filter(f => {
                if (!f.showWhen) return true;
                return formValues[f.showWhen.field] === f.showWhen.value;
              })
              .map(field => (
                <CredentialField
                  key={field.key}
                  field={field}
                  value={formValues[field.key] || ''}
                  onChange={v => updateFormValue(field.key, v)}
                  showPassword={showPasswords[field.key]}
                  onTogglePassword={() => togglePassword(field.key)}
                />
              ))}
          </div>
        )}

        {/* Safety notice */}
        <div className="mt-6 flex items-start gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
          <Shield className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
          <div>
            <h5 className="text-xs font-bold text-emerald-800">Security Promise</h5>
            <p className="text-[10px] text-emerald-700 mt-0.5">
              This platform is read-only by design. It will never execute CREATE, UPDATE, DELETE, DROP, or any
              destructive operations. Credentials are stored encrypted in the application database.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── 6. Validation ───────────────────────────────────────
  function renderValidation(c: DataSourceSetupContract) {
    const allPassed = validationResults.length > 0 && validationResults.every(r => r.status === 'pass');
    const anyFailed = validationResults.some(r => r.status === 'fail');

    return (
      <div className="p-6">
        <CopilotMessage>
          {validationResults.length === 0
            ? `Let me validate your ${c.name} connection. Click "Run Validation" to test connectivity and permissions.`
            : allPassed
            ? `Excellent! All tests passed. Your ${c.name} connection is working perfectly. Click "Continue" to save.`
            : anyFailed
            ? `Some tests failed. I've translated the errors below with specific actions you can take.`
            : `Validating your ${c.name} connection...`}
        </CopilotMessage>

        {/* Validation tests */}
        <div className="mt-4 space-y-2">
          {c.validationTests.map(test => {
            const result = validationResults.find(r => r.id === test.id);
            const status = result?.status || 'pending';

            return (
              <div
                key={test.id}
                className={`p-4 rounded-xl border transition-all ${
                  status === 'pass'
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : status === 'fail'
                    ? 'bg-red-50/50 border-red-200'
                    : status === 'running'
                    ? 'bg-blue-50/50 border-blue-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-3">
                  {status === 'pass' && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                  {status === 'fail' && <XCircle className="w-5 h-5 text-red-500" />}
                  {status === 'running' && <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />}
                  {status === 'pending' && <div className="w-5 h-5 rounded-full border-2 border-slate-300" />}
                  <div className="flex-1">
                    <h4 className="text-sm font-bold text-slate-900">{test.name}</h4>
                    <p className="text-xs text-slate-500">{test.description}</p>
                  </div>
                </div>

                {/* Error message with copilot guidance */}
                {status === 'fail' && result?.message && (
                  <div className="mt-3 ml-8">
                    <div className="flex items-start gap-2 p-2 bg-white rounded-lg border border-red-100">
                      <Info className="w-3 h-3 text-red-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-red-700 font-medium">{result.message}</p>
                        <p className="text-[10px] text-slate-500 mt-1">{test.suggestedFix}</p>
                      </div>
                    </div>
                  </div>
                )}

                {status === 'pass' && (
                  <p className="mt-1 ml-8 text-xs text-emerald-600">{test.expectedBehavior}</p>
                )}
              </div>
            );
          })}
        </div>

        {/* Skip validation option */}
        {!allPassed && validationResults.length > 0 && (
          <div className="mt-4 flex items-center justify-center">
            <button
              onClick={goNext}
              className="text-xs text-slate-400 hover:text-slate-600 underline"
            >
              Skip validation and save anyway
            </button>
          </div>
        )}

        {allPassed && (
          <div className="mt-4 text-center">
            <button
              onClick={goNext}
              className="px-6 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-lg hover:from-emerald-600 hover:to-emerald-700 shadow-lg shadow-emerald-200"
            >
              <CheckCircle2 className="w-4 h-4 inline mr-2" />
              All Tests Passed — Continue
            </button>
          </div>
        )}
      </div>
    );
  }

  // ── 7. Done ─────────────────────────────────────────────
  function renderDone(c: DataSourceSetupContract) {
    return (
      <div className="p-6 text-center">
        <div className="w-16 h-16 mx-auto bg-emerald-100 rounded-full flex items-center justify-center mb-4">
          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
        </div>
        <h3 className="text-xl font-bold text-slate-900">Ready to Connect!</h3>
        <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
          Your <strong>{c.name}</strong> datasource is configured. Click &quot;Save Connection&quot; to add it to your platform.
          You can then start building Report Types and Reports using this data source.
        </p>

        {/* Summary */}
        <div className="mt-6 max-w-md mx-auto text-left bg-slate-50 rounded-xl border border-slate-200 p-4">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Connection Summary</h4>
          <div className="space-y-2">
            <SummaryRow label="Source Type" value={c.name} icon={c.icon} />
            <SummaryRow label="Display Name" value={displayName || `${c.name} Connection`} />
            <SummaryRow label="Auth Method" value={authMethod?.name || 'Default'} />
            <SummaryRow label="Max Rows" value={`${c.maxRowsPerQuery.toLocaleString()} per query`} />
            <SummaryRow label="Live Query" value={c.supportsLiveQuery ? 'Yes' : 'No'} />
          </div>
        </div>
      </div>
    );
  }
}

// ════════════════════════════════════════════════════════════════
// REUSABLE SUB-COMPONENTS
// ════════════════════════════════════════════════════════════════

function CopilotMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-4">
      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
        <Sparkles className="w-3.5 h-3.5 text-white" />
      </div>
      <p className="text-sm text-slate-700 leading-relaxed">{children}</p>
    </div>
  );
}

function RiskCard({ risk }: { risk: RiskItem }) {
  const severityColors = {
    low: 'bg-blue-50 border-blue-100 text-blue-600',
    medium: 'bg-amber-50 border-amber-100 text-amber-600',
    high: 'bg-red-50 border-red-100 text-red-600',
  };

  return (
    <div className={`p-3 rounded-lg border ${severityColors[risk.severity]}`}>
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-3.5 h-3.5" />
        <span className="text-xs font-bold">{risk.title}</span>
        <span className="text-[9px] uppercase font-bold ml-auto opacity-60">{risk.severity}</span>
      </div>
      <p className="text-[10px] mt-1 opacity-80">{risk.description}</p>
      {risk.mitigation && (
        <p className="text-[10px] mt-1 font-medium">
          💡 {risk.mitigation}
        </p>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3 text-center">
      <div className="text-lg font-bold text-slate-900">{value}</div>
      <div className="text-[10px] text-slate-500 mt-0.5">{label}</div>
    </div>
  );
}

function SummaryRow({ label, value, icon }: { label: string; value: string; icon?: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-800 flex items-center gap-1">
        {icon && <span>{icon}</span>}
        {value}
      </span>
    </div>
  );
}

function CredentialField({
  field,
  value,
  onChange,
  showPassword,
  onTogglePassword,
}: {
  field: AuthField;
  value: any;
  onChange: (v: any) => void;
  showPassword?: boolean;
  onTogglePassword: () => void;
}) {
  const isSecret = field.type === 'password';

  return (
    <div>
      <label className="text-xs font-bold text-slate-600 block mb-1">
        {field.label}
        {field.required && <span className="text-red-400 ml-0.5">*</span>}
        {field.envVar && (
          <span className="text-[9px] text-slate-400 ml-2 font-normal">
            (or env: {field.envVar})
          </span>
        )}
      </label>

      {field.type === 'textarea' ? (
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={field.placeholder}
          rows={4}
          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      ) : field.type === 'select' ? (
        <select
          value={value}
          onChange={e => onChange(e.target.value)}
          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Select...</option>
          {field.options?.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      ) : field.type === 'toggle' ? (
        <button
          onClick={() => onChange(!value)}
          className={`relative w-10 h-5 rounded-full transition-colors ${
            value ? 'bg-blue-500' : 'bg-slate-300'
          }`}
        >
          <div
            className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
              value ? 'translate-x-5' : 'translate-x-0.5'
            }`}
          />
        </button>
      ) : (
        <div className="relative">
          <input
            type={isSecret && !showPassword ? 'password' : 'text'}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={field.placeholder}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10"
          />
          {isSecret && (
            <button
              type="button"
              onClick={onTogglePassword}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          )}
        </div>
      )}

      {field.helpText && (
        <p className="text-[10px] text-slate-400 mt-1">{field.helpText}</p>
      )}
    </div>
  );
}

