"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUp, CheckCircle2, Loader2, MessageSquare, ShoppingBag, Star, X } from "lucide-react";

interface GalleryEditorialFooterProps {
  slug: string;
  collectionTitle: string;
  companyName?: string;
  eventDateLabel?: string | null;
  studioUserId?: string | null;
  hasFloatingBar?: boolean;
}

export default function GalleryEditorialFooter({
  slug,
  collectionTitle,
  companyName,
  eventDateLabel,
  hasFloatingBar = false,
}: GalleryEditorialFooterProps) {
  const studioLabel = companyName || "Photography Studio";
  const currentYear = new Date().getFullYear();

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const resetAndClose = () => {
    setFeedbackOpen(false);
    setTimeout(() => {
      setSubmitted(false);
      setErrorMsg("");
      setMessage("");
      setRating(5);
    }, 200);
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg("");

    try {
      const res = await fetch("/api/gallery-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          rating,
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Could not send feedback. Please try again.");
      } else {
        setSubmitted(true);
      }
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <footer
        className={`border-t border-stone-200/90 bg-white ${
          hasFloatingBar ? "pb-28 sm:pb-24" : "pb-14"
        }`}
      >
        <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-14 text-center">
          {/* Studio Wordmark */}
          <p className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.32em] text-stone-900 mb-2">
            {studioLabel}
          </p>

          {/* Collection & Event Date */}
          <p className="text-xs uppercase tracking-[0.2em] text-stone-400 font-medium mb-7">
            {collectionTitle}
            {eventDateLabel ? `  •  ${eventDateLabel}` : ""}
          </p>

          {/* Subtle Editorial Navigation */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs font-semibold uppercase tracking-[0.16em] text-stone-600 mb-8">
            <Link
              href={`/gallery/${slug}/store`}
              className="inline-flex items-center gap-1.5 hover:text-stone-950 transition-colors"
            >
              <ShoppingBag size={13} aria-hidden="true" />
              Print Store
            </Link>

            <span className="text-stone-300 hidden sm:inline" aria-hidden="true">
              •
            </span>

            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setErrorMsg("");
                setFeedbackOpen(true);
              }}
              className="inline-flex items-center gap-1.5 hover:text-stone-950 transition-colors cursor-pointer uppercase tracking-[0.16em] bg-transparent border-0 p-0 text-inherit font-semibold"
            >
              <MessageSquare size={13} aria-hidden="true" />
              Feedback
            </button>

            <span className="text-stone-300 hidden sm:inline" aria-hidden="true">
              •
            </span>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="inline-flex items-center gap-1.5 hover:text-stone-950 transition-colors cursor-pointer uppercase tracking-[0.16em] bg-transparent border-0 p-0 text-inherit font-semibold"
            >
              <ArrowUp size={13} aria-hidden="true" />
              Back to Top
            </button>
          </div>

          {/* Hairline & Copyright */}
          <div className="w-12 h-px bg-stone-200 mx-auto mb-5" />
          <p className="text-[11px] text-stone-400 tracking-wide">
            &copy; {currentYear} {studioLabel}. All rights reserved.
          </p>
        </div>
      </footer>

      {/* Editorial Client Feedback Modal */}
      {feedbackOpen && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={resetAndClose}
          role="dialog"
          aria-modal="true"
          aria-label="Share Feedback"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#E6E3DC] shadow-2xl overflow-hidden text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E6E3DC] flex items-center justify-between gap-3">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-stone-500 m-0">
                  {studioLabel}
                </p>
                <h3 className="text-base font-bold text-[#1C1D22] m-0 mt-0.5">
                  Share Your Feedback
                </h3>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label="Close feedback modal"
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-stone-400 hover:text-stone-800 hover:bg-stone-100 bg-transparent border-0 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {submitted ? (
              <div className="p-8 text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 mx-auto mb-3 flex items-center justify-center">
                  <CheckCircle2 size={24} />
                </div>
                <h4 className="text-base font-bold text-[#1C1D22] m-0">
                  Thank you for your feedback!
                </h4>
                <p className="text-xs sm:text-sm text-[#6B6E76] mt-2 leading-relaxed">
                  Your thoughts on <span className="font-semibold text-[#1C1D22]">{collectionTitle}</span> have been sent directly to {studioLabel}.
                </p>
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="mt-5 px-6 py-2.5 rounded-full bg-[#1C1D22] hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-[0.12em] border-0 cursor-pointer"
                >
                  Back to Gallery
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitFeedback} className="p-6 space-y-4">
                <div>
                  <label className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#7C7F87] mb-2">
                    Your Experience
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} out of 5`}
                        className="p-1 bg-transparent border-0 cursor-pointer transition-transform hover:scale-110"
                      >
                        <Star
                          size={22}
                          className={
                            star <= rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-stone-300"
                          }
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#7C7F87] mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 rounded-xl border border-[#E6E3DC] bg-[#FAF9F6] focus:bg-white focus:border-[#1C1D22] focus:outline-none text-sm text-[#1C1D22]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#7C7F87] mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 rounded-xl border border-[#E6E3DC] bg-[#FAF9F6] focus:bg-white focus:border-[#1C1D22] focus:outline-none text-sm text-[#1C1D22]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#7C7F87] mb-1">
                    Feedback *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={`Share your thoughts about ${collectionTitle} or working with ${studioLabel}...`}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E6E3DC] bg-[#FAF9F6] focus:bg-white focus:border-[#1C1D22] focus:outline-none text-sm text-[#1C1D22] resize-none leading-relaxed"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs font-semibold text-red-600 m-0">{errorMsg}</p>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="px-4 py-2 rounded-full border border-[#E6E3DC] bg-white hover:bg-stone-50 text-xs font-semibold text-[#6B6E76] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !message.trim()}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#1C1D22] hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-[0.1em] border-0 cursor-pointer disabled:opacity-50"
                  >
                    {submitting && <Loader2 size={13} className="animate-spin" />}
                    <span>{submitting ? "Sending..." : "Send Feedback"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
