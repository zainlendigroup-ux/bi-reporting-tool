'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Settings, 
  ChevronRight, 
  Database, 
  ArrowLeft, 
  CheckCircle2, 
  Network,
  Plus,
  X,
  Info,
  ChevronDown,
  GripVertical,
  Zap,
  Link2,
  Search
} from 'lucide-react';
import { useToast } from '@/components/Toast';

// Virtual Join type for DMO relationships
interface VirtualJoinConfig {
  id: string;
  name: string;
  targetObject: string;
  localKey: string;
  foreignKey: string;
  joinType: 'LEFT' | 'INNER';
  parentId?: string;
  children?: VirtualJoinConfig[];
}

export default function NewReportTypePage() {
  const { showToast } = useToast();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form State
  const [typeName, setTypeName] = useState('');
  const [typeDescription, setDescription] = useState('');
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [baseObject, setBaseObject] = useState('');
  const [selectedJoins, setSelectedJoins] = useState<any[]>([]);
  const [virtualJoins, setVirtualJoins] = useState<VirtualJoinConfig[]>([]);

  // Virtual Join Modal State
  const [showVirtualModal, setShowVirtualModal] = useState(false);
  const [vjParentId, setVjParentId] = useState<string | null>(null);
  const [vjName, setVjName] = useState('');
  const [vjTargetObject, setVjTargetObject] = useState('');
  const [vjLocalKey, setVjLocalKey] = useState('Id');
  const [vjForeignKey, setVjForeignKey] = useState('');
  const [vjJoinType, setVjJoinType] = useState<'LEFT' | 'INNER'>('LEFT');
  const [vjTargetFields, setVjTargetFields] = useState<any[]>([]);
  
  // Search state for dropdowns
  const [localKeySearch, setLocalKeySearch] = useState('');
  const [foreignKeySearch, setForeignKeySearch] = useState('');
  const [dmoObjectSearch, setDmoObjectSearch] = useState('');
  const [showLocalKeyDropdown, setShowLocalKeyDropdown] = useState(false);
  const [showForeignKeyDropdown, setShowForeignKeyDropdown] = useState(false);
  const [showDmoDropdown, setShowDmoDropdown] = useState(false);
  
  // Refs for click-outside handling
  const dmoDropdownRef = useRef<HTMLDivElement>(null);
  const localKeyDropdownRef = useRef<HTMLDivElement>(null);
  const foreignKeyDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dmoDropdownRef.current && !dmoDropdownRef.current.contains(event.target as Node)) {
        setShowDmoDropdown(false);
      }
      if (localKeyDropdownRef.current && !localKeyDropdownRef.current.contains(event.target as Node)) {
        setShowLocalKeyDropdown(false);
      }
      if (foreignKeyDropdownRef.current && !foreignKeyDropdownRef.current.contains(event.target as Node)) {
        setShowForeignKeyDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Metadata State
  const [sources, setSources] = useState<any[]>([]);
  const [objects, setObjects] = useState<any[]>([]);
  const [objectMetadata, setObjectMetadata] = useState<any>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [dmoObjects, setDmoObjects] = useState<any[]>([]);

  useEffect(() => {
    async function init() {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const idToEdit = urlParams.get('editId');

        const res = await fetch('/api/data-sources');
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setSources(data);
          
          if (idToEdit) {
            setEditId(idToEdit);
            const typeRes = await fetch('/api/report-types');
            const types = await typeRes.json();
            const toEdit = types.find((t: any) => t.id === idToEdit);
            if (toEdit) {
              setTypeName(toEdit.name);
              setDescription(toEdit.description || '');
              setSelectedSourceId(toEdit.datasource_id);
              setBaseObject(toEdit.base_object);
              setSelectedJoins(toEdit.config.joins || []);
              setVirtualJoins(toEdit.config.virtualJoins || []);
              
              // Load metadata for base object
              const metaRes = await fetch(`/api/metadata?sourceId=${toEdit.datasource_id}&object=${toEdit.base_object}`);
              const meta = await metaRes.json();
              setObjectMetadata(meta);
              setStep(2);
            }
          } else {
            setSelectedSourceId(data[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to load sources', err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  // Fetch objects when source changes
  useEffect(() => {
    if (!selectedSourceId) return;
    async function fetchObjects() {
      try {
        const res = await fetch(`/api/metadata?sourceId=${selectedSourceId}`);
        const data = await res.json();
        const allObjects = Array.isArray(data) ? data : [];
        
        // Separate CRM objects from DMO (Data Cloud) objects
        const crmObjects = allObjects.filter((obj: any) => !obj.name.endsWith('__dlm'));
        const dmoObjs = allObjects.filter((obj: any) => obj.name.endsWith('__dlm'));
        
        setObjects(crmObjects);
        setDmoObjects(dmoObjs);
      } catch (err) {
        showToast('Failed to fetch Salesforce objects', 'error');
      }
    }
    fetchObjects();
  }, [selectedSourceId]);

  const handleNext = async () => {
    if (!typeName || !baseObject) {
      showToast('Please fill in all required fields', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/metadata?sourceId=${selectedSourceId}&object=${baseObject}`);
      const meta = await res.json();
      setObjectMetadata(meta);
      setStep(2);
    } catch (err) {
      showToast('Failed to load object relationships', 'error');
    } finally {
      setLoading(false);
    }
  };

  const saveReportType = async () => {
    setIsSaving(true);
    try {
      const method = editId ? 'PATCH' : 'POST';
      const res = await fetch('/api/report-types', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editId,
          name: typeName,
          description: typeDescription,
          datasourceId: selectedSourceId,
          baseObject: baseObject,
          config: { 
            joins: selectedJoins,
            virtualJoins: virtualJoins  // Include virtual joins
          }
        }),
      });
      if (res.ok) {
        showToast('Report type saved successfully', 'success');
        router.push('/report-types');
      } else {
        throw new Error('Failed to save');
      }
    } catch (err) {
      showToast('Error saving report type', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Fetch fields for virtual join target object
  const fetchVjTargetFields = async (objectName: string) => {
    if (!objectName) {
      setVjTargetFields([]);
      return;
    }
    try {
      const res = await fetch(`/api/metadata?sourceId=${selectedSourceId}&object=${objectName}`);
      const data = await res.json();
      setVjTargetFields(data.fields || []);
    } catch (err) {
      console.error('Failed to fetch DMO fields', err);
      setVjTargetFields([]);
    }
  };

  // Add virtual join
  const addVirtualJoin = () => {
    if (!vjName || !vjTargetObject || !vjLocalKey || !vjForeignKey) {
      showToast('Please fill in all required fields', 'error');
      return;
    }

    const newVj: VirtualJoinConfig = {
      id: `vj_${Date.now()}`,
      name: vjName,
      targetObject: vjTargetObject,
      localKey: vjLocalKey,
      foreignKey: vjForeignKey,
      joinType: vjJoinType,
      parentId: vjParentId || undefined,
      children: []
    };

    if (vjParentId) {
      // Add as child of existing virtual join
      setVirtualJoins(prev => {
        const addChild = (joins: VirtualJoinConfig[]): VirtualJoinConfig[] => {
          return joins.map(vj => {
            if (vj.id === vjParentId) {
              return { ...vj, children: [...(vj.children || []), newVj] };
            }
            if (vj.children?.length) {
              return { ...vj, children: addChild(vj.children) };
            }
            return vj;
          });
        };
        return addChild(prev);
      });
    } else {
      // Add as top-level virtual join
      setVirtualJoins(prev => [...prev, newVj]);
    }

    // Reset modal
    setShowVirtualModal(false);
    setVjParentId(null);
    setVjName('');
    setVjTargetObject('');
    setVjLocalKey('Id');
    setVjForeignKey('');
    setVjJoinType('LEFT');
    setVjTargetFields([]);
    // Reset search states
    setLocalKeySearch('');
    setForeignKeySearch('');
    setDmoObjectSearch('');
    setShowLocalKeyDropdown(false);
    setShowForeignKeyDropdown(false);
    setShowDmoDropdown(false);
    
    showToast('Virtual relationship added', 'success');
  };

  // Remove virtual join
  const removeVirtualJoin = (joinId: string) => {
    const removeFromList = (joins: VirtualJoinConfig[]): VirtualJoinConfig[] => {
      return joins.filter(vj => {
        if (vj.id === joinId) return false;
        if (vj.children?.length) {
          vj.children = removeFromList(vj.children);
        }
        return true;
      });
    };
    setVirtualJoins(prev => removeFromList(prev));
  };

  // Get available parent objects for virtual join (base object + existing virtual joins)
  const getVirtualJoinParents = () => {
    const parents: { id: string | null; name: string; object: string }[] = [
      { id: null, name: baseObject, object: baseObject }
    ];
    
    const addVjParents = (joins: VirtualJoinConfig[], prefix = '') => {
      joins.forEach(vj => {
        parents.push({ 
          id: vj.id, 
          name: prefix ? `${prefix} → ${vj.name}` : vj.name, 
          object: vj.targetObject 
        });
        if (vj.children?.length) {
          addVjParents(vj.children, vj.name);
        }
      });
    };
    
    addVjParents(virtualJoins);
    return parents;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Salesforce-Style Header */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-[1200px] mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-600 rounded-xl shadow-lg shadow-blue-200">
                <Settings className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-blue-600 uppercase tracking-widest">
                  Setup
                </div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {editId ? 'Edit Custom Report Type' : 'New Custom Report Type'}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => router.back()}
                className="px-5 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50 border border-slate-200 rounded-lg transition-all"
              >
                Cancel
              </button>
              {step === 1 ? (
                <button 
                  onClick={handleNext}
                  className="px-6 py-2 bg-blue-600 text-white text-sm font-bold rounded-lg hover:bg-blue-700 transition-all shadow-md shadow-blue-200"
                >
                  Next
                </button>
              ) : (
                <button 
                  onClick={saveReportType}
                  disabled={isSaving}
                  className="px-6 py-2 bg-blue-600 text-white text-sm font-bold rounded-lg hover:bg-blue-700 transition-all shadow-md shadow-blue-200"
                >
                  {isSaving ? 'Saving...' : 'Save'}
                </button>
              )}
            </div>
          </div>

          {/* Progress Stepper */}
          <div className="mt-8 flex items-center gap-4">
            <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all ${step === 1 ? 'bg-blue-600 text-white shadow-md' : 'bg-emerald-100 text-emerald-700'}`}>
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">1</span>
              Define Report Type
            </div>
            <div className="h-px w-12 bg-slate-200"></div>
            <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all ${step === 2 ? 'bg-blue-600 text-white shadow-md' : 'bg-slate-100 text-slate-400'}`}>
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">2</span>
              Create Relationship Mapping
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-[1200px] mx-auto px-6 py-10">
        {step === 1 ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50">
              <h2 className="text-lg font-bold text-slate-800">Report Type Information</h2>
              <p className="text-sm text-slate-500">Enter the basic details for your custom data model.</p>
            </div>
            <div className="p-8 space-y-8 max-w-2xl">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Report Type Label</label>
                <input 
                  type="text" 
                  value={typeName}
                  onChange={e => setTypeName(e.target.value)}
                  placeholder="e.g. Accounts with Cases"
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Description</label>
                <textarea 
                  rows={3}
                  value={typeDescription}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="What is this report type used for?"
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Data Source</label>
                  <select 
                    value={selectedSourceId}
                    onChange={e => setSelectedSourceId(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                  >
                    {sources.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Primary Object</label>
                  <select 
                    value={baseObject}
                    onChange={e => setBaseObject(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                  >
                    <option value="">Select Object...</option>
                    {objects.map(obj => <option key={obj.name} value={obj.name}>{obj.label} ({obj.name})</option>)}
                  </select>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Selected Relationships Summary */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Define Object Relationships</h2>
                  <p className="text-sm text-slate-500">Map how {baseObject} relates to other Salesforce objects.</p>
                </div>
                <button 
                  onClick={() => setStep(1)}
                  className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1"
                >
                  <ArrowLeft className="w-3 h-3" /> Back to Step 1
                </button>
              </div>
              
              <div className="p-6">
                {/* Visual Relationship Tree */}
                <div className="flex items-start gap-8">
                  {/* Base Object */}
                  <div className="flex-shrink-0">
                    <div className="w-48 bg-blue-600 text-white p-4 rounded-xl shadow-lg text-center">
                      <div className="text-[10px] uppercase opacity-70 mb-1 tracking-widest">Primary Object</div>
                      <div className="font-bold">{baseObject}</div>
                    </div>
                  </div>

                  {/* Selected Joins */}
                  <div className="flex-1">
                    {selectedJoins.length === 0 ? (
                      <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center">
                        <p className="text-sm text-slate-400">No relationships added yet.</p>
                        <p className="text-xs text-slate-400 mt-1">Select from the options below.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {selectedJoins.map((join, idx) => (
                          <div 
                            key={idx} 
                            className={`flex items-center justify-between p-4 rounded-xl border-2 ${
                              join.isChild 
                                ? 'bg-emerald-50 border-emerald-200' 
                                : 'bg-purple-50 border-purple-200'
                            }`}
                          >
                            <div className="flex items-center gap-4">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                                join.isChild ? 'bg-emerald-500' : 'bg-purple-500'
                              } text-white`}>
                                {join.isChild ? '↓' : '↑'}
                              </div>
                              <div>
                                <div className="text-sm font-bold text-slate-800">{join.relatedObject}</div>
                                <div className={`text-[10px] font-bold uppercase tracking-tight ${
                                  join.isChild ? 'text-emerald-600' : 'text-purple-600'
                                }`}>
                                  {join.isChild ? 'Child Relationship' : 'Parent Lookup'} • {join.relationshipName}
                                </div>
                              </div>
                            </div>
                            <button onClick={() => setSelectedJoins(selectedJoins.filter((_, i) => i !== idx))}>
                              <X className="w-4 h-4 text-slate-400 hover:text-red-500" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Parent Lookups Section */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-purple-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center text-white font-bold">↑</div>
                  <div>
                    <h3 className="text-sm font-bold text-purple-900">Parent Lookups</h3>
                    <p className="text-xs text-purple-600">{baseObject} → Parent Object (e.g., Case → Account)</p>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-2 ml-11">
                  Use these to include fields from objects that {baseObject} looks up to. SOQL uses <code className="bg-purple-100 px-1 rounded">Parent__r.FieldName</code> syntax.
                </p>
              </div>
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-64 overflow-y-auto">
                {objectMetadata?.fields?.filter((f: any) => f.type === 'reference' && f.relationshipName).map((field: any) => (
                  <button
                    key={field.name}
                    onClick={() => {
                      const newJoin = {
                        relationshipName: field.relationshipName,
                        relatedObject: field.referenceTo?.[0] || field.relationshipName,
                        childObject: field.referenceTo?.[0] || field.relationshipName,
                        name: field.relationshipName,
                        isChild: false // Parent lookup
                      };
                      if (!selectedJoins.find(j => j.relationshipName === field.relationshipName)) {
                        setSelectedJoins([...selectedJoins, newJoin]);
                      }
                    }}
                    disabled={selectedJoins.some(j => j.relationshipName === field.relationshipName)}
                    className={`p-3 border rounded-lg text-left transition-all ${
                      selectedJoins.some(j => j.relationshipName === field.relationshipName)
                        ? 'bg-purple-100 border-purple-300 opacity-50'
                        : 'bg-white border-slate-200 hover:border-purple-400 hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[9px] font-bold text-purple-500 uppercase tracking-widest">Lookup</span>
                      <Plus className="w-3 h-3 text-slate-300" />
                    </div>
                    <div className="text-xs font-bold text-slate-800">{field.label}</div>
                    <div className="text-[10px] text-slate-500">{field.relationshipName} → {field.referenceTo?.[0]}</div>
                  </button>
                ))}
                {(!objectMetadata?.fields?.some((f: any) => f.type === 'reference' && f.relationshipName)) && (
                  <div className="col-span-full text-center py-4 text-xs text-slate-400">No lookup fields found on {baseObject}</div>
                )}
              </div>
            </div>

            {/* Child Relationships Section */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-emerald-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center text-white font-bold">↓</div>
                  <div>
                    <h3 className="text-sm font-bold text-emerald-900">Child Relationships</h3>
                    <p className="text-xs text-emerald-600">Child Object → {baseObject} (e.g., Cases → Account)</p>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-2 ml-11">
                  Use these to include records from objects that look up to {baseObject}. SOQL uses <code className="bg-emerald-100 px-1 rounded">(SELECT ... FROM ChildRel)</code> subquery syntax.
                </p>
              </div>
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-64 overflow-y-auto">
                {objectMetadata?.relationships?.filter((r: any) => r.name).map((rel: any) => (
                  <button
                    key={rel.name}
                    onClick={() => {
                      const newJoin = {
                        relationshipName: rel.name,
                        relatedObject: rel.childObject,
                        childObject: rel.childObject,
                        name: rel.name,
                        isChild: true // Child relationship
                      };
                      if (!selectedJoins.find(j => j.relationshipName === rel.name)) {
                        setSelectedJoins([...selectedJoins, newJoin]);
                      }
                    }}
                    disabled={selectedJoins.some(j => j.relationshipName === rel.name)}
                    className={`p-3 border rounded-lg text-left transition-all ${
                      selectedJoins.some(j => j.relationshipName === rel.name)
                        ? 'bg-emerald-100 border-emerald-300 opacity-50'
                        : 'bg-white border-slate-200 hover:border-emerald-400 hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[9px] font-bold text-emerald-500 uppercase tracking-widest">Child</span>
                      <Plus className="w-3 h-3 text-slate-300" />
                    </div>
                    <div className="text-xs font-bold text-slate-800">{rel.childObject}</div>
                    <div className="text-[10px] text-slate-500">via {rel.name}</div>
                  </button>
                ))}
                {(!objectMetadata?.relationships?.some((r: any) => r.name)) && (
                  <div className="col-span-full text-center py-4 text-xs text-slate-400">No child relationships found for {baseObject}</div>
                )}
              </div>
            </div>

            {/* Virtual Relationships Section (Data Cloud / DMO) */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-amber-50/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-amber-500 rounded-full flex items-center justify-center text-white">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-amber-900">Virtual Relationships (Data Cloud)</h3>
                      <p className="text-xs text-amber-600">Connect to DMO objects that don't have native Salesforce relationships</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setVjParentId(null);
                      setShowVirtualModal(true);
                    }}
                    className="px-3 py-1.5 bg-amber-500 text-white text-xs font-bold rounded-lg hover:bg-amber-600 transition-all flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Virtual Join
                  </button>
                </div>
                <p className="text-xs text-slate-500 mt-2 ml-11">
                  Define custom join conditions to link CRM objects with Data Cloud (DMO) objects. Queries are executed separately and merged by the application.
                </p>
              </div>
              
              <div className="p-4">
                {virtualJoins.length === 0 ? (
                  <div className="border-2 border-dashed border-amber-200 rounded-xl p-8 text-center">
                    <Zap className="w-8 h-8 text-amber-300 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">No virtual relationships defined.</p>
                    <p className="text-xs text-slate-400 mt-1">Click "Add Virtual Join" to connect to DMO objects.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Render virtual joins recursively */}
                    {virtualJoins.map((vj) => (
                      <VirtualJoinCard 
                        key={vj.id} 
                        join={vj} 
                        level={0}
                        onRemove={removeVirtualJoin}
                        onAddChild={(parentId) => {
                          setVjParentId(parentId);
                          setShowVirtualModal(true);
                        }}
                      />
                    ))}
                  </div>
                )}

                {/* DMO Objects Available */}
                {dmoObjects.length > 0 && virtualJoins.length === 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Available Data Cloud Objects</p>
                    <div className="flex flex-wrap gap-2">
                      {dmoObjects.slice(0, 10).map((obj: any) => (
                        <span key={obj.name} className="px-2 py-1 bg-amber-50 text-amber-700 text-[10px] font-medium rounded border border-amber-200">
                          {obj.name}
                        </span>
                      ))}
                      {dmoObjects.length > 10 && (
                        <span className="px-2 py-1 bg-slate-50 text-slate-500 text-[10px] font-medium rounded">
                          +{dmoObjects.length - 10} more
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Virtual Join Modal */}
      {showVirtualModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
            <div className="p-6 border-b border-slate-100 bg-amber-50/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center text-white">
                  <Link2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Add Virtual Relationship</h3>
                  <p className="text-xs text-slate-500">Define a custom join to a Data Cloud object</p>
                </div>
              </div>
              <button onClick={() => setShowVirtualModal(false)} className="p-2 hover:bg-slate-100 rounded-lg">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Display Name */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Display Name</label>
                <input 
                  type="text"
                  value={vjName}
                  onChange={e => setVjName(e.target.value)}
                  placeholder="e.g., FieldTracker"
                  className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                />
                <p className="text-[10px] text-slate-400">This name will be used as a prefix for fields in reports.</p>
              </div>

              {/* Parent Object (if nested) */}
              {vjParentId && (
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Parent Join</p>
                  <p className="text-sm font-medium text-slate-700">
                    {getVirtualJoinParents().find(p => p.id === vjParentId)?.name}
                  </p>
                </div>
              )}

              {/* Target Object (DMO) - Searchable */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Target Object (DMO)</label>
                <div className="relative" ref={dmoDropdownRef}>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={vjTargetObject ? (dmoObjects.find((o: any) => o.name === vjTargetObject)?.label || vjTargetObject) : dmoObjectSearch}
                      onChange={e => {
                        setDmoObjectSearch(e.target.value);
                        setVjTargetObject('');
                        setShowDmoDropdown(true);
                      }}
                      onFocus={() => setShowDmoDropdown(true)}
                      placeholder="Search DMO objects..."
                      className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                    {vjTargetObject && (
                      <button 
                        onClick={() => { setVjTargetObject(''); setDmoObjectSearch(''); setVjTargetFields([]); }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {showDmoDropdown && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                      {dmoObjects
                        .filter((obj: any) => 
                          !dmoObjectSearch || 
                          obj.name.toLowerCase().includes(dmoObjectSearch.toLowerCase()) ||
                          (obj.label && obj.label.toLowerCase().includes(dmoObjectSearch.toLowerCase()))
                        )
                        .slice(0, 50)
                        .map((obj: any) => (
                          <button
                            key={obj.name}
                            onClick={() => {
                              setVjTargetObject(obj.name);
                              setDmoObjectSearch('');
                              setShowDmoDropdown(false);
                              fetchVjTargetFields(obj.name);
                            }}
                            className="w-full px-4 py-2 text-left text-sm hover:bg-amber-50 flex items-center justify-between"
                          >
                            <span>{obj.label || obj.name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{obj.name}</span>
                          </button>
                        ))}
                      {dmoObjects.filter((obj: any) => 
                        !dmoObjectSearch || 
                        obj.name.toLowerCase().includes(dmoObjectSearch.toLowerCase()) ||
                        (obj.label && obj.label.toLowerCase().includes(dmoObjectSearch.toLowerCase()))
                      ).length === 0 && (
                        <div className="px-4 py-3 text-sm text-slate-400 text-center">No objects found</div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Join Condition - Searchable */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Join Condition</label>
                <div className="flex items-center gap-3">
                  {/* Local Key (Source Object Field) - Searchable */}
                  <div className="flex-1 relative" ref={localKeyDropdownRef}>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
                      <input
                        type="text"
                        value={vjLocalKey === 'Id' ? 'Id' : (objectMetadata?.fields?.find((f: any) => f.name === vjLocalKey)?.label || vjLocalKey) || localKeySearch}
                        onChange={e => {
                          setLocalKeySearch(e.target.value);
                          if (e.target.value !== 'Id') setVjLocalKey('');
                          setShowLocalKeyDropdown(true);
                        }}
                        onFocus={() => setShowLocalKeyDropdown(true)}
                        placeholder="Search fields..."
                        className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500 outline-none"
                      />
                    </div>
                    {showLocalKeyDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                        <button
                          onClick={() => { setVjLocalKey('Id'); setLocalKeySearch(''); setShowLocalKeyDropdown(false); }}
                          className={`w-full px-3 py-2 text-left text-sm hover:bg-amber-50 ${vjLocalKey === 'Id' ? 'bg-amber-50' : ''}`}
                        >
                          <span className="font-medium">Id</span>
                          <span className="text-[10px] text-slate-400 ml-2">(Primary Key)</span>
                        </button>
                        {objectMetadata?.fields
                          ?.filter((f: any) => ['id', 'string', 'reference'].includes(f.type))
                          .filter((f: any) => 
                            !localKeySearch || 
                            f.name.toLowerCase().includes(localKeySearch.toLowerCase()) ||
                            f.label.toLowerCase().includes(localKeySearch.toLowerCase())
                          )
                          .slice(0, 30)
                          .map((f: any) => (
                            <button
                              key={f.name}
                              onClick={() => { setVjLocalKey(f.name); setLocalKeySearch(''); setShowLocalKeyDropdown(false); }}
                              className={`w-full px-3 py-2 text-left text-sm hover:bg-amber-50 ${vjLocalKey === f.name ? 'bg-amber-50' : ''}`}
                            >
                              <span>{f.label}</span>
                              <span className="text-[10px] text-slate-400 ml-2 font-mono">{f.name}</span>
                            </button>
                          ))}
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 mt-1">{vjParentId ? 'Parent' : baseObject} field</p>
                  </div>

                  <div className="text-lg font-bold text-slate-400">=</div>

                  {/* Foreign Key (DMO Field) - Searchable */}
                  <div className="flex-1 relative" ref={foreignKeyDropdownRef}>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
                      <input
                        type="text"
                        value={vjForeignKey ? (vjTargetFields.find((f: any) => f.name === vjForeignKey)?.label || vjForeignKey) : foreignKeySearch}
                        onChange={e => {
                          setForeignKeySearch(e.target.value);
                          setVjForeignKey('');
                          setShowForeignKeyDropdown(true);
                        }}
                        onFocus={() => setShowForeignKeyDropdown(true)}
                        placeholder={vjTargetFields.length === 0 ? 'Select DMO first...' : 'Search fields...'}
                        disabled={vjTargetFields.length === 0}
                        className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500 outline-none disabled:bg-slate-50 disabled:text-slate-400"
                      />
                    </div>
                    {showForeignKeyDropdown && vjTargetFields.length > 0 && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                        {vjTargetFields
                          .filter((f: any) => 
                            !foreignKeySearch || 
                            f.name.toLowerCase().includes(foreignKeySearch.toLowerCase()) ||
                            f.label.toLowerCase().includes(foreignKeySearch.toLowerCase())
                          )
                          .slice(0, 30)
                          .map((f: any) => (
                            <button
                              key={f.name}
                              onClick={() => { setVjForeignKey(f.name); setForeignKeySearch(''); setShowForeignKeyDropdown(false); }}
                              className={`w-full px-3 py-2 text-left text-sm hover:bg-amber-50 ${vjForeignKey === f.name ? 'bg-amber-50' : ''}`}
                            >
                              <span>{f.label}</span>
                              <span className="text-[10px] text-slate-400 ml-2 font-mono">{f.name}</span>
                            </button>
                          ))}
                        {vjTargetFields.filter((f: any) => 
                          !foreignKeySearch || 
                          f.name.toLowerCase().includes(foreignKeySearch.toLowerCase()) ||
                          f.label.toLowerCase().includes(foreignKeySearch.toLowerCase())
                        ).length === 0 && (
                          <div className="px-3 py-2 text-sm text-slate-400 text-center">No fields found</div>
                        )}
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 mt-1">{vjTargetObject || 'DMO'} field</p>
                  </div>
                </div>
              </div>

              {/* Join Type */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Join Type</label>
                <div className="flex gap-3">
                  <button
                    onClick={() => setVjJoinType('LEFT')}
                    className={`flex-1 p-3 rounded-lg border-2 text-left transition-all ${
                      vjJoinType === 'LEFT' 
                        ? 'border-amber-500 bg-amber-50' 
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-800">LEFT JOIN</div>
                    <p className="text-[10px] text-slate-500 mt-1">Include all parent records, even without matches</p>
                  </button>
                  <button
                    onClick={() => setVjJoinType('INNER')}
                    className={`flex-1 p-3 rounded-lg border-2 text-left transition-all ${
                      vjJoinType === 'INNER' 
                        ? 'border-amber-500 bg-amber-50' 
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-800">INNER JOIN</div>
                    <p className="text-[10px] text-slate-500 mt-1">Only include records with matches</p>
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-end gap-3">
              <button 
                onClick={() => setShowVirtualModal(false)}
                className="px-5 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={addVirtualJoin}
                disabled={!vjName || !vjTargetObject || !vjForeignKey}
                className="px-5 py-2 bg-amber-500 text-white text-sm font-bold rounded-lg hover:bg-amber-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Add Relationship
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Virtual Join Card Component (for recursive rendering)
function VirtualJoinCard({ 
  join, 
  level, 
  onRemove, 
  onAddChild 
}: { 
  join: VirtualJoinConfig; 
  level: number; 
  onRemove: (id: string) => void;
  onAddChild: (parentId: string) => void;
}) {
  return (
    <div className={`${level > 0 ? 'ml-8 border-l-2 border-amber-200 pl-4' : ''}`}>
      <div className="flex items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-xl">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 bg-amber-500 rounded-full flex items-center justify-center text-white">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-800">{join.name}</div>
            <div className="text-[10px] text-amber-600 font-bold uppercase tracking-tight">
              {join.targetObject} • {join.joinType} JOIN
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              {join.localKey} = {join.foreignKey}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => onAddChild(join.id)}
            className="p-1.5 text-amber-600 hover:bg-amber-100 rounded-lg transition-all"
            title="Add nested relationship"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button 
            onClick={() => onRemove(join.id)}
            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      {/* Render children recursively */}
      {join.children && join.children.length > 0 && (
        <div className="mt-3 space-y-3">
          {join.children.map(child => (
            <VirtualJoinCard 
              key={child.id}
              join={child}
              level={level + 1}
              onRemove={onRemove}
              onAddChild={onAddChild}
            />
          ))}
        </div>
      )}
    </div>
  );
}
