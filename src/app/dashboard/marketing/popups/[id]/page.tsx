"use client";

import { useState, useEffect, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import {
  AlertTriangle,
  ArrowLeft,
  Code,
  Mail,
  Save,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  normalizeHexColor,
  type PopupDisplayFrequency,
  type PopupLayout,
} from "@/lib/popup-utils";
import PopupLivePreview from "@/components/marketing/PopupLivePreview";
import PopupStyleControls from "@/components/marketing/PopupStyleControls";

export default function PopupEditor() {
  const params = useParams();
  const isNew = params.id === "new";
  const popupId = params.id as string;

  // Content & Internal Settings (empty by default so example placeholders never accidentally save)
  const [internalName, setInternalName] = useState("");
  const [headline, setHeadline] = useState("");
  const [description, setDescription] = useState("");
  const [buttonText, setButtonText] = useState("Subscribe");
  const [buttonColor, setButtonColor] = useState("#3b82f6");

  // Display Rules
  const [delaySeconds, setDelaySeconds] = useState(3);
  const [displayFrequency, setDisplayFrequency] =
    useState<PopupDisplayFrequency>("session");
  const [dismissDays, setDismissDays] = useState(7);

  // Media, Layout & Typography
  const [imageUrl, setImageUrl] = useState("");
  const [modalRadius, setModalRadius] = useState("16px");
  const [buttonRadius, setButtonRadius] = useState("8px");
  const [layout, setLayout] = useState<PopupLayout>("image-top");
  const [fontHeader, setFontHeader] = useState("Forum");
  const [fontBody, setFontBody] = useState("Alata");
  const [fontHeaderSize, setFontHeaderSize] = useState("32px");
  const [fontBodySize, setFontBodySize] = useState("15px");
  const [active, setActive] = useState(true);

  const [isLoading, setIsLoading] = useState(!isNew);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  useEffect(() => {
    if (!isNew && popupId) {
      loadPopup(popupId);
    }
  }, [isNew, popupId]);

  const loadPopup = async (id: string) => {
    try {
      const { data, error: loadErr } = await supabase
        .from("Marketing_Popups")
        .select("*")
        .eq("id", id)
        .single();
      if (loadErr) throw loadErr;
      if (data) {
        setInternalName(data.internal_name || "");
        setHeadline(data.headline || "");
        setDescription(data.description || "");
        setButtonText(data.button_text || "Subscribe");
        setButtonColor(data.button_color || "#3b82f6");
        setDelaySeconds(typeof data.delay_seconds === "number" ? data.delay_seconds : 3);
        setImageUrl(data.image_url || "");
        setModalRadius(data.modal_radius || "16px");
        setButtonRadius(data.button_radius || "8px");
        setLayout((data.layout as PopupLayout) || "image-top");
        setFontHeader(data.font_header || "Forum");
        setFontBody(data.font_body || "Alata");
        setFontHeaderSize(data.font_header_size || "32px");
        setFontBodySize(data.font_body_size || "15px");
        setActive(data.active !== false);

        // Load display frequency from DB if present, else local preference
        if (data.display_frequency) {
          setDisplayFrequency(data.display_frequency as PopupDisplayFrequency);
          if (data.dismiss_days) setDismissDays(Number(data.dismiss_days) || 7);
        } else if (typeof window !== "undefined") {
          try {
            const rawPref = localStorage.getItem(`popup_display_rule_${id}`);
            if (rawPref) {
              const parsed = JSON.parse(rawPref);
              if (parsed.displayFrequency) setDisplayFrequency(parsed.displayFrequency);
              if (parsed.dismissDays) setDismissDays(Number(parsed.dismissDays) || 7);
            }
          } catch {
            // Ignore invalid storage
          }
        }
      }
    } catch {
      setError("Failed to load popup.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    const cleanInternalName = internalName.trim();
    const cleanHeadline = headline.trim();
    const cleanDescription = description.trim();
    const cleanButtonText = buttonText.trim() || "Subscribe";
    const cleanButtonColor = normalizeHexColor(buttonColor) || "#3b82f6";

    if (!cleanInternalName || !cleanHeadline) {
      setError("Internal Popup Name and Headline are required before saving.");
      return;
    }

    setIsSaving(true);
    setError("");

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const payload = {
        user_id: user.id,
        internal_name: cleanInternalName,
        headline: cleanHeadline,
        description: cleanDescription,
        button_text: cleanButtonText,
        button_color: cleanButtonColor,
        delay_seconds: Math.max(0, Number(delaySeconds) || 0),
        image_url: imageUrl,
        modal_radius: modalRadius,
        button_radius: buttonRadius,
        layout,
        font_header: fontHeader.trim() || "Forum",
        font_body: fontBody.trim() || "Alata",
        font_header_size: fontHeaderSize.trim() || "32px",
        font_body_size: fontBodySize.trim() || "15px",
        active,
      };

      let savedId = popupId;

      if (isNew) {
        const { data: inserted, error: insertError } = await supabase
          .from("Marketing_Popups")
          .insert(payload)
          .select("id")
          .single();
        if (insertError) throw insertError;
        if (inserted?.id) savedId = inserted.id;
      } else {
        const { error: updateError } = await supabase
          .from("Marketing_Popups")
          .update(payload)
          .eq("id", popupId);
        if (updateError) throw updateError;
      }

      // Persist display rule preference locally & best-effort to optional DB columns
      if (savedId && savedId !== "new") {
        if (typeof window !== "undefined") {
          localStorage.setItem(
            `popup_display_rule_${savedId}`,
            JSON.stringify({ displayFrequency, dismissDays })
          );
        }
        try {
          await supabase
            .from("Marketing_Popups")
            .update({
              display_frequency: displayFrequency,
              dismiss_days: dismissDays,
            } as any)
            .eq("id", savedId);
        } catch {
          // Optional columns may not exist in older schemas; core save already succeeded
        }
      }

      router.push("/dashboard/marketing?tab=popups");
    } catch (err: any) {
      setError(err.message || "Failed to save popup.");
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-[1220px] mx-auto animate-fade-in overflow-x-clip">
      {/* Top Breadcrumb & Quick Shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <Link
          href="/dashboard/marketing?tab=popups"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft size={15} /> Back to Marketing
        </Link>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href="/dashboard/forms"
            className="btn btn-outline !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1.5"
          >
            <Code size={13} /> Forms
          </Link>
          <Link
            href="/dashboard/marketing"
            className="btn btn-outline !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1.5"
          >
            <Mail size={13} /> Email Campaigns
          </Link>
        </div>
      </div>

      {/* Page Header & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h1 className="page-title !mb-1">
            {isNew ? "Create Lead Popup" : "Edit Lead Popup"}
          </h1>
          <p className="page-subtitle !mb-0">
            Design an embeddable website popup that captures visitors straight into Contacts and Email Campaigns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
              active
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-white border-slate-200 text-slate-600"
            }`}
          >
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 cursor-pointer"
            />
            <span>Active</span>
          </label>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isLoading}
            className="btn btn-primary !py-2 !px-4 text-xs inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Save size={15} />
            {isSaving ? "Saving..." : "Save Popup"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-medium flex items-center gap-2.5">
          <AlertTriangle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px] gap-6 animate-pulse">
          <div className="space-y-5">
            <div className="crm-card h-56 bg-slate-100" />
            <div className="crm-card h-96 bg-slate-100" />
          </div>
          <div className="crm-card h-[500px] bg-slate-100" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px] gap-6 items-start">
          {/* Left Column: Editor Cards */}
          <div className="space-y-5 min-w-0">
            {/* Internal Settings & Display Rules */}
            <section className="crm-card p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={16} className="text-teal-700" />
                <h2 className="text-base font-extrabold text-slate-900 m-0">
                  Internal Settings
                </h2>
              </div>

              <div>
                <label
                  htmlFor="popup-internal-name"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Popup Name (For your eyes only) <span className="text-red-500">*</span>
                </label>
                <input
                  id="popup-internal-name"
                  type="text"
                  value={internalName}
                  onChange={(e) => setInternalName(e.target.value)}
                  placeholder="e.g. Summer Mini Sessions Offer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm text-slate-900 bg-white"
                />
                <p className="text-[11px] text-slate-400 mt-1 mb-0">
                  Also used to tag captured leads in Contacts (e.g. &ldquo;Popup:{" "}
                  {internalName.trim() || "Summer Mini Sessions Offer"}&rdquo;).
                </p>
              </div>

              {/* Show Delay + Frequency / Dismissal Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                <div>
                  <label
                    htmlFor="popup-delay"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                  >
                    Show Delay (Seconds)
                  </label>
                  <input
                    id="popup-delay"
                    type="number"
                    min={0}
                    max={120}
                    value={delaySeconds}
                    onChange={(e) =>
                      setDelaySeconds(Math.max(0, parseInt(e.target.value, 10) || 0))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm text-slate-900 bg-white"
                  />
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    {[0, 3, 5, 10].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setDelaySeconds(sec)}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                          delaySeconds === sec
                            ? "bg-teal-700 border-teal-700 text-white"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        {sec === 0 ? "Instant" : `${sec}s`}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="popup-frequency"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                  >
                    Display Frequency
                  </label>
                  <select
                    id="popup-frequency"
                    value={displayFrequency}
                    onChange={(e) =>
                      setDisplayFrequency(e.target.value as PopupDisplayFrequency)
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-teal-600 focus:outline-none text-sm text-slate-900"
                  >
                    <option value="session">Once per browser session</option>
                    <option value="days">After set number of days</option>
                    <option value="always">Every visit (until subscribed)</option>
                  </select>

                  {displayFrequency === "days" ? (
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-xs text-slate-500">Re-show after</span>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={dismissDays}
                        onChange={(e) =>
                          setDismissDays(Math.max(1, parseInt(e.target.value, 10) || 1))
                        }
                        aria-label="Days before re-showing popup"
                        className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-xs text-center font-semibold text-slate-900"
                      />
                      <span className="text-xs text-slate-500">days</span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 mt-2 mb-0">
                      {displayFrequency === "session"
                        ? "Dismissed visitors won't see it again during the same visit."
                        : "Always hides automatically once a visitor submits their email."}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Design & Content + Layout, Styling & Typography */}
            <section className="crm-card p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 m-0">
                  Design &amp; Content
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                  Placeholder examples are only shown in preview — enter your own copy to save.
                </p>
              </div>

              <div>
                <label
                  htmlFor="popup-headline"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Headline <span className="text-red-500">*</span>
                </label>
                <input
                  id="popup-headline"
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. Get 10% off your first session!"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm text-slate-900 bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="popup-description"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Description (Optional)
                </label>
                <textarea
                  id="popup-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Join our studio list and receive seasonal mini-session dates first."
                  rows={3}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm text-slate-900 bg-white resize-y"
                />
              </div>

              <div>
                <label
                  htmlFor="popup-button-text"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Button Text
                </label>
                <input
                  id="popup-button-text"
                  type="text"
                  value={buttonText}
                  onChange={(e) => setButtonText(e.target.value)}
                  placeholder="Subscribe"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 focus:outline-none text-sm text-slate-900 bg-white"
                />
              </div>

              <PopupStyleControls
                buttonColor={buttonColor}
                onChangeButtonColor={setButtonColor}
                imageUrl={imageUrl}
                onChangeImageUrl={setImageUrl}
                layout={layout}
                onChangeLayout={setLayout}
                modalRadius={modalRadius}
                onChangeModalRadius={setModalRadius}
                buttonRadius={buttonRadius}
                onChangeButtonRadius={setButtonRadius}
                fontHeader={fontHeader}
                onChangeFontHeader={setFontHeader}
                fontBody={fontBody}
                onChangeFontBody={setFontBody}
                fontHeaderSize={fontHeaderSize}
                onChangeFontHeaderSize={setFontHeaderSize}
                fontBodySize={fontBodySize}
                onChangeFontBodySize={setFontBodySize}
              />
            </section>
          </div>

          {/* Right Column: Sticky Reactive Live Preview & Lead Flow */}
          <PopupLivePreview
            internalName={internalName}
            headline={headline}
            description={description}
            buttonText={buttonText}
            buttonColor={buttonColor}
            imageUrl={imageUrl}
            layout={layout}
            modalRadius={modalRadius}
            buttonRadius={buttonRadius}
            fontHeader={fontHeader}
            fontBody={fontBody}
            fontHeaderSize={fontHeaderSize}
            fontBodySize={fontBodySize}
            active={active}
            delaySeconds={delaySeconds}
            displayFrequency={displayFrequency}
            dismissDays={dismissDays}
          />
        </div>
      )}
    </div>
  );
}
