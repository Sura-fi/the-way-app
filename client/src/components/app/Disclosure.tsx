"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A row that folds a group away: "Read (12)", "History (6)", "2 cancelled",
 * "12:30–16:10 · 11 open times". Closed unless the page opens it: pass `open`
 * (and `onOpenChange`) when a notification points at an item inside, so that
 * item is never hidden from the person it was sent to.
 */
export function Disclosure({
  label,
  open,
  onOpenChange,
  children,
  className,
  triggerClassName,
}: {
  label: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
  className?: string;
  triggerClassName?: string;
}) {
  const [inner, setInner] = useState(false);
  const isOpen = open ?? inner;
  const contentId = useId();

  const toggle = () => {
    if (open === undefined) setInner(!isOpen);
    onOpenChange?.(!isOpen);
  };

  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={toggle}
        className={cn(
          "flex min-h-11 w-full items-center gap-2 rounded-xl px-1 text-left text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
          triggerClassName
        )}
      >
        <span className="min-w-0 flex-1">{label}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-200", isOpen && "rotate-180")} />
      </button>
      {isOpen && (
        <div id={contentId} className="mt-2 space-y-2">
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * The first `step` items of a long list, and more on request. An item that must
 * be seen (the one a notification points at) is always inside the shown part.
 */
export function useShowMore<T>(list: T[], step = 10, mustShow?: (item: T) => boolean) {
  const [count, setCount] = useState(step);
  const needed = mustShow ? list.findIndex(mustShow) + 1 : 0;
  const shown = Math.max(count, needed);
  return {
    visible: list.slice(0, shown),
    more: Math.max(0, list.length - shown),
    showMore: () => setCount(shown + step),
  };
}

/** "Show more (23)" under a long list; nothing when everything is shown. */
export function ShowMoreButton({ more, onClick }: { more: number; onClick: () => void }) {
  const { t } = useLocale();
  if (more <= 0) return null;
  return (
    <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={onClick}>
      {t("common.show_more").replace("{count}", String(more))}
    </Button>
  );
}
