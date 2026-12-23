"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  OTHER_KEY,
  OTHER_PREFIX,
  MAX_OTHER_LENGTH,
  isOtherEntry,
  getOtherText,
  stripEmptyOther,
} from "@/lib/activities";

interface SubOption {
  key: string;
  label: string;
}

interface ActivityCardProps {
  label: string;
  icon: React.ReactNode;
  selections: string[];
  options: SubOption[];
  onChange: (next: string[]) => void;
  onChangeText?: (next: string[]) => void;
  onConfirm: () => void;
  onSkip: () => void;
  isActive: boolean;
  isCompleted: boolean;
  stepNumber: number;
  totalSteps: number;
  confirmLabel?: string;
  skipLabel?: string;
  otherPlaceholder?: string;
  notDoneLabel?: string;
}

export default function ActivityCard({
  label,
  icon,
  selections,
  options,
  onChange,
  onChangeText,
  onConfirm,
  onSkip,
  isActive,
  isCompleted,
  stepNumber,
  totalSteps,
  confirmLabel = "Confirm",
  skipLabel = "Skip",
  otherPlaceholder = "What did you do?",
  notDoneLabel = "Not done yet",
}: ActivityCardProps) {
  // Hooks run before the early returns below (React's rules of hooks)
  const { t } = useLocale();

  // ── Upcoming (hidden) ─────────────────────────
  if (!isActive && !isCompleted) return null;

  // ── Completed/skipped (compact) ───────────────
  if (isCompleted) {
    const done = selections.length > 0;
    return (
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: "auto" }}
        className="relative"
      >
        <div
          className={cn(
            "flex items-center gap-3 rounded-xl border p-3",
            done ? "border-success/20 bg-success/5" : "border-border/20 bg-accent/5"
          )}
        >
          <div
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
              done ? "bg-success shadow-[0_0_6px_hsl(var(--success)_/_0.35)]" : "bg-accent/20"
            )}
          >
            {done ? (
              <Check className="h-4 w-4 text-success-foreground" />
            ) : (
              <span className="h-2.5 w-2.5 rounded-full bg-accent/40" />
            )}
          </div>
          <span
            className={cn(
              "font-ethiopic text-sm font-medium",
              done ? "text-success" : "text-muted-foreground"
            )}
          >
            {label}
          </span>
          <span
            className={cn(
              "ml-auto text-xs",
              done ? "text-success/70" : "italic text-muted-foreground/70"
            )}
          >
            {done
              ? t("today.selected_count").replace("{count}", String(selections.length))
              : notDoneLabel}
          </span>
        </div>
      </motion.div>
    );
  }

  // ── Active (full card) ────────────────────────
  const otherSelected = selections.some(isOtherEntry);
  const otherText = getOtherText(selections);

  const toggle = (optKey: string) => {
    if (optKey === OTHER_KEY) {
      // Toggle Other: remove all Other entries if already selected, else add empty prefix
      onChange(
        otherSelected
          ? selections.filter((s) => !isOtherEntry(s))
          : [...selections, OTHER_PREFIX]
      );
      return;
    }
    onChange(
      selections.includes(optKey)
        ? selections.filter((s) => s !== optKey)
        : [...selections, optKey]
    );
  };

  // Typing saves through the debounced path so we don't write every keystroke.
  const commitText = onChangeText ?? onChange;

  const handleOtherText = (text: string) => {
    const cleaned = text.slice(0, MAX_OTHER_LENGTH);
    const without = selections.filter((s) => !isOtherEntry(s));
    commitText([...without, OTHER_PREFIX + cleaned]);
  };

  const handleConfirm = () => {
    // Strip "Other:" with empty text, then flush immediately so any pending
    // debounced text save is superseded by this final write.
    onChange(stripEmptyOther(selections));
    onConfirm();
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative"
    >
      <Card>
        <CardContent className="space-y-4 p-5">
          {/* Header */}
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              {icon}
            </div>
            <div>
              <h3 className="font-ethiopic text-xl font-bold">
                {label}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("today.step_of")
                  .replace("{step}", String(stepNumber))
                  .replace("{total}", String(totalSteps))}
              </p>
            </div>
          </div>

          {/* Choice chips */}
          <div className="flex flex-wrap gap-2">
            {options.map((option) => {
              const checked =
                option.key === OTHER_KEY
                  ? otherSelected
                  : selections.includes(option.key);
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => toggle(option.key)}
                  aria-pressed={checked}
                  className={cn(
                    "flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-2 text-sm transition-all",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    checked
                      ? "border-success bg-success font-medium text-success-foreground shadow-sm"
                      : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-primary/5"
                  )}
                >
                  {checked && (
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-foreground/20">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>

          {/* Free-text field — only shown when "Other" chip is selected */}
          {otherSelected && (
            <div>
              <Input
                type="text"
                value={otherText}
                onChange={(e) => handleOtherText(e.target.value)}
                onBlur={() => onChange(selections)}
                placeholder={otherPlaceholder}
                aria-label={otherPlaceholder}
                maxLength={MAX_OTHER_LENGTH}
                autoFocus
                className="h-11 bg-card"
              />
              <div className="flex justify-end mt-1">
                <span className="text-[10px] text-muted-foreground">
                  {otherText.length}/{MAX_OTHER_LENGTH}
                </span>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <Button size="touch" onClick={handleConfirm} className="flex-1 rounded-xl font-bold">
              {confirmLabel}
            </Button>
            <Button
              variant="outline"
              size="touch"
              onClick={onSkip}
              className="rounded-xl px-6 text-muted-foreground"
            >
              {skipLabel}
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
