"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Settings,
  FileText,
  Send,
  Eye,
  Check,
  ExternalLink,
  FileSignature,
  Workflow,
  X,
} from "lucide-react";
import QuestionsListPanel from "@/components/questionnaire/QuestionsListPanel";
import QuestionnaireClientPreview from "@/components/questionnaire/QuestionnaireClientPreview";
import {
  QuestionnaireField,
  normalizeQuestionLabelText,
  parseQuestionPrompt,
} from "@/lib/questionnaire-utils";

interface QTemplate {
  Template_ID: number;
  Name: string;
}

export default function QuestionnaireBuilder() {
  const [qTemplates, setQTemplates] = useState<QTemplate[]>([]);
  const [selectedQTemplateId, setSelectedQTemplateId] = useState<number | null>(
    null
  );
  const [fields, setFields] = useState<QuestionnaireField[]>([]);

  const [cTemplates, setCTemplates] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isReordering, setIsReordering] = useState(false);

  // Preview Modal
  const [showClientPreview, setShowClientPreview] = useState(false);

  // Form State
  const [showFieldForm, setShowFieldForm] = useState(false);
  const [fieldFormData, setFieldFormData] = useState({
    id: 0,
    label: "",
    fieldType: "text",
    options: "",
    isRequired: true,
    orderIndex: 0,
  });

  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [templateName, setTemplateName] = useState("");

  // Send Proposal State
  const [contacts, setContacts] = useState<any[]>([]);
  const [showSendModal, setShowSendModal] = useState(false);
  const [sendFormData, setSendFormData] = useState({
    contactId: "",
    contractId: "",
    questionnaireId: "",
  });
  const [isSending, setIsSending] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (selectedQTemplateId) {
      fetchFields(selectedQTemplateId);
    } else {
      setFields([]);
    }
  }, [selectedQTemplateId]);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [qRes, tRes, sRes, cRes] = await Promise.all([
        fetch("/api/questionnaire?type=templates"),
        fetch("/api/contract-templates"),
        fetch("/api/questionnaire?type=settings"),
        fetch("/api/contacts"),
      ]);
      const [qData, tData, sData, cData] = await Promise.all([
        qRes.json(),
        tRes.json(),
        sRes.json(),
        cRes.json(),
      ]);

      if (qData.success) {
        const list: QTemplate[] = qData.templates || [];
        setQTemplates(list);
        if (list.length > 0 && !selectedQTemplateId) {
          const defaultId = sData?.settings?.Questionnaire_Template_ID;
          const preferred = list.find((t) => t.Template_ID === defaultId);
          setSelectedQTemplateId(
            preferred ? preferred.Template_ID : list[0].Template_ID
          );
        }
      }
      if (tData.success) setCTemplates(tData.templates || []);
      if (sData.success) {
        setSettings(sData.settings);
        setSendFormData((prev) => ({
          ...prev,
          contractId: sData.settings?.Contract_Template_ID?.toString() || "",
          questionnaireId:
            sData.settings?.Questionnaire_Template_ID?.toString() || "",
        }));
      }
      if (cData.success) setContacts(cData.contacts || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFields = async (templateId: number) => {
    try {
      const res = await fetch(
        `/api/questionnaire?type=fields&templateId=${templateId}`
      );
      const data = await res.json();
      if (data.success) setFields(data.fields || []);
    } catch (err) {
      console.error(err);
    }
  };

  const createQTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim()) return;
    const res = await fetch("/api/questionnaire", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "template", name: templateName.trim() }),
    });
    const data = await res.json();
    if (data.success) {
      setShowTemplateForm(false);
      setTemplateName("");
      await fetchInitialData();
      setSelectedQTemplateId(data.id);
      showToast("Template created");
    }
  };

  const deleteQTemplate = async () => {
    if (!selectedQTemplateId) return;

    if (confirmDeleteId !== "qtmpl") {
      setConfirmDeleteId("qtmpl");
      setTimeout(() => setConfirmDeleteId(null), 3000);
      return;
    }
    setConfirmDeleteId(null);

    const res = await fetch(
      `/api/questionnaire?type=template&id=${selectedQTemplateId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setSelectedQTemplateId(null);
      fetchInitialData();
      showToast("Template deleted");
    }
  };

  const saveField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQTemplateId) return;

    const normalizedLabel = normalizeQuestionLabelText(fieldFormData.label);
    if (!normalizedLabel) return;

    const isEdit = fieldFormData.id !== 0;
    const res = await fetch("/api/questionnaire", {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "field",
        templateId: selectedQTemplateId,
        ...fieldFormData,
        label: normalizedLabel,
      }),
    });
    if (res.ok) {
      setShowFieldForm(false);
      fetchFields(selectedQTemplateId);
      showToast(isEdit ? "Question updated" : "Question added");
    }
  };

  const deleteField = async (id: number) => {
    const key = `field-${id}`;
    if (confirmDeleteId !== key) {
      setConfirmDeleteId(key);
      setTimeout(() => setConfirmDeleteId(null), 3000);
      return;
    }
    setConfirmDeleteId(null);
    const res = await fetch(`/api/questionnaire?type=field&id=${id}`, {
      method: "DELETE",
    });
    if (res.ok && selectedQTemplateId) {
      fetchFields(selectedQTemplateId);
      showToast("Question deleted");
    }
  };

  const editField = (f: QuestionnaireField) => {
    setFieldFormData({
      id: f.Field_ID,
      label: f.Label,
      fieldType: f.Type,
      options: f.Options || "",
      isRequired: !!f.Is_Required,
      orderIndex: f.Order_Index,
    });
    setShowFieldForm(true);
  };

  const handleMoveQuestion = async (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= fields.length ||
      toIndex >= fields.length
    ) {
      return;
    }

    const previousFields = fields;
    const reordered = [...fields];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    const indexed = reordered.map((f, idx) => ({ ...f, Order_Index: idx }));
    setFields(indexed);
    setIsReordering(true);

    try {
      const res = await fetch("/api/questionnaire", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "reorder",
          items: indexed.map((f) => ({
            id: f.Field_ID,
            orderIndex: f.Order_Index,
          })),
        }),
      });
      if (!res.ok) {
        setFields(previousFields);
        showToast("Could not save question order", "error");
      }
    } catch {
      setFields(previousFields);
      showToast("Network error while reordering", "error");
    } finally {
      setIsReordering(false);
    }
  };

  const updateSetting = async (
    key: "contractTemplateId" | "questionnaireTemplateId",
    val: number | null
  ) => {
    const dbKey =
      key === "contractTemplateId"
        ? "Contract_Template_ID"
        : "Questionnaire_Template_ID";
    setSettings((prev: any) => ({ ...prev, [dbKey]: val }));
    setSendFormData((prev) => ({
      ...prev,
      [key === "contractTemplateId" ? "contractId" : "questionnaireId"]:
        val?.toString() || "",
    }));

    const res = await fetch("/api/questionnaire", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "settings", [key]: val }),
    });
    if (res.ok) {
      showToast(
        key === "questionnaireTemplateId"
          ? "Step 2 default questionnaire updated"
          : "Step 3 default contract updated"
      );
    }
  };

  const handleSendProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !sendFormData.contactId ||
      !sendFormData.contractId ||
      !sendFormData.questionnaireId
    ) {
      alert("Please select a Contact, Contract, and Questionnaire.");
      return;
    }

    setIsSending(true);
    try {
      const createRes = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Custom Booking Proposal",
          contactId: sendFormData.contactId,
          contractTemplateId: sendFormData.contractId,
          questionnaireTemplateId: sendFormData.questionnaireId,
        }),
      });
      const createData = await createRes.json();

      if (!createRes.ok || !createData.success) {
        throw new Error(createData.error || "Failed to create proposal");
      }

      const proposalId = createData.proposal.Proposal_ID;

      const sendRes = await fetch("/api/send-proposal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: sendFormData.contactId,
          proposalId: proposalId,
        }),
      });

      const sendData = await sendRes.json();

      if (sendRes.ok && sendData.success) {
        setShowSendModal(false);
        showToast("Proposal sent successfully!", "success");
      } else {
        throw new Error(sendData.error || "Unknown error occurred.");
      }
    } catch (err: any) {
      showToast(`Failed to send proposal: ${err.message}`, "error");
    } finally {
      setIsSending(false);
    }
  };

  const activeTemplate = useMemo(
    () => qTemplates.find((t) => t.Template_ID === selectedQTemplateId) || null,
    [qTemplates, selectedQTemplateId]
  );

  const isSelectedTemplateActiveInStep2 =
    Boolean(selectedQTemplateId) &&
    Number(settings?.Questionnaire_Template_ID) === Number(selectedQTemplateId);

  const requiredCount = useMemo(
    () => fields.filter((f) => Boolean(f.Is_Required)).length,
    [fields]
  );

  const liveModalPromptPreview = useMemo(
    () => parseQuestionPrompt(fieldFormData.label),
    [fieldFormData.label]
  );

  const inputClass =
    "w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 transition-colors";
  const labelClass =
    "block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5";

  return (
    <div className="animate-fade-in w-full max-w-[1040px] mx-auto pb-16 overflow-x-clip">
      {/* Header + Cross-Page Workflow Shortcuts + Send Proposal */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h1 className="page-title m-0">Questionnaires</h1>
          <p className="page-subtitle m-0 mt-1">
            Build client questionnaires and assign active templates for your
            booking funnel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/dashboard/proposals"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 bg-white border border-slate-200 no-underline transition-colors"
          >
            <FileSignature size={13} className="text-teal-700" />
            <span>Custom Proposals</span>
            <ExternalLink size={11} className="text-slate-400" />
          </Link>
          <Link
            href="/dashboard/booking"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 bg-white border border-slate-200 no-underline transition-colors"
          >
            <Workflow size={13} className="text-teal-700" />
            <span>Wedding Funnel</span>
            <ExternalLink size={11} className="text-slate-400" />
          </Link>
          <button
            type="button"
            onClick={() => setShowSendModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold border-0 cursor-pointer shadow-xs transition-colors"
          >
            <Send size={15} />
            <span>Send Proposal</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-400">
          Loading questionnaires...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Public Funnel Configuration (Step 2 & Step 3 Alignment) */}
          <section className="rounded-xl bg-white p-5 sm:p-6 border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Settings size={16} className="text-teal-700" />
                <h2 className="text-sm font-extrabold text-slate-900 m-0">
                  Public Funnel Configuration
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                <span>1 Client Info</span>
                <span>→</span>
                <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/80 font-bold">
                  2 Questionnaire
                </span>
                <span>→</span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80 font-bold">
                  3 Contract
                </span>
                <span>→</span>
                <span>4 Payment</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className={labelClass}>
                  Default Questionnaire (Step 2)
                </label>
                <select
                  value={settings?.Questionnaire_Template_ID || ""}
                  onChange={(e) =>
                    updateSetting(
                      "questionnaireTemplateId",
                      e.target.value ? parseInt(e.target.value, 10) : null
                    )
                  }
                  className={inputClass}
                >
                  <option value="">-- No Questionnaire Selected --</option>
                  {qTemplates.map((t) => (
                    <option key={t.Template_ID} value={t.Template_ID}>
                      {t.Name}
                    </option>
                  ))}
                </select>
                {!settings?.Questionnaire_Template_ID && (
                  <p className="text-red-500 text-xs mt-1.5 mb-0 font-semibold">
                    Required for Step 2
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Default Contract (Step 3)
                  </label>
                  <Link
                    href="/dashboard/templates?tab=contracts"
                    className="text-[11px] font-semibold text-teal-700 hover:underline no-underline"
                  >
                    Manage contracts →
                  </Link>
                </div>
                <select
                  value={settings?.Contract_Template_ID || ""}
                  onChange={(e) =>
                    updateSetting(
                      "contractTemplateId",
                      e.target.value ? parseInt(e.target.value, 10) : null
                    )
                  }
                  className={inputClass}
                >
                  <option value="">-- No Contract Selected --</option>
                  {cTemplates.map((t) => (
                    <option key={t.Template_ID} value={t.Template_ID}>
                      {t.Name}
                    </option>
                  ))}
                </select>
                {!settings?.Contract_Template_ID && (
                  <p className="text-red-500 text-xs mt-1.5 mb-0 font-semibold">
                    Required for Step 3
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Active Template Manager & Questions Builder */}
          <section className="rounded-xl bg-white border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden min-w-0">
            {/* Template Switcher + Metadata Header */}
            <div className="p-4 sm:p-5 bg-white border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0 flex-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 border border-teal-200/70 inline-flex items-center justify-center shrink-0">
                    <FileText size={18} />
                  </span>
                  <select
                    aria-label="Active questionnaire template"
                    value={selectedQTemplateId || ""}
                    onChange={(e) =>
                      setSelectedQTemplateId(
                        e.target.value ? parseInt(e.target.value, 10) : null
                      )
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:border-teal-600 max-w-full sm:max-w-[260px]"
                  >
                    {qTemplates.length === 0 && (
                      <option value="">No templates found</option>
                    )}
                    {qTemplates.map((t) => (
                      <option key={t.Template_ID} value={t.Template_ID}>
                        {t.Name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Template Metadata Badges */}
                {selectedQTemplateId && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold tabular-nums">
                      {fields.length}{" "}
                      {fields.length === 1 ? "question" : "questions"}
                      {fields.length > 0 && ` • ${requiredCount} required`}
                    </span>

                    {isSelectedTemplateActiveInStep2 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-bold">
                        <Check size={12} strokeWidth={3} aria-hidden="true" />
                        Active in Step 2
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          updateSetting(
                            "questionnaireTemplateId",
                            selectedQTemplateId
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 font-semibold cursor-pointer transition-colors"
                      >
                        Set as Step 2 Default
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Template Actions: Client Preview + New Template + Delete */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {selectedQTemplateId && (
                  <button
                    type="button"
                    onClick={() => setShowClientPreview(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Eye size={14} className="text-teal-700" />
                    Client Preview
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowTemplateForm(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white border-0 text-xs font-bold cursor-pointer transition-colors"
                >
                  <Plus size={14} />
                  New Template
                </button>

                {selectedQTemplateId && (
                  <button
                    type="button"
                    onClick={deleteQTemplate}
                    aria-label="Delete selected template"
                    className={`inline-flex items-center gap-1 rounded-lg border-0 text-xs font-bold cursor-pointer transition-colors ${
                      confirmDeleteId === "qtmpl"
                        ? "px-3 py-2 bg-red-600 text-white"
                        : "p-2 bg-red-50 hover:bg-red-100 text-red-500 hover:text-red-700"
                    }`}
                  >
                    {confirmDeleteId === "qtmpl" ? (
                      "Confirm?"
                    ) : (
                      <Trash2 size={15} />
                    )}
                  </button>
                )}
              </div>
            </div>

            {!selectedQTemplateId ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Please create or select a Questionnaire Template to manage its
                questions.
              </div>
            ) : (
              <QuestionsListPanel
                fields={fields}
                confirmDeleteId={confirmDeleteId}
                isReordering={isReordering}
                onAddQuestion={() => {
                  setFieldFormData({
                    id: 0,
                    label: "",
                    fieldType: "text",
                    options: "",
                    isRequired: true,
                    orderIndex: fields.length,
                  });
                  setShowFieldForm(true);
                }}
                onEditQuestion={editField}
                onDeleteQuestion={deleteField}
                onMoveQuestion={handleMoveQuestion}
              />
            )}
          </section>
        </div>
      )}

      {/* Client View Preview Modal */}
      {showClientPreview && activeTemplate && (
        <QuestionnaireClientPreview
          templateName={activeTemplate.Name}
          stepTitle={settings?.Step2_Title}
          stepSubtitle={settings?.Step2_Subtitle}
          fields={fields}
          onClose={() => setShowClientPreview(false)}
        />
      )}

      {/* Create Template Modal */}
      {showTemplateForm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowTemplateForm(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold m-0 text-slate-900">
                Create New Template
              </h2>
              <button
                type="button"
                onClick={() => setShowTemplateForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700 bg-transparent border-0 cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={createQTemplate} className="space-y-5">
              <div>
                <label className={labelClass}>Template Name</label>
                <input
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="e.g., Wedding Day Questionnaire"
                  className={inputClass}
                  required
                  autoFocus
                />
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowTemplateForm(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200/80 border-0 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 border-0 text-xs font-bold text-white cursor-pointer"
                >
                  Create Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Question Modal */}
      {showFieldForm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowFieldForm(false)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-2xl p-6 sm:p-7 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-extrabold m-0 text-slate-900">
                {fieldFormData.id ? "Edit Question" : "New Question"}
              </h2>
              <button
                type="button"
                onClick={() => setShowFieldForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700 bg-transparent border-0 cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={saveField} className="space-y-4">
              <div>
                <label className={labelClass}>Question Prompt</label>
                <input
                  value={fieldFormData.label}
                  onChange={(e) =>
                    setFieldFormData((p) => ({ ...p, label: e.target.value }))
                  }
                  placeholder="e.g. What is your photography style? (e.g., candid, editorial, classic)"
                  className={inputClass}
                  required
                />
                <p className="text-[11px] text-slate-400 mt-1 mb-0">
                  Tip: Wrap helper examples in parentheses like{" "}
                  <code>(e.g., candid, moody)</code> to display them cleanly
                  below the main prompt.
                </p>

                {fieldFormData.label.trim() && (
                  <div className="mt-2.5 rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Client Prompt Preview
                    </div>
                    <div className="text-xs font-bold text-slate-800">
                      {liveModalPromptPreview.prompt}
                      {fieldFormData.isRequired && (
                        <span className="text-red-500 ml-1">*</span>
                      )}
                    </div>
                    {liveModalPromptPreview.helper && (
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {liveModalPromptPreview.helper}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className={labelClass}>Answer Format</label>
                <select
                  value={fieldFormData.fieldType}
                  onChange={(e) =>
                    setFieldFormData((p) => ({
                      ...p,
                      fieldType: e.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="text">Short Answer</option>
                  <option value="textarea">Paragraph</option>
                  <option value="email">Email Address</option>
                  <option value="tel">Phone Number</option>
                  <option value="date">Date Picker</option>
                  <option value="select">Dropdown Menu</option>
                  <option value="checkbox">Checkbox (Yes/No)</option>
                </select>
              </div>

              {fieldFormData.fieldType === "select" && (
                <div>
                  <label className={labelClass}>
                    Options (comma separated)
                  </label>
                  <input
                    value={fieldFormData.options}
                    onChange={(e) =>
                      setFieldFormData((p) => ({
                        ...p,
                        options: e.target.value,
                      }))
                    }
                    placeholder="Option 1, Option 2, Option 3"
                    className={inputClass}
                    required
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700 cursor-pointer bg-slate-50 px-4 py-3 rounded-lg border border-slate-200">
                <input
                  type="checkbox"
                  checked={fieldFormData.isRequired}
                  onChange={(e) =>
                    setFieldFormData((p) => ({
                      ...p,
                      isRequired: e.target.checked,
                    }))
                  }
                  className="w-4 h-4"
                />
                <span>Client must answer this question</span>
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFieldForm(false)}
                  className="px-4 py-2.5 rounded-lg bg-transparent border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border-0 text-xs font-bold text-white cursor-pointer"
                >
                  Save Question
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Send Proposal Modal */}
      {showSendModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !isSending && setShowSendModal(false)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-2xl p-6 sm:p-7 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-slate-100 text-slate-900 inline-flex items-center justify-center">
                  <Send size={18} />
                </span>
                <h2 className="text-lg font-extrabold m-0 text-slate-900">
                  Send Booking Proposal
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSendModal(false)}
                disabled={isSending}
                className="p-1 text-slate-400 hover:text-slate-700 bg-transparent border-0 cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSendProposal} className="space-y-5">
              <div className="bg-slate-50 p-4 sm:p-5 rounded-xl border border-slate-200 space-y-4">
                <div>
                  <label className={labelClass}>Select Contact</label>
                  <select
                    value={sendFormData.contactId}
                    onChange={(e) =>
                      setSendFormData((p) => ({
                        ...p,
                        contactId: e.target.value,
                      }))
                    }
                    className={inputClass}
                    required
                  >
                    <option value="">-- Choose a Client --</option>
                    {contacts.map((c) => (
                      <option key={c.Contact_ID} value={c.Contact_ID}>
                        {c.Name} ({c.Email || "No email"})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Select Contract (Step 3)</label>
                  <select
                    value={sendFormData.contractId}
                    onChange={(e) =>
                      setSendFormData((p) => ({
                        ...p,
                        contractId: e.target.value,
                      }))
                    }
                    className={inputClass}
                    required
                  >
                    <option value="">-- Choose a Contract --</option>
                    {cTemplates.map((t) => (
                      <option key={t.Template_ID} value={t.Template_ID}>
                        {t.Name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Select Questionnaire (Step 2)
                  </label>
                  <select
                    value={sendFormData.questionnaireId}
                    onChange={(e) =>
                      setSendFormData((p) => ({
                        ...p,
                        questionnaireId: e.target.value,
                      }))
                    }
                    className={inputClass}
                    required
                  >
                    <option value="">-- Choose a Questionnaire --</option>
                    {qTemplates.map((t) => (
                      <option key={t.Template_ID} value={t.Template_ID}>
                        {t.Name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowSendModal(false)}
                  disabled={isSending}
                  className="px-4 py-2.5 rounded-lg bg-transparent border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSending}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 border-0 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  <Send size={14} />
                  <span>{isSending ? "Sending..." : "Send Email"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-fade-in fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-bold text-white ${
            toast.type === "success" ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          <span>{toast.type === "success" ? "✓" : "✕"}</span>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
