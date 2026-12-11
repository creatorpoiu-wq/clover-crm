'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Trash2,
  Code,
  Copy,
  Check,
  X,
  GripVertical,
  Settings,
  Type,
  AlignLeft,
  ChevronDown,
  Hash,
  CheckSquare,
  CircleDot,
  User,
  Mail,
  Phone,
  Calendar,
  Clock,
  MapPin,
  Link2,
  AlertTriangle,
  RefreshCw,
  Inbox,
  Users,
  Zap,
  Sparkles,
  ExternalLink,
  ChevronLeft,
} from 'lucide-react';
import {
  FORM_STARTER_TEMPLATES,
  PHOTOGRAPHY_FIELD_PRESETS,
  buildEmbedSnippet,
  type BuilderFormField,
  type DashboardFormSummary,
  type PhotographyFieldPreset,
} from '@/lib/form-templates';
import FormsSkeletonGrid from '@/components/forms/FormsSkeletonGrid';
import FormDirectoryCard from '@/components/forms/FormDirectoryCard';
import PostSubmissionRoutingCard from '@/components/forms/PostSubmissionRoutingCard';

type FormField = BuilderFormField;
type Form = DashboardFormSummary;

const FIELD_TYPES = [
  { type: 'text', label: 'Single Line Text', icon: Type },
  { type: 'textarea', label: 'Paragraph Text', icon: AlignLeft },
  { type: 'select', label: 'Drop Down', icon: ChevronDown },
  { type: 'number', label: 'Number', icon: Hash },
  { type: 'checkbox', label: 'Checkboxes', icon: CheckSquare },
  { type: 'radio', label: 'Radio Buttons', icon: CircleDot },
  { type: 'name', label: 'Name', icon: User },
  { type: 'email', label: 'Email', icon: Mail },
  { type: 'phone', label: 'Phone', icon: Phone },
  { type: 'date', label: 'Date', icon: Calendar },
  { type: 'time', label: 'Time', icon: Clock },
  { type: 'address', label: 'Address', icon: MapPin },
  { type: 'website', label: 'Website', icon: Link2 },
];

const FETCH_TIMEOUT_MS = 12000;

export default function FormsDashboard() {
  const [forms, setForms] = useState<Form[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'edit'>('list');
  const [editingForm, setEditingForm] = useState<Partial<Form> | null>(null);
  const [loadingFormId, setLoadingFormId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedDirectModal, setCopiedDirectModal] = useState(false);
  const [embedModalOpen, setEmbedModalOpen] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Builder UI State
  const [activeTab, setActiveTab] = useState<'add' | 'settings' | 'form'>('add');
  const [selectedFieldIdx, setSelectedFieldIdx] = useState<number | null>(null);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  const [customDomain, setCustomDomain] = useState('');

  const baseOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://clover-crm.vercel.app';
  const hostUrl = customDomain
    ? customDomain.startsWith('http')
      ? customDomain
      : `https://${customDomain}`
    : baseOrigin;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const fetchForms = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const [fRes, sRes] = await Promise.all([
        fetch('/api/forms', { signal: controller.signal }),
        fetch('/api/settings', { signal: controller.signal }).catch(() => null),
      ]);

      if (!fRes.ok) {
        throw new Error(`Could not load forms (HTTP ${fRes.status}).`);
      }

      const data = await fRes.json();
      if (!data.success) {
        throw new Error(data.error || 'Failed to load forms.');
      }
      setForms(data.forms || []);

      if (sRes && sRes.ok) {
        const sData = await sRes.json().catch(() => null);
        if (sData?.success && sData.config?.customDomain) {
          setCustomDomain(sData.config.customDomain);
        }
      }
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        setFetchError('Loading forms took longer than expected. Please retry.');
      } else {
        setFetchError(e?.message || 'Unable to load forms right now.');
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchForms();
  }, [fetchForms]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEmbedModalOpen(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const startNewFormFromTemplate = (templateId?: string) => {
    const template =
      FORM_STARTER_TEMPLATES.find((t) => t.id === templateId) || FORM_STARTER_TEMPLATES[0];
    setEditingForm(template.build());
    setView('edit');
    setActiveTab('add');
    setSelectedFieldIdx(null);
  };

  const loadFormToEdit = async (id: string) => {
    setLoadingFormId(id);
    try {
      const res = await fetch(`/api/forms/${id}`);
      const data = await res.json();
      if (data.success) {
        setEditingForm(data.form);
        setView('edit');
        setActiveTab('add');
        setSelectedFieldIdx(null);
      } else {
        showToast(data.error || 'Could not load form');
      }
    } catch (e) {
      console.error(e);
      showToast('Failed to open form editor');
    } finally {
      setLoadingFormId(null);
    }
  };

  const saveForm = async () => {
    if (!editingForm?.title?.trim()) return alert('Title is required');
    setSaving(true);
    try {
      const isNew = !editingForm.id;
      const url = isNew ? '/api/forms' : `/api/forms/${editingForm.id}`;
      const method = isNew ? 'POST' : 'PUT';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingForm),
      });
      const data = await res.json();
      if (data.success) {
        setView('list');
        showToast(isNew ? 'Form created' : 'Form saved');
        fetchForms();
      } else {
        alert(data.error || 'Failed to save');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const deleteForm = async (id: string) => {
    if (!confirm('Are you sure you want to delete this form? This will break any embedded iframes.')) {
      return;
    }
    try {
      await fetch(`/api/forms/${id}`, { method: 'DELETE' });
      showToast('Form deleted');
      fetchForms();
    } catch (e) {
      console.error(e);
    }
  };

  const handleCopyEmbed = (id: string) => {
    const code = buildEmbedSnippet(hostUrl, id);
    navigator.clipboard.writeText(code);
    setCopiedCode(id);
    showToast('Embed code copied');
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // ----------------------------------------------------
  // Form Builder Logic
  // ----------------------------------------------------

  const createField = (type: string): FormField => {
    const defaultLabel = FIELD_TYPES.find((f) => f.type === type)?.label || 'New Field';
    return {
      id: `field_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      type,
      label: defaultLabel,
      required: false,
      width: 'full',
      options: ['select', 'radio', 'checkbox'].includes(type)
        ? ['Option 1', 'Option 2']
        : undefined,
    };
  };

  const handleAddPhotographyPreset = (preset: PhotographyFieldPreset) => {
    if (!editingForm) return;
    const newField: FormField = {
      id: `${preset.key}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      type: preset.type,
      label: preset.label,
      description: preset.description,
      required: preset.required,
      width: preset.width,
      options: preset.options ? [...preset.options] : undefined,
    };
    const nextFields = [...(editingForm.fields || []), newField];
    setEditingForm({ ...editingForm, fields: nextFields });
    setSelectedFieldIdx(nextFields.length - 1);
    setActiveTab('settings');
  };

  const handleSidebarClickAdd = (type: string) => {
    if (!editingForm) return;
    const newField = createField(type);
    const nextFields = [...(editingForm.fields || []), newField];
    setEditingForm({ ...editingForm, fields: nextFields });
    setSelectedFieldIdx(nextFields.length - 1);
    setActiveTab('settings');
  };

  const updateSelectedField = (updates: Partial<FormField>) => {
    if (!editingForm || !editingForm.fields || selectedFieldIdx === null) return;
    const newFields = [...editingForm.fields];
    newFields[selectedFieldIdx] = { ...newFields[selectedFieldIdx], ...updates };
    setEditingForm({ ...editingForm, fields: newFields });
  };

  const removeField = (index: number) => {
    if (!editingForm || !editingForm.fields) return;
    const newFields = [...editingForm.fields];
    newFields.splice(index, 1);
    setEditingForm({ ...editingForm, fields: newFields });
    if (selectedFieldIdx === index) {
      setSelectedFieldIdx(null);
      setActiveTab('add');
    } else if (selectedFieldIdx !== null && selectedFieldIdx > index) {
      setSelectedFieldIdx(selectedFieldIdx - 1);
    }
  };

  // Drag and Drop implementation
  const handleDragStartSidebar = (e: React.DragEvent, type: string) => {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('text/plain', JSON.stringify({ action: 'add', type }));
  };

  const handleDragStartCanvas = (e: React.DragEvent, index: number) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({ action: 'move', index }));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDropCanvas = (e: React.DragEvent, dropIndex?: number) => {
    e.preventDefault();
    if (!editingForm) return;

    try {
      const data = JSON.parse(e.dataTransfer.getData('text/plain'));
      const newFields = [...(editingForm.fields || [])];

      if (data.action === 'add') {
        const newField = createField(data.type);
        if (dropIndex !== undefined) {
          newFields.splice(dropIndex, 0, newField);
          setSelectedFieldIdx(dropIndex);
        } else {
          newFields.push(newField);
          setSelectedFieldIdx(newFields.length - 1);
        }
        setEditingForm({ ...editingForm, fields: newFields });
        setActiveTab('settings');
      } else if (data.action === 'move') {
        if (data.index === dropIndex || dropIndex === undefined) return;
        const draggedItem = newFields[data.index];
        newFields.splice(data.index, 1);

        const adjustedDropIndex = dropIndex > data.index ? dropIndex - 1 : dropIndex;
        newFields.splice(adjustedDropIndex, 0, draggedItem);

        setEditingForm({ ...editingForm, fields: newFields });

        if (selectedFieldIdx === data.index) {
          setSelectedFieldIdx(adjustedDropIndex);
        }
      }
    } catch (err) {
      console.error('Drop error', err);
    }
    setDraggedIdx(null);
  };

  const totalSubmissions = forms.reduce((sum, f) => sum + (f.submission_count || 0), 0);

  return (
    <div
      className={`animate-fade-in overflow-x-clip ${
        view === 'edit' ? 'max-w-[1440px]' : 'max-w-[1200px]'
      } mx-auto`}
    >
      {/* LIST VIEW */}
      {view === 'list' && (
        <>
          {loading ? (
            <FormsSkeletonGrid />
          ) : fetchError ? (
            <div className="crm-card p-8 sm:p-12 text-center max-w-lg mx-auto my-8">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle size={22} />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900 mb-1">
                Unable to load forms
              </h2>
              <p className="text-sm text-slate-500 mb-5">{fetchError}</p>
              <button
                type="button"
                onClick={fetchForms}
                className="btn btn-primary inline-flex items-center gap-2"
              >
                <RefreshCw size={15} /> Retry
              </button>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200/80 text-[11px] font-bold uppercase tracking-wider text-teal-800 mb-2">
                    <Sparkles size={11} /> Lead Capture
                  </div>
                  <h1 className="page-title !mb-1">Forms</h1>
                  <p className="page-subtitle !mb-0">
                    Embed custom photography inquiry forms on your site and route submissions straight into Clover.
                    {forms.length > 0 && (
                      <span className="ml-1.5 font-semibold text-slate-600">
                        ({forms.length} {forms.length === 1 ? 'form' : 'forms'} • {totalSubmissions}{' '}
                        {totalSubmissions === 1 ? 'submission' : 'submissions'})
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/dashboard/hub"
                    className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
                  >
                    <Inbox size={14} /> Inbox &amp; Hub
                  </Link>
                  <Link
                    href="/dashboard/contacts"
                    className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
                  >
                    <Users size={14} /> Contacts
                  </Link>
                  <Link
                    href="/dashboard/automations"
                    className="btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5"
                  >
                    <Zap size={14} /> Automations
                  </Link>
                  <button
                    type="button"
                    onClick={() => startNewFormFromTemplate('wedding-inquiry')}
                    className="btn btn-primary !py-2 !px-3.5 text-xs inline-flex items-center gap-1.5"
                  >
                    <Plus size={15} /> New Form
                  </button>
                </div>
              </div>

              {/* Post-Submission Routing Summary */}
              <PostSubmissionRoutingCard />

              {/* Empty State OR Form Directory Grid */}
              {forms.length === 0 ? (
                <div className="crm-card p-6 sm:p-10 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200/80 text-teal-700 flex items-center justify-center mx-auto mb-4">
                    <Code size={26} />
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-1">
                    Launch your first lead capture form
                  </h2>
                  <p className="text-sm text-slate-500 max-w-lg mx-auto mb-6">
                    Start with a photography-ready template so event date, venue, service type, and coverage duration parse cleanly into your Inbox &amp; Hub.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl mx-auto text-left mb-6">
                    {FORM_STARTER_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => startNewFormFromTemplate(tpl.id)}
                        className="group p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white hover:border-teal-500 transition-all cursor-pointer flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-sm font-bold text-slate-900 group-hover:text-teal-800">
                              {tpl.name}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                              {tpl.badge}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 leading-relaxed m-0">
                            {tpl.tagline}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-teal-700">
                          <Plus size={13} /> Use Template
                        </span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => startNewFormFromTemplate('wedding-inquiry')}
                    className="btn btn-primary inline-flex items-center gap-2"
                  >
                    <Plus size={16} /> New Form
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {forms.map((form) => (
                      <div
                        key={form.id}
                        className={loadingFormId === form.id ? 'opacity-60 pointer-events-none' : ''}
                      >
                        <FormDirectoryCard
                          form={form}
                          hostUrl={hostUrl}
                          onOpenEmbedModal={(id) => setEmbedModalOpen(id)}
                          onCopyEmbed={handleCopyEmbed}
                          onEdit={loadFormToEdit}
                          onDelete={deleteForm}
                        />
                      </div>
                    ))}
                  </div>

                  {/* Quick-Start Photography Templates Strip */}
                  <div className="mt-8 pt-6 border-t border-slate-200/80">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                        Start From a Photography Template
                      </span>
                      <span className="text-xs text-slate-400">
                        Pre-mapped for Inbox &amp; Hub inquiry cards
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {FORM_STARTER_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => startNewFormFromTemplate(tpl.id)}
                          className="group p-3.5 rounded-xl border border-slate-200 bg-white hover:border-teal-500 text-left transition-all cursor-pointer flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 group-hover:text-teal-800 truncate">
                              {tpl.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              {tpl.tagline}
                            </div>
                          </div>
                          <span className="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-teal-50 group-hover:text-teal-700 text-slate-500 inline-flex items-center justify-center shrink-0 transition-colors">
                            <Plus size={14} />
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}

      {/* EDIT / FORM BUILDER VIEW */}
      {view === 'edit' && editingForm && (
        <div className="crm-card overflow-hidden flex flex-col lg:h-[calc(100dvh-7.5rem)]">
          {/* Builder Top Bar */}
          <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 z-10">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setView('list')}
                className="w-8 h-8 rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
                title="Back to Forms"
                aria-label="Back to Forms"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate m-0">
                  {editingForm.id ? `Edit: ${editingForm.title || 'Untitled Form'}` : 'Build New Form'}
                </h2>
                <p className="text-[11px] text-slate-500 m-0 truncate">
                  Click any field to customize, or add structured photography inquiry fields from the panel.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setView('list')}
                className="btn btn-outline !py-1.5 !px-3 text-xs"
              >
                Cancel
              </button>
              {editingForm.id && (
                <a
                  href={`${hostUrl}/embed/form/${editingForm.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                >
                  <ExternalLink size={13} /> Preview
                </a>
              )}
              <button
                type="button"
                onClick={saveForm}
                disabled={saving}
                className="btn btn-primary !py-1.5 !px-4 text-xs"
              >
                {saving ? 'Saving...' : 'Save Form'}
              </button>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row flex-1 min-h-0 overflow-hidden">
            {/* LEFT COLUMN: LIVE CANVAS */}
            <div
              className="flex-1 bg-slate-100/80 p-4 sm:p-6 lg:p-8 overflow-y-auto"
              onDragOver={handleDragOver}
              onDragEnter={handleDragOver}
              onDrop={(e) => handleDropCanvas(e)}
            >
              <div className="max-w-[620px] mx-auto bg-white rounded-xl border border-slate-200 shadow-xs p-5 sm:p-8">
                {/* Form Header (Click to edit Form Settings) */}
                <div
                  onClick={() => setActiveTab('form')}
                  className={`cursor-pointer p-3 -m-3 mb-5 rounded-lg border-2 transition-colors ${
                    activeTab === 'form'
                      ? 'border-teal-700 bg-teal-50/30'
                      : 'border-transparent hover:border-slate-200'
                  }`}
                >
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mb-1 mt-0">
                    {editingForm.title || 'Untitled Form'}
                  </h2>
                  {editingForm.description && (
                    <p className="text-sm text-slate-500 m-0 leading-relaxed">
                      {editingForm.description}
                    </p>
                  )}
                </div>

                {/* Fields Canvas */}
                <div className="flex flex-wrap gap-3 min-h-[100px] items-start">
                  {(editingForm.fields || [])
                    .map((field, originalIdx) => ({ field, originalIdx }))
                    .filter(({ field }) => field.type !== '_style_config')
                    .map(({ field, originalIdx: idx }) => {
                      const isSelected = selectedFieldIdx === idx;
                      const isHalf = field.width === 'half';
                      const styleConfig = editingForm.fields?.find(
                        (f) => f.type === '_style_config'
                      ) || {
                        inputBgColor: '#ffffff',
                        fieldBorderRadius: '0.5rem',
                        buttonBorderRadius: '0.5rem',
                        labelColor: '#334155',
                        inputTextColor: '#0f172a',
                        fontFamily: 'system-ui, sans-serif',
                      };
                      return (
                        <div
                          key={field.id}
                          draggable
                          onDragStart={(e) => handleDragStartCanvas(e, idx)}
                          onDragOver={handleDragOver}
                          onDragEnter={handleDragOver}
                          onDrop={(e) => {
                            e.stopPropagation();
                            handleDropCanvas(e, idx);
                          }}
                          onDragEnd={() => setDraggedIdx(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFieldIdx(idx);
                            setActiveTab('settings');
                          }}
                          style={{
                            flex: isHalf ? '1 1 calc(50% - 0.5rem)' : '1 1 100%',
                            minWidth: isHalf ? '180px' : '100%',
                          }}
                          className={`group relative p-3 rounded-lg border-2 cursor-pointer transition-all ${
                            isSelected
                              ? 'border-teal-700 bg-slate-50'
                              : 'border-transparent hover:border-slate-200'
                          } ${draggedIdx === idx ? 'opacity-50' : ''}`}
                        >
                          {/* Drag Handle */}
                          <div
                            className={`absolute top-1/2 -left-2.5 -translate-y-1/2 text-slate-300 cursor-grab transition-opacity ${
                              isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            <GripVertical size={18} />
                          </div>

                          {/* Delete Field Button */}
                          {isSelected && (
                            <button
                              type="button"
                              aria-label="Remove field"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeField(idx);
                              }}
                              className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-red-600 hover:bg-red-700 text-white inline-flex items-center justify-center shadow-sm cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          )}

                          {/* Field Preview */}
                          <div
                            style={{
                              pointerEvents: 'none',
                              fontFamily: styleConfig.fontFamily || 'system-ui, sans-serif',
                            }}
                          >
                            <div
                              style={{ color: styleConfig.labelColor || '#334155' }}
                              className="mb-1.5 font-semibold text-xs sm:text-sm flex items-center gap-1"
                            >
                              {field.label}
                              {field.required && <span className="text-red-500">*</span>}
                            </div>
                            {field.type === 'textarea' ? (
                              <div
                                style={{
                                  borderRadius: styleConfig.fieldBorderRadius || '0.5rem',
                                  backgroundColor: styleConfig.inputBgColor || '#ffffff',
                                }}
                                className="w-full h-20 border border-slate-300"
                              />
                            ) : field.type === 'select' ? (
                              <div
                                style={{
                                  borderRadius: styleConfig.fieldBorderRadius || '0.5rem',
                                  backgroundColor: styleConfig.inputBgColor || '#ffffff',
                                  color: styleConfig.inputTextColor || '#0f172a',
                                }}
                                className="w-full px-3 py-2.5 border border-slate-300 text-xs text-slate-400"
                              >
                                {(field.options || []).length > 0
                                  ? `Select (${field.options!.slice(0, 2).join(', ')}...)`
                                  : 'Select an option...'}
                              </div>
                            ) : field.type === 'radio' ? (
                              <div className="flex flex-col gap-1.5">
                                {(field.options || []).map((opt, i) => (
                                  <div
                                    key={i}
                                    className="flex items-center gap-2 text-xs text-slate-700"
                                  >
                                    <div className="w-3.5 h-3.5 rounded-full border border-slate-300" />
                                    {opt}
                                  </div>
                                ))}
                              </div>
                            ) : field.type === 'checkbox' ? (
                              <div className="flex flex-col gap-1.5">
                                {(field.options || []).map((opt, i) => (
                                  <div
                                    key={i}
                                    className="flex items-center gap-2 text-xs text-slate-700"
                                  >
                                    <div className="w-3.5 h-3.5 rounded border border-slate-300" />
                                    {opt}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div
                                style={{
                                  borderRadius: styleConfig.fieldBorderRadius || '0.5rem',
                                  backgroundColor: styleConfig.inputBgColor || '#ffffff',
                                }}
                                className="w-full h-10 border border-slate-300"
                              />
                            )}
                            {field.description && (
                              <p className="text-[11px] text-slate-500 mt-1.5 mb-0">
                                {field.description}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}

                  {(editingForm.fields || []).filter((f) => f.type !== '_style_config').length ===
                    0 && (
                    <div className="w-full p-10 text-center border-2 border-dashed border-slate-300 rounded-xl text-xs text-slate-500">
                      Drag and drop fields here or click a photography preset on the right.
                    </div>
                  )}
                </div>

                <div className="mt-6">
                  <button
                    type="button"
                    disabled
                    style={{
                      borderRadius:
                        editingForm.fields?.find((f) => f.type === '_style_config')
                          ?.buttonBorderRadius || '0.5rem',
                      backgroundColor: editingForm.theme_color || '#0f172a',
                      fontFamily:
                        editingForm.fields?.find((f) => f.type === '_style_config')?.fontFamily ||
                        'system-ui, sans-serif',
                    }}
                    className="w-full py-3.5 text-white font-bold text-sm border-0 opacity-95"
                  >
                    {editingForm.submit_text || 'Submit'}
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: INSPECTOR SIDEBAR */}
            <div className="w-full lg:w-[370px] border-t lg:border-t-0 lg:border-l border-slate-200 bg-white flex flex-col shrink-0">
              {/* Sidebar Tabs */}
              <div className="flex border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTab('add')}
                  className={`flex-1 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                    activeTab === 'add'
                      ? 'border-teal-700 text-teal-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Add Fields
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`flex-1 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                    activeTab === 'settings'
                      ? 'border-teal-700 text-teal-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Field Settings
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('form')}
                  title="Form Settings & Routing"
                  className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    activeTab === 'form'
                      ? 'border-teal-700 text-teal-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Settings size={15} />
                </button>
              </div>

              {/* Sidebar Body */}
              <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-5">
                {/* TAB: ADD FIELDS */}
                {activeTab === 'add' && (
                  <>
                    {/* Structured Photography Inquiry Presets */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-800 inline-flex items-center gap-1">
                          <Sparkles size={12} /> Photography Inquiry Fields
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mb-2.5 leading-relaxed">
                        One-click fields structured to parse cleanly into Inbox &amp; Hub threads and Contact briefs.
                      </p>
                      <div className="space-y-1.5">
                        {PHOTOGRAPHY_FIELD_PRESETS.map((preset) => {
                          const alreadyAdded = (editingForm.fields || []).some(
                            (f) =>
                              f.type !== '_style_config' &&
                              f.label.toLowerCase() === preset.label.toLowerCase()
                          );
                          return (
                            <button
                              key={preset.key}
                              type="button"
                              onClick={() => handleAddPhotographyPreset(preset)}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 hover:border-teal-500 bg-slate-50/60 hover:bg-teal-50/40 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-800 truncate">
                                  {preset.shortLabel}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {preset.badgeHint}
                                </div>
                              </div>
                              {alreadyAdded ? (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold shrink-0 inline-flex items-center gap-0.5">
                                  <Check size={10} /> Added
                                </span>
                              ) : (
                                <Plus size={14} className="text-teal-700 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Standard Draggable Fields */}
                    <div className="pt-4 border-t border-slate-200">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                        Standard Fields
                      </div>
                      <p className="text-[11px] text-slate-500 mb-3">
                        Drag a field onto the canvas or click to append.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {FIELD_TYPES.map((field) => (
                          <div
                            key={field.type}
                            draggable
                            onDragStart={(e) => handleDragStartSidebar(e, field.type)}
                            onClick={() => handleSidebarClickAdd(field.type)}
                            className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-lg bg-slate-50 border border-slate-200 hover:border-teal-600 cursor-grab transition-colors"
                          >
                            <field.icon size={18} className="text-slate-600" strokeWidth={1.6} />
                            <span className="text-[11px] font-semibold text-slate-700 text-center">
                              {field.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* TAB: FIELD SETTINGS */}
                {activeTab === 'settings' && (
                  <div>
                    {selectedFieldIdx === null ||
                    !editingForm.fields ||
                    !editingForm.fields[selectedFieldIdx] ? (
                      <div className="text-center py-10 text-xs text-slate-500">
                        Select a field on the canvas to edit its label, width, or choices.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-600 mb-1.5">
                            Field Label
                          </label>
                          <input
                            type="text"
                            value={editingForm.fields[selectedFieldIdx].label}
                            onChange={(e) => updateSelectedField({ label: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:border-teal-600 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-600 mb-1.5">
                            Field Description
                          </label>
                          <input
                            type="text"
                            placeholder="Optional helper text..."
                            value={editingForm.fields[selectedFieldIdx].description || ''}
                            onChange={(e) => updateSelectedField({ description: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:border-teal-600 focus:outline-none"
                          />
                        </div>

                        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editingForm.fields[selectedFieldIdx].required}
                            onChange={(e) => updateSelectedField({ required: e.target.checked })}
                            className="w-4 h-4 accent-teal-700"
                          />
                          Required Field
                        </label>

                        <div>
                          <label className="block text-xs font-bold text-slate-600 mb-1.5">
                            Field Width
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => updateSelectedField({ width: 'full' })}
                              className={`py-2 rounded-lg text-xs font-bold border-2 cursor-pointer ${
                                editingForm.fields[selectedFieldIdx].width !== 'half'
                                  ? 'border-teal-700 bg-teal-50 text-teal-800'
                                  : 'border-slate-200 text-slate-600'
                              }`}
                            >
                              Full Width
                            </button>
                            <button
                              type="button"
                              onClick={() => updateSelectedField({ width: 'half' })}
                              className={`py-2 rounded-lg text-xs font-bold border-2 cursor-pointer ${
                                editingForm.fields[selectedFieldIdx].width === 'half'
                                  ? 'border-teal-700 bg-teal-50 text-teal-800'
                                  : 'border-slate-200 text-slate-600'
                              }`}
                            >
                              Half Width
                            </button>
                          </div>
                        </div>

                        {['select', 'radio', 'checkbox'].includes(
                          editingForm.fields[selectedFieldIdx].type
                        ) && (
                          <div className="pt-3 border-t border-slate-200">
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              Options (Choices)
                            </label>
                            <p className="text-[11px] text-slate-500 mb-2">
                              Enter options separated by commas.
                            </p>
                            <textarea
                              rows={4}
                              value={(editingForm.fields[selectedFieldIdx].options || []).join(', ')}
                              onChange={(e) =>
                                updateSelectedField({
                                  options: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-teal-600 focus:outline-none resize-y"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* TAB: FORM SETTINGS & POST-SUBMISSION ROUTING */}
                {activeTab === 'form' &&
                  (() => {
                    const styleConfigIndex = (editingForm.fields || []).findIndex(
                      (f) => f.type === '_style_config'
                    );
                    const styleConfig =
                      styleConfigIndex >= 0
                        ? editingForm.fields![styleConfigIndex]
                        : {
                            id: 'style_config',
                            type: '_style_config',
                            label: 'Style Config',
                            required: false,
                            inputBgColor: '#ffffff',
                            fieldBorderRadius: '0.5rem',
                            buttonBorderRadius: '0.5rem',
                            labelColor: '#334155',
                            inputTextColor: '#0f172a',
                            fontFamily: 'system-ui, sans-serif',
                            scheduleLink: '',
                            scheduleButtonText: 'Schedule a Call',
                            autoReplySubject: '',
                          };

                    const updateStyleConfig = (updates: any) => {
                      const newFields = [...(editingForm.fields || [])];
                      if (styleConfigIndex >= 0) {
                        newFields[styleConfigIndex] = {
                          ...newFields[styleConfigIndex],
                          ...updates,
                        };
                      } else {
                        newFields.push({ ...styleConfig, ...updates });
                      }
                      setEditingForm({ ...editingForm, fields: newFields });
                    };

                    return (
                      <div className="space-y-5">
                        <PostSubmissionRoutingCard
                          compact={true}
                          formTitle={editingForm.title || 'This Form'}
                        />

                        <div>
                          <label className="block text-xs font-bold text-slate-600 mb-1.5">
                            Form Title
                          </label>
                          <input
                            type="text"
                            value={editingForm.title || ''}
                            onChange={(e) =>
                              setEditingForm({ ...editingForm, title: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:border-teal-600 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-600 mb-1.5">
                            Form Description
                          </label>
                          <textarea
                            value={editingForm.description || ''}
                            onChange={(e) =>
                              setEditingForm({ ...editingForm, description: e.target.value })
                            }
                            rows={3}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-teal-600 focus:outline-none resize-y"
                          />
                        </div>

                        <div className="pt-4 border-t border-slate-200 space-y-3.5">
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1.5">
                              Submit Button Text
                            </label>
                            <input
                              type="text"
                              value={editingForm.submit_text || ''}
                              onChange={(e) =>
                                setEditingForm({ ...editingForm, submit_text: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:border-teal-600 focus:outline-none"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Theme Color
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={editingForm.theme_color || '#0f172a'}
                                  onChange={(e) =>
                                    setEditingForm({ ...editingForm, theme_color: e.target.value })
                                  }
                                  className="w-8 h-8 p-0 border-0 rounded cursor-pointer"
                                />
                                <span className="text-[11px] font-mono text-slate-500">
                                  {editingForm.theme_color || '#0f172a'}
                                </span>
                              </div>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Input Background
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={styleConfig.inputBgColor || '#ffffff'}
                                  onChange={(e) =>
                                    updateStyleConfig({ inputBgColor: e.target.value })
                                  }
                                  className="w-8 h-8 p-0 border-0 rounded cursor-pointer"
                                />
                                <span className="text-[11px] font-mono text-slate-500">
                                  {styleConfig.inputBgColor || '#ffffff'}
                                </span>
                              </div>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Label Color
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={styleConfig.labelColor || '#334155'}
                                  onChange={(e) =>
                                    updateStyleConfig({ labelColor: e.target.value })
                                  }
                                  className="w-8 h-8 p-0 border-0 rounded cursor-pointer"
                                />
                                <span className="text-[11px] font-mono text-slate-500">
                                  {styleConfig.labelColor || '#334155'}
                                </span>
                              </div>
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Input Text Color
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={styleConfig.inputTextColor || '#0f172a'}
                                  onChange={(e) =>
                                    updateStyleConfig({ inputTextColor: e.target.value })
                                  }
                                  className="w-8 h-8 p-0 border-0 rounded cursor-pointer"
                                />
                                <span className="text-[11px] font-mono text-slate-500">
                                  {styleConfig.inputTextColor || '#0f172a'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Field Radius
                              </label>
                              <select
                                value={styleConfig.fieldBorderRadius || '0.5rem'}
                                onChange={(e) =>
                                  updateStyleConfig({ fieldBorderRadius: e.target.value })
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                              >
                                <option value="0">Square</option>
                                <option value="0.25rem">Small (4px)</option>
                                <option value="0.5rem">Medium (8px)</option>
                                <option value="0.75rem">Large (12px)</option>
                                <option value="9999px">Pill</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                Button Shape
                              </label>
                              <select
                                value={styleConfig.buttonBorderRadius || '0.5rem'}
                                onChange={(e) =>
                                  updateStyleConfig({ buttonBorderRadius: e.target.value })
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                              >
                                <option value="0">Square</option>
                                <option value="0.25rem">Small (4px)</option>
                                <option value="0.5rem">Medium (8px)</option>
                                <option value="0.75rem">Large (12px)</option>
                                <option value="9999px">Pill</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              Form Font Style
                            </label>
                            <select
                              value={styleConfig.fontFamily || 'system-ui, sans-serif'}
                              onChange={(e) => updateStyleConfig({ fontFamily: e.target.value })}
                              style={{ fontFamily: styleConfig.fontFamily || 'system-ui, sans-serif' }}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                            >
                              <option value="system-ui, sans-serif">System Default (Modern)</option>
                              <option value="initial">Initial / Inherit</option>
                              <option value="var(--font-sans), 'Inter', sans-serif">Inter (Clean)</option>
                              <option value="Arial, Helvetica, sans-serif">Arial (Classic)</option>
                              <option value="Georgia, serif">Georgia (Elegant)</option>
                              <option value="'Times New Roman', Times, serif">
                                Times New Roman (Formal)
                              </option>
                              <option value="'Courier New', Courier, monospace">
                                Monospace (Technical)
                              </option>
                            </select>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-slate-200">
                          <label className="block text-xs font-bold text-slate-600 mb-1">
                            Success Message
                          </label>
                          <p className="text-[11px] text-slate-500 mb-1.5">Shown after submission.</p>
                          <textarea
                            value={editingForm.success_message || ''}
                            onChange={(e) =>
                              setEditingForm({ ...editingForm, success_message: e.target.value })
                            }
                            rows={3}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs resize-y"
                          />
                        </div>

                        <div className="pt-4 border-t border-slate-200 space-y-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              Auto-Reply Email Subject
                            </label>
                            <input
                              type="text"
                              value={styleConfig.autoReplySubject || ''}
                              onChange={(e) =>
                                updateStyleConfig({ autoReplySubject: e.target.value })
                              }
                              placeholder="We've received your inquiry: [Form Title]"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              Auto-Reply Email Message
                            </label>
                            <p className="text-[11px] text-slate-500 mb-1.5">
                              Sent instantly to the client after submitting. Leave blank for the default thank-you email.
                            </p>
                            <textarea
                              value={editingForm.auto_reply_message || ''}
                              onChange={(e) =>
                                setEditingForm({
                                  ...editingForm,
                                  auto_reply_message: e.target.value,
                                })
                              }
                              rows={4}
                              placeholder="Thanks for reaching out! We typically respond within 24 hours..."
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs resize-y"
                            />
                          </div>
                        </div>

                        <div className="pt-4 border-t border-slate-200 space-y-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              Intake Questionnaire Link (Optional)
                            </label>
                            <input
                              type="url"
                              value={editingForm.questionnaire_link || ''}
                              onChange={(e) =>
                                setEditingForm({
                                  ...editingForm,
                                  questionnaire_link: e.target.value,
                                })
                              }
                              placeholder="https://..."
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                          {editingForm.questionnaire_link && (
                            <div>
                              <label className="block text-xs font-bold text-slate-600 mb-1">
                                Questionnaire Button Text
                              </label>
                              <input
                                type="text"
                                value={editingForm.questionnaire_button_text || ''}
                                onChange={(e) =>
                                  setEditingForm({
                                    ...editingForm,
                                    questionnaire_button_text: e.target.value,
                                  })
                                }
                                placeholder="Complete Intake Questionnaire"
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                          )}
                        </div>

                        <div className="pt-4 border-t border-slate-200 space-y-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-600 mb-1">
                              Schedule Call Link (Optional)
                            </label>
                            <input
                              type="url"
                              value={styleConfig.scheduleLink || ''}
                              onChange={(e) =>
                                updateStyleConfig({ scheduleLink: e.target.value })
                              }
                              placeholder="https://..."
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                          {styleConfig.scheduleLink && (
                            <div>
                              <label className="block text-xs font-bold text-slate-600 mb-1">
                                Schedule Button Text
                              </label>
                              <input
                                type="text"
                                value={styleConfig.scheduleButtonText || ''}
                                onChange={(e) =>
                                  updateStyleConfig({ scheduleButtonText: e.target.value })
                                }
                                placeholder="Schedule a Call"
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Embed & Direct Link Modal */}
      {embedModalOpen && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Embed or share form"
          onClick={() => setEmbedModalOpen(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-box max-w-[620px] w-full p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 m-0">
                  Embed &amp; Share Form
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 m-0">
                  Share a direct link or embed an auto-resizing iframe on Squarespace, Showit, Wix, or WordPress.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmbedModalOpen(null)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Direct Link */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Direct Form Link
              </label>
              <div className="flex items-stretch rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <input
                  type="text"
                  readOnly
                  value={`${hostUrl}/embed/form/${embedModalOpen}`}
                  className="flex-1 min-w-0 px-3 py-2 bg-transparent text-xs text-slate-700 outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`${hostUrl}/embed/form/${embedModalOpen}`);
                    setCopiedDirectModal(true);
                    showToast('Direct form link copied');
                    setTimeout(() => setCopiedDirectModal(false), 2000);
                  }}
                  className={`px-3.5 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    copiedDirectModal ? 'bg-emerald-600' : 'bg-slate-900 hover:bg-teal-700'
                  }`}
                >
                  {copiedDirectModal ? <Check size={13} /> : <Copy size={13} />}
                  {copiedDirectModal ? 'Copied' : 'Copy Link'}
                </button>
              </div>
            </div>

            {/* Embed Snippet */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                HTML Embed Code (Auto-Resizing)
              </label>
              <div className="relative">
                <pre className="bg-slate-900 text-slate-200 p-4 rounded-xl overflow-x-auto text-xs leading-relaxed m-0">
                  {buildEmbedSnippet(hostUrl, embedModalOpen)}
                </pre>
                <button
                  type="button"
                  onClick={() => handleCopyEmbed(embedModalOpen)}
                  className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    copiedCode === embedModalOpen
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  {copiedCode === embedModalOpen ? (
                    <>
                      <Check size={13} /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={13} /> Copy Code
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-full shadow-lg text-xs font-semibold flex items-center gap-2">
          <Check size={14} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
