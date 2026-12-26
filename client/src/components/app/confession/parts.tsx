"use client";

import { type ReactNode, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { CategoryId } from "@/data/confession/types";
import {
  type Answer,
  type ConfessionSession,
  type PersonalNote,
  NOTE_MAX_CHARS,
  REFLECTION_MAX_CHARS,
} from "@/lib/confession";
import { cn } from "@/lib/utils";

type T = (key: string) => string;

/** "Sins against God", from the category id. */
export const categoryLabel = (t: T, category: CategoryId) => t(`confession.category_${category}`);

/** "Part 1", from the category's place among the person's parts (see partsFor). */
export const partLabel = (t: T, category: CategoryId, parts: CategoryId[]) =>
  t("confession.part").replace("{n}", String(parts.indexOf(category) + 1));

/** "Deletes itself in 5 days" / "…tomorrow" / "…today". */
export function expiryText(t: T, days: number): string {
  if (days <= 0) return t("confession.expires_today");
  if (days === 1) return t("confession.expires_tomorrow");
  return t("confession.expires_in").replace("{count}", String(days));
}

/** Back arrow + page title, as on the Bible "About" page. */
export function BackHeader({
  href,
  title,
  backLabel,
  children,
}: {
  href: string;
  title: string;
  backLabel: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <Link
        href={href}
        aria-label={backLabel}
        className="-ml-2 rounded-lg p-2 text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-5 w-5" />
      </Link>
      <h1 className="min-w-0 flex-1 font-ethiopic text-2xl font-bold leading-tight">{title}</h1>
      {children}
    </div>
  );
}

/**
 * The two big answers. Revisiting a question shows the earlier answer. An item
 * that asks whether a duty was done ("Have you kept…?") gets hints worded for
 * it: "Yes, I have" under Righteous, "No, I fell short" under Repenting.
 */
export function AnswerButtons({
  value,
  onAnswer,
  asksDuty = false,
  t,
  ethiopic,
}: {
  value?: Answer;
  onAnswer: (answer: Answer) => void;
  asksDuty?: boolean;
  t: T;
  ethiopic: boolean;
}) {
  const option = (answer: Answer, colours: string) => {
    const selected = value === answer;
    return (
      <button
        type="button"
        onClick={() => onAnswer(answer)}
        aria-pressed={selected}
        className={cn(
          "relative flex min-h-28 flex-col items-center justify-center gap-1 rounded-xl px-3 py-4 text-center shadow-sm transition-all active:scale-[0.98]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          colours,
          selected && "ring-4 ring-foreground/60 ring-offset-2 ring-offset-background",
          value && !selected && "opacity-60",
          ethiopic && "font-ethiopic"
        )}
      >
        {selected && <Check className="absolute right-2 top-2 h-5 w-5" aria-hidden />}
        <span className="text-lg font-bold uppercase tracking-wide">{t(`confession.${answer}`)}</span>
        <span className="text-xs opacity-90">{t(`confession.${answer}_hint${asksDuty ? "_duty" : ""}`)}</span>
      </button>
    );
  };

  return (
    <div className="grid grid-cols-2 gap-3">
      {option("righteous", "bg-success text-success-foreground hover:bg-success/90")}
      {option("repenting", "bg-destructive text-destructive-foreground hover:bg-destructive/90")}
    </div>
  );
}

/** The person's parts (three, plus Married's and servants' own), ticked off as they're finished. */
export function CategoryChecklist({
  parts,
  done,
  current,
  t,
  ethiopic,
}: {
  parts: CategoryId[];
  done: Set<CategoryId>;
  current?: CategoryId;
  t: T;
  ethiopic: boolean;
}) {
  return (
    <ol className="divide-y rounded-xl border bg-card">
      {parts.map((category, i) => (
        <li
          key={category}
          className={cn(
            "flex items-center justify-between gap-3 px-4 py-3",
            current === category && "font-semibold text-primary",
            ethiopic && "font-ethiopic"
          )}
        >
          <span>
            {i + 1}. {categoryLabel(t, category)}
          </span>
          {done.has(category) && (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success text-success-foreground">
              <Check className="h-4 w-4" aria-hidden />
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

/** A note on one item of the list: shown, added or edited in place. */
export function ItemNote({
  note,
  onChange,
  t,
  ethiopic,
}: {
  note: string;
  onChange: (text: string) => void;
  t: T;
  ethiopic: boolean;
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <div className="space-y-2">
        <Textarea
          autoFocus
          value={note}
          onChange={(e) => onChange(e.target.value)}
          maxLength={NOTE_MAX_CHARS}
          rows={3}
          autoComplete="off"
          placeholder={t("confession.note_placeholder")}
          aria-label={t("confession.note_placeholder")}
          className={cn("bg-background", ethiopic && "font-ethiopic")}
        />
        <div className="flex justify-end">
          <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>
            <Check />
            {t("confession.note_done")}
          </Button>
        </div>
      </div>
    );
  }

  return note ? (
    <div className="flex items-start gap-2">
      <p className={cn("flex-1 whitespace-pre-wrap border-l-2 border-primary/50 pl-3 text-sm italic text-muted-foreground", ethiopic && "font-ethiopic")}>
        {note}
      </p>
      <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => setEditing(true)} aria-label={t("confession.edit_note")}>
        <Pencil />
      </Button>
    </div>
  ) : (
    <Button size="sm" variant="ghost" className="-ml-3 h-7 text-muted-foreground" onClick={() => setEditing(true)}>
      <Plus />
      {t("confession.add_note")}
    </Button>
  );
}

/**
 * The two personal notes from the end of the client's planner: what the person
 * noticed, and what they want to discuss with their Father of repentance.
 * Kept on this phone only, like the answers.
 */
export function PersonalNotes({
  session,
  onChange,
  t,
  ethiopic,
}: {
  session: ConfessionSession;
  onChange: (field: PersonalNote, text: string) => void;
  t: T;
  ethiopic: boolean;
}) {
  const fields: { field: PersonalNote; label: string }[] = [
    { field: "reflection", label: t("confession.noticed") },
    { field: "forFather", label: t("confession.for_father") },
  ];
  return (
    <div className={cn("space-y-4", ethiopic && "font-ethiopic")}>
      <div>
        <p className="font-semibold">{t("confession.personal_notes")}</p>
        <p className="text-xs text-muted-foreground">{t("confession.personal_notes_hint")}</p>
      </div>
      {fields.map(({ field, label }) => (
        <div key={field} className="space-y-1.5">
          <label htmlFor={`note-${field}`} className="block text-sm font-medium">
            {label}
          </label>
          <Textarea
            id={`note-${field}`}
            value={session[field]}
            onChange={(e) => onChange(field, e.target.value)}
            maxLength={REFLECTION_MAX_CHARS}
            rows={4}
            autoComplete="off"
            className={cn(ethiopic && "font-ethiopic")}
          />
        </div>
      ))}
    </div>
  );
}
