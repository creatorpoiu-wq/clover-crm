"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  Edit3,
  AlignLeft,
  List,
  Calendar,
  Type,
  CheckSquare,
  Mail,
  Phone,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Layers,
  ListOrdered,
} from "lucide-react";
import {
  QUESTION_SECTIONS,
  QuestionSectionId,
  QuestionnaireField,
  classifyQuestionSection,
  getAnswerFormatLabel,
  parseQuestionPrompt,
} from "@/lib/questionnaire-utils";

interface QuestionsListPanelProps {
  fields: QuestionnaireField[];
  confirmDeleteId: string | null;
  isReordering?: boolean;
  onAddQuestion: () => void;
  onEditQuestion: (field: QuestionnaireField) => void;
  onDeleteQuestion: (fieldId: number) => void;
  onMoveQuestion: (fromIndex: number, toIndex: number) => void;
}

function AnswerTypeIcon({ type }: { type: string }) {
  switch (type) {
    case "textarea":
      return <AlignLeft size={13} aria-hidden="true" />;
    case "select":
      return <List size={13} aria-hidden="true" />;
    case "date":
      return <Calendar size={13} aria-hidden="true" />;
    case "checkbox":
      return <CheckSquare size={13} aria-hidden="true" />;
    case "email":
      return <Mail size={13} aria-hidden="true" />;
    case "tel":
      return <Phone size={13} aria-hidden="true" />;
    default:
      return <Type size={13} aria-hidden="true" />;
  }
}

export default function QuestionsListPanel({
  fields,
  confirmDeleteId,
  isReordering = false,
  onAddQuestion,
  onEditQuestion,
  onDeleteQuestion,
  onMoveQuestion,
}: QuestionsListPanelProps) {
  const [viewMode, setViewMode] = useState<"ordered" | "grouped">("ordered");
  const [sectionFilter, setSectionFilter] = useState<"all" | QuestionSectionId>(
    "all"
  );
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const enrichedFields = useMemo(
    () =>
      fields.map((field, globalIdx) => ({
        field,
        globalIdx,
        parsed: parseQuestionPrompt(field.Label),
        section: classifyQuestionSection(field.Label),
      })),
    [fields]
  );

  const sectionCounts = useMemo(() => {
    const counts: Record<QuestionSectionId, number> = {
      core: 0,
      style_timeline: 0,
      family_moments: 0,
      other: 0,
    };
    enrichedFields.forEach((item) => {
      counts[item.section.id]++;
    });
    return counts;
  }, [enrichedFields]);

  const visibleItems = useMemo(() => {
    if (sectionFilter === "all") return enrichedFields;
    return enrichedFields.filter((item) => item.section.id === sectionFilter);
  }, [enrichedFields, sectionFilter]);

  const groupedSections = useMemo(() => {
    return QUESTION_SECTIONS.map((sec) => ({
      section: sec,
      items: visibleItems.filter((item) => item.section.id === sec.id),
    })).filter((g) => g.items.length > 0);
  }, [visibleItems]);

  const renderQuestionRow = (
    item: (typeof enrichedFields)[number],
    allowDrag: boolean
  ) => {
    const { field, globalIdx, parsed, section } = item;
    const isConfirmingDelete = confirmDeleteId === `field-${field.Field_ID}`;
    const isFirst = globalIdx === 0;
    const isLast = globalIdx === fields.length - 1;
    const selectOptions =
      field.Type === "select"
        ? (field.Options || "")
            .split(",")
            .map((o) => o.trim())
            .filter(Boolean)
        : [];

    return (
      <div
        key={field.Field_ID}
        draggable={allowDrag}
        onDragStart={() => {
          if (!allowDrag) return;
          setDraggedIdx(globalIdx);
        }}
        onDragOver={(e) => {
          if (!allowDrag) return;
          e.preventDefault();
          if (dragOverIdx !== globalIdx) setDragOverIdx(globalIdx);
        }}
        onDrop={(e) => {
          if (!allowDrag) return;
          e.preventDefault();
          if (draggedIdx !== null && draggedIdx !== globalIdx) {
            onMoveQuestion(draggedIdx, globalIdx);
          }
          setDraggedIdx(null);
          setDragOverIdx(null);
        }}
        onDragEnd={() => {
          setDraggedIdx(null);
          setDragOverIdx(null);
        }}
        className={`rounded-xl bg-white border p-4 sm:p-5 transition-all min-w-0 ${
          dragOverIdx === globalIdx && draggedIdx !== globalIdx
            ? "border-teal-500 ring-2 ring-teal-500/20"
            : "border-slate-200/90 hover:border-slate-300"
        } ${draggedIdx === globalIdx ? "opacity-50" : "opacity-100"}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 min-w-0">
          {/* Left: Grip + Order Number + Prompt & Badges */}
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="flex items-center gap-1.5 pt-0.5 shrink-0">
              {allowDrag && (
                <span
                  className="text-slate-300 hover:text-slate-500 cursor-grab active:cursor-grabbing"
                  title="Drag to reorder"
                  aria-hidden="true"
                >
                  <GripVertical size={15} />
                </span>
              )}
              <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md bg-slate-100 text-xs font-extrabold text-slate-500 tabular-nums">
                {globalIdx + 1}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <div className="text-[15px] font-bold text-slate-900 leading-snug break-words">
                  {parsed.prompt}
                  {field.Is_Required && (
                    <span
                      className="text-red-500 ml-1"
                      title="Required question"
                    >
                      *
                    </span>
                  )}
                </div>
                {parsed.helper && (
                  <p className="text-xs text-slate-500 mt-1 mb-0 leading-relaxed break-words">
                    {parsed.helper}
                  </p>
                )}
              </div>

              {/* Metadata Pills: Required/Optional + Answer Format + Section */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    field.Is_Required
                      ? "bg-rose-50 text-rose-700 border-rose-200/80"
                      : "bg-slate-50 text-slate-500 border-slate-200/80"
                  }`}
                >
                  {field.Is_Required ? "Required" : "Optional"}
                </span>

                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600">
                  <AnswerTypeIcon type={field.Type} />
                  <span>{getAnswerFormatLabel(field.Type, field.Options)}</span>
                </span>

                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${section.badgeClass}`}
                >
                  {section.shortLabel}
                </span>
              </div>

              {selectOptions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  {selectOptions.slice(0, 5).map((opt) => (
                    <span
                      key={opt}
                      className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200/70 text-[11px] text-slate-500"
                    >
                      {opt}
                    </span>
                  ))}
                  {selectOptions.length > 5 && (
                    <span className="text-[11px] text-slate-400">
                      +{selectOptions.length - 5} more
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Reorder + Edit + Delete Actions */}
          <div className="flex items-center justify-end gap-1.5 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50/70 overflow-hidden mr-1">
              <button
                type="button"
                disabled={isFirst || isReordering}
                onClick={() => onMoveQuestion(globalIdx, globalIdx - 1)}
                aria-label={`Move question ${globalIdx + 1} up`}
                title="Move up"
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-white bg-transparent border-0 border-r border-slate-200 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                disabled={isLast || isReordering}
                onClick={() => onMoveQuestion(globalIdx, globalIdx + 1)}
                aria-label={`Move question ${globalIdx + 1} down`}
                title="Move down"
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-white bg-transparent border-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <ArrowDown size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onEditQuestion(field)}
              aria-label={`Edit question ${globalIdx + 1}`}
              title="Edit question"
              className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-600 hover:text-slate-900 border-0 cursor-pointer transition-colors"
            >
              <Edit3 size={14} />
            </button>

            <button
              type="button"
              onClick={() => onDeleteQuestion(field.Field_ID)}
              aria-label={`Delete question ${globalIdx + 1}`}
              title="Delete question"
              className={`rounded-lg border-0 cursor-pointer font-bold text-xs transition-colors ${
                isConfirmingDelete
                  ? "px-2.5 py-1.5 bg-red-600 text-white"
                  : "p-2 bg-red-50 hover:bg-red-100 text-red-500 hover:text-red-700"
              }`}
            >
              {isConfirmingDelete ? "Confirm?" : <Trash2 size={14} />}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-6 bg-[#f8f9fb] space-y-5 min-w-0">
      {/* Toolbar: Heading + View Switcher + Add Question */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-base font-extrabold text-slate-900 m-0">
            Questions
          </h3>
          {isReordering && (
            <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
              Saving order...
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Ordered vs Grouped View Toggle */}
          {fields.length > 0 && (
            <div
              role="group"
              aria-label="Question list layout"
              className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode("ordered")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border-0 cursor-pointer transition-colors ${
                  viewMode === "ordered"
                    ? "bg-slate-900 text-white"
                    : "bg-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <ListOrdered size={13} />
                Ordered
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grouped")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold border-0 cursor-pointer transition-colors ${
                  viewMode === "grouped"
                    ? "bg-slate-900 text-white"
                    : "bg-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <Layers size={13} />
                By Section
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onAddQuestion}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-xs font-bold cursor-pointer shadow-2xs transition-colors"
          >
            <Plus size={15} />
            Add Question
          </button>
        </div>
      </div>

      {/* Category Filter Chips (when questions exist) */}
      {fields.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSectionFilter("all")}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
              sectionFilter === "all"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
            }`}
          >
            All ({fields.length})
          </button>
          {QUESTION_SECTIONS.filter((sec) => sectionCounts[sec.id] > 0).map(
            (sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() =>
                  setSectionFilter((prev) =>
                    prev === sec.id ? "all" : sec.id
                  )
                }
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                  sectionFilter === sec.id
                    ? "bg-teal-700 text-white border-teal-700"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                }`}
              >
                {sec.shortLabel} ({sectionCounts[sec.id]})
              </button>
            )
          )}
        </div>
      )}

      {/* List Content */}
      {fields.length === 0 ? (
        <div className="py-12 px-6 text-center text-sm text-slate-500 border-2 border-dashed border-slate-200 rounded-xl bg-white">
          No questions added yet. Start building your questionnaire!
        </div>
      ) : viewMode === "ordered" ? (
        <div className="space-y-3">
          {visibleItems.map((item) =>
            renderQuestionRow(item, sectionFilter === "all")
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedSections.map(({ section, items }) => (
            <div key={section.id} className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 m-0">
                    {section.title}
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-400">
                    ({items.length})
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {section.description}
                </span>
              </div>
              <div className="space-y-2.5">
                {items.map((item) => renderQuestionRow(item, false))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
