"use client";

import { useState, useEffect, useMemo, Suspense, useRef } from "react";
import { createClient } from "@/utils/supabase/client";
import {
  ArrowLeft,
  Check,
  FileText,
  Save,
  Send,
  Sparkles,
  User,
  AlertTriangle,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CAMPAIGN_STARTER_TEMPLATES,
  type CampaignStarterTemplate,
} from "@/lib/campaign-templates";
import CampaignEmailComposer from "@/components/marketing/CampaignEmailComposer";
import CampaignAudienceCard from "@/components/marketing/CampaignAudienceCard";

function CampaignBuilder() {
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const searchParams = useSearchParams();
  const draftId = searchParams.get("draftId");
  const duplicateId = searchParams.get("duplicateId");
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(
    draftId || null
  );

  const [audienceType, setAudienceType] = useState<"all" | "pipeline" | "tags">(
    "all"
  );
  const [selectedStages, setSelectedStages] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [availableTags, setAvailableTags] = useState<string[]>([]);

  const [isSending, setIsSending] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [totalEmailableContacts, setTotalEmailableContacts] = useState<
    number | null
  >(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState("");

  const subjectInputRef = useRef<HTMLInputElement>(null);
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        name,
        subject,
        body,
        audienceType,
        selectedStages: [...selectedStages].sort(),
        selectedTags: [...selectedTags].sort(),
      }),
    [name, subject, body, audienceType, selectedStages, selectedTags]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!savedSnapshot) {
      return Boolean(name.trim() || subject.trim() || body.trim());
    }
    return currentSnapshot !== savedSnapshot;
  }, [savedSnapshot, currentSnapshot, name, subject, body]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    fetchTagsAndBaseCount();
    if (draftId || duplicateId) {
      fetchCampaign((draftId || duplicateId) as string);
    } else {
      setSavedSnapshot(
        JSON.stringify({
          name: "",
          subject: "",
          body: "",
          audienceType: "all",
          selectedStages: [],
          selectedTags: [],
        })
      );
    }
  }, [draftId, duplicateId]);

  useEffect(() => {
    calculateAudienceSize();
  }, [audienceType, selectedStages, selectedTags]);

  const fetchCampaign = async (id: string) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("Marketing_Campaigns")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (data) {
      const loadedName = duplicateId ? `${data.name} (Copy)` : data.name || "";
      const loadedSubject = data.subject || "";
      const loadedBody = data.body_html || "";

      let loadedType: "all" | "pipeline" | "tags" = "all";
      let loadedStages: string[] = [];
      let loadedTags: string[] = [];

      const criteria = data.audience_criteria;
      if (criteria) {
        if (criteria.type === "pipeline") {
          loadedType = "pipeline";
          loadedStages = Array.isArray(criteria.value)
            ? criteria.value.filter(Boolean)
            : criteria.value
              ? [criteria.value]
              : [];
        } else if (criteria.type === "tags") {
          loadedType = "tags";
          loadedTags = Array.isArray(criteria.value)
            ? criteria.value.filter(Boolean)
            : criteria.value
              ? [criteria.value]
              : [];
        }
      }

      setName(loadedName);
      setSubject(loadedSubject);
      setBody(loadedBody);
      setAudienceType(loadedType);
      setSelectedStages(loadedStages);
      setSelectedTags(loadedTags);

      setSavedSnapshot(
        JSON.stringify({
          name: loadedName,
          subject: loadedSubject,
          body: loadedBody,
          audienceType: loadedType,
          selectedStages: [...loadedStages].sort(),
          selectedTags: [...loadedTags].sort(),
        })
      );
    }
  };

  const fetchTagsAndBaseCount = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("Contacts")
      .select("Tags, Email")
      .eq("user_id", user.id);

    if (data) {
      const tagsSet = new Set<string>();
      let emailable = 0;
      data.forEach((c: any) => {
        if (c.Email && String(c.Email).trim() !== "") emailable += 1;
        if (c.Tags && Array.isArray(c.Tags)) {
          c.Tags.forEach((t: string) => {
            const clean = String(t).trim();
            if (clean) tagsSet.add(clean);
          });
        } else if (c.Tags && typeof c.Tags === "string") {
          c.Tags.split(",")
            .map((t: string) => t.trim())
            .filter(Boolean)
            .forEach((t: string) => tagsSet.add(t));
        }
      });
      setAvailableTags(Array.from(tagsSet).sort((a, b) => a.localeCompare(b)));
      setTotalEmailableContacts(emailable);
    }
  };

  const calculateAudienceSize = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    let query = supabase
      .from("Contacts")
      .select("Contact_ID", { count: "exact", head: true })
      .eq("user_id", user.id)
      .not("Email", "is", null)
      .neq("Email", "");

    if (audienceType === "pipeline") {
      if (selectedStages.length === 0) {
        setPreviewCount(0);
        return;
      }
      const { data: inquiries } = await supabase
        .from("Inquiries")
        .select("Contact_ID")
        .eq("user_id", user.id)
        .in("Pipeline_Stage", selectedStages);

      const distinctContactIds = Array.from(
        new Set((inquiries || []).map((i: any) => i.Contact_ID).filter(Boolean))
      );
      if (distinctContactIds.length === 0) {
        setPreviewCount(0);
        return;
      }
      const { count } = await query.in("Contact_ID", distinctContactIds);
      setPreviewCount(count ?? 0);
      return;
    }

    if (audienceType === "tags") {
      if (selectedTags.length === 0) {
        setPreviewCount(0);
        return;
      }
      if (selectedTags.length === 1) {
        query = query.ilike("Tags", `%${selectedTags[0]}%`);
      } else {
        const orExpr = selectedTags
          .map((t) => `Tags.ilike.%${t.replace(/[,()]/g, "")}%`)
          .join(",");
        query = query.or(orExpr);
      }
    }

    const { count } = await query;
    setPreviewCount(count ?? 0);
  };

  const buildAudienceCriteria = () => {
    if (audienceType === "pipeline") {
      return {
        type: "pipeline",
        value: selectedStages.length === 1 ? selectedStages[0] : selectedStages,
      };
    }
    if (audienceType === "tags") {
      return {
        type: "tags",
        value: selectedTags.length === 1 ? selectedTags[0] : selectedTags,
      };
    }
    return { type: "all", value: "all" };
  };

  const readiness = {
    hasName: Boolean(name.trim()),
    hasSubject: Boolean(subject.trim()),
    hasBody: Boolean(body.trim()),
    hasAudienceSelection:
      audienceType === "all" ||
      (audienceType === "pipeline" && selectedStages.length > 0) ||
      (audienceType === "tags" && selectedTags.length > 0),
    hasRecipients: previewCount === null ? true : previewCount > 0,
  };

  const handleApplyTemplate = (tpl: CampaignStarterTemplate) => {
    if (
      (name.trim() || subject.trim() || body.trim()) &&
      !confirm("Replace current campaign draft with this starter template?")
    ) {
      return;
    }
    setName(tpl.name);
    setSubject(tpl.subject);
    setBody(tpl.body);
    setShowTemplates(false);
    setError("");
    showToast(`Applied "${tpl.label}" template`);
  };

  const handleInsertNameInSubject = () => {
    const el = subjectInputRef.current;
    if (!el) {
      setSubject((prev) => `${prev}[Name]`);
      return;
    }
    const start = el.selectionStart ?? subject.length;
    const end = el.selectionEnd ?? subject.length;
    const next = `${subject.slice(0, start)}[Name]${subject.slice(end)}`;
    setSubject(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + 6;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSend = async () => {
    if (!readiness.hasName || !readiness.hasSubject || !readiness.hasBody) {
      setError(
        "Please complete the Internal Campaign Name, Email Subject, and Email Body before sending."
      );
      return;
    }
    if (audienceType === "pipeline" && selectedStages.length === 0) {
      setError("Please select at least one pipeline stage.");
      return;
    }
    if (audienceType === "tags" && selectedTags.length === 0) {
      setError("Please select at least one contact tag.");
      return;
    }
    if (previewCount === 0) {
      setError("No emailable contacts match the current audience selection.");
      return;
    }

    setIsSending(true);
    setError("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const res = await fetch("/api/marketing/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user?.id,
          name,
          subject,
          bodyHtml: body,
          audienceCriteria: buildAudienceCriteria(),
        }),
      });

      const data = await res.json();
      if (data.success) {
        if (currentDraftId) {
          await supabase
            .from("Marketing_Campaigns")
            .delete()
            .eq("id", currentDraftId);
        }

        setSuccess(true);
        setTimeout(() => {
          router.push("/dashboard/marketing");
        }, 2000);
      } else {
        setError(data.error || "Failed to send campaign.");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSending(false);
    }
  };

  const handleSaveDraft = async () => {
    setIsSavingDraft(true);
    setError("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const res = await fetch("/api/marketing/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user?.id,
          draftId: currentDraftId,
          name,
          subject,
          bodyHtml: body,
          audienceCriteria: buildAudienceCriteria(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setCurrentDraftId(data.draft.id);
        setSavedSnapshot(currentSnapshot);
        showToast("Draft saved");
      } else {
        setError(data.error || "Failed to save draft.");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSavingDraft(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-[60dvh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mb-5">
          <Send size={28} />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900 mb-2">
          Campaign Sent Successfully!
        </h2>
        <p className="text-sm text-slate-500 max-w-md">
          Your campaign is being delivered to your selected audience. Redirecting back to Campaigns…
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto animate-fade-in overflow-x-clip">
      {/* Back Nav */}
      <div className="mb-4">
        <Link
          href="/dashboard/marketing"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft size={15} /> Back to Campaigns
        </Link>
      </div>

      {/* Page Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="page-title !mb-0">
              {currentDraftId ? "Edit Campaign Draft" : "Create Campaign"}
            </h1>
            {hasUnsavedChanges ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Unsaved changes
              </span>
            ) : (
              currentDraftId && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                  <Check size={11} /> Draft saved
                </span>
              )
            )}
          </div>
          <p className="page-subtitle !mb-0 mt-1">
            Compose an email campaign, preview personalization, and target contacts by stage or tag.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowTemplates((prev) => !prev)}
            className={`btn btn-outline !py-2 !px-3 text-xs inline-flex items-center gap-1.5 ${
              showTemplates ? "border-teal-600 bg-teal-50/50 text-teal-800" : ""
            }`}
          >
            <Sparkles size={14} /> Starter Templates
          </button>

          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={isSavingDraft || isSending}
            className="btn btn-outline !py-2 !px-3.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Save size={14} /> {isSavingDraft ? "Saving..." : "Save Draft"}
          </button>

          <button
            type="button"
            onClick={handleSend}
            disabled={isSending || isSavingDraft}
            className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Send size={14} /> {isSending ? "Sending..." : "Send Campaign"}
          </button>
        </div>
      </div>

      {/* Collapsible Starter Templates Drawer */}
      {showTemplates && (
        <div className="crm-card p-4 sm:p-5 mb-5 bg-slate-50/70">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 m-0">
                Photography Campaign Starter Templates
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5 mb-0">
                Click any template to populate your campaign name, subject, and body copy.
              </p>
            </div>
            <Link
              href="/dashboard/templates"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 inline-flex items-center gap-1"
            >
              <FileText size={13} /> Manage Email Templates
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {CAMPAIGN_STARTER_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleApplyTemplate(tpl)}
                className="group p-3.5 rounded-xl bg-white border border-slate-200 hover:border-teal-500 text-left transition-all cursor-pointer flex flex-col justify-between gap-2"
              >
                <div>
                  <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold uppercase tracking-wider mb-1.5">
                    {tpl.badge}
                  </span>
                  <div className="text-xs font-bold text-slate-900 group-hover:text-teal-800">
                    {tpl.label}
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 mb-0">
                    {tpl.subject}
                  </p>
                </div>
                <span className="text-[11px] font-bold text-teal-700">
                  Insert Template →
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-medium flex items-center gap-2.5">
          <AlertTriangle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Responsive Two-Column Builder Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-5 items-start">
        {/* Left Column: Campaign Fields & Guided Email Composer */}
        <div className="space-y-4 min-w-0">
          {/* Internal Campaign Name */}
          <div className="crm-card p-4 sm:p-5">
            <label
              htmlFor="campaign-name"
              className="block text-sm font-bold text-slate-900 mb-1.5"
            >
              Internal Campaign Name
            </label>
            <input
              id="campaign-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Summer Mini Sessions Promo"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm text-slate-900 bg-white"
            />
            <p className="text-[11px] text-slate-400 mt-1.5 mb-0">
              Only visible inside Clover for tracking your sent campaigns.
            </p>
          </div>

          {/* Email Subject */}
          <div className="crm-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="campaign-subject"
                className="block text-sm font-bold text-slate-900 m-0"
              >
                Email Subject
              </label>
              <button
                type="button"
                onClick={handleInsertNameInSubject}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-[11px] font-bold cursor-pointer transition-colors"
              >
                <User size={11} /> + [Name]
              </button>
            </div>
            <input
              id="campaign-subject"
              ref={subjectInputRef}
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Limited time offer inside!"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-teal-600 focus:outline-none text-sm text-slate-900 bg-white"
            />
          </div>

          {/* Guided Email Body Composer + Live Preview */}
          <CampaignEmailComposer
            subject={subject}
            body={body}
            onChangeBody={setBody}
            sampleName="Jodi"
          />
        </div>

        {/* Right Column: Audience Selection & Pre-Send Readiness */}
        <CampaignAudienceCard
          audienceType={audienceType}
          selectedStages={selectedStages}
          selectedTags={selectedTags}
          availableTags={availableTags}
          previewCount={previewCount}
          totalEmailableContacts={totalEmailableContacts}
          onChangeAudienceType={setAudienceType}
          onToggleStage={(stage) =>
            setSelectedStages((prev) =>
              prev.includes(stage)
                ? prev.filter((s) => s !== stage)
                : [...prev, stage]
            )
          }
          onSetStages={setSelectedStages}
          onToggleTag={(tag) =>
            setSelectedTags((prev) =>
              prev.includes(tag)
                ? prev.filter((t) => t !== tag)
                : [...prev, tag]
            )
          }
          onSetTags={setSelectedTags}
          readiness={readiness}
        />
      </div>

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

export default function NewCampaign() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[1160px] mx-auto p-6 text-sm text-slate-500">
          Loading campaign builder…
        </div>
      }
    >
      <CampaignBuilder />
    </Suspense>
  );
}
