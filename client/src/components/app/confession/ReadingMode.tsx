"use client";

import { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Type, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type ConfessionSession, hasPersonalNotes, listFor, partsFor } from "@/lib/confession";
import { cn } from "@/lib/utils";
import { categoryLabel, partLabel } from "./parts";

type T = (key: string) => string;

const TEXT_SIZES = ["text-xl", "text-2xl", "text-3xl"] as const;

/**
 * Asks the browser to go full screen. Must run inside the tap that opens
 * reading mode (browsers only allow it in response to a user action).
 * Not supported on iPhone: the dialog still fills the screen.
 */
export function enterFullscreen() {
  const root = document.documentElement;
  if (document.fullscreenEnabled && !document.fullscreenElement && root.requestFullscreen) {
    root.requestFullscreen().catch(() => {});
  }
}

function exitFullscreen() {
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

/** Keeps the screen awake while reading, where the browser supports it. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const acquire = async () => {
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) await next.release();
        else lock = next;
      } catch {
        // Not allowed right now (e.g. battery saver): reading still works
      }
    };
    // The lock is dropped whenever the app is hidden; take it again on return
    const onVisibility = () => {
      if (document.visibilityState === "visible") void acquire();
    };
    void acquire();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisibility);
      lock?.release().catch(() => {});
    };
  }, [active]);
}

/**
 * The list in large type, one part per page, for reading during confession.
 * Swipe or use the arrows to move between parts.
 */
export function ReadingMode({
  open,
  onOpenChange,
  session,
  t,
  lang,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: ConfessionSession;
  t: T;
  lang: "am" | "en";
}) {
  const ethiopic = lang === "am";
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(1);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useWakeLock(open);

  const parts = partsFor(session.state);
  const pages = [
    ...parts.map((category) => ({
      key: category,
      eyebrow: partLabel(t, category, parts),
      title: categoryLabel(t, category),
      groups: listFor(session, category),
    })),
    ...(hasPersonalNotes(session)
      ? [{ key: "notes", eyebrow: "", title: t("confession.personal_notes"), groups: null }]
      : []),
  ];
  const current = pages[Math.min(page, pages.length - 1)];
  const go = (delta: number) => setPage((p) => Math.max(0, Math.min(pages.length - 1, p + delta)));

  useEffect(() => {
    if (open) setPage(0);
  }, [open]);

  const change = (next: boolean) => {
    if (!next) exitFullscreen();
    onOpenChange(next);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={change}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col bg-background text-foreground outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(1);
            if (e.key === "ArrowLeft") go(-1);
          }}
          onTouchStart={(e) => {
            touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }}
          onTouchEnd={(e) => {
            const start = touch.current;
            touch.current = null;
            if (!start) return;
            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
          }}
        >
          {/* Top bar */}
          <div className="flex items-center gap-2 border-b bg-card px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div className={cn("min-w-0 flex-1", ethiopic && "font-ethiopic")}>
              {current.eyebrow && (
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{current.eyebrow}</p>
              )}
              <DialogPrimitive.Title className="truncate text-lg font-bold text-primary">{current.title}</DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">{t("confession.reading_hint")}</DialogPrimitive.Description>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSize((s) => (s + 1) % TEXT_SIZES.length)}
              aria-label={t("confession.text_size")}
            >
              <Type />
            </Button>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t("confession.close")}>
                <X />
              </Button>
            </DialogPrimitive.Close>
          </div>

          {/* The list */}
          <div key={current.key} className="flex-1 overflow-y-auto px-6 py-6 animate-in fade-in-0">
            <div className={cn("mx-auto max-w-2xl space-y-8 leading-relaxed", TEXT_SIZES[size], ethiopic && "font-ethiopic")}>
              {current.groups === null ? (
                // The personal notes page: only the notes that were written
                [
                  { label: t("confession.noticed"), text: session.reflection },
                  { label: t("confession.for_father"), text: session.forFather },
                ]
                  .filter((note) => note.text.trim())
                  .map((note) => (
                    <section key={note.label} className="space-y-3">
                      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{note.label}</h3>
                      <p className="whitespace-pre-wrap">{note.text}</p>
                    </section>
                  ))
              ) : current.groups.length === 0 ? (
                <p className="text-muted-foreground">{t("confession.nothing_marked")}</p>
              ) : (
                current.groups.map((group) => (
                  <section key={group.key} className="space-y-3">
                    {group.topic && (
                      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                        {group.topic[lang]}
                      </h3>
                    )}
                    <ul className="space-y-4">
                      {group.questions.map((q) => (
                        <li key={q.id} className="space-y-1">
                          <p className="flex gap-3">
                            <span className="text-primary" aria-hidden>
                              •
                            </span>
                            <span className="whitespace-pre-line">{q.summary[lang]}</span>
                          </p>
                          {session.notes[q.id] && (
                            <p className="ml-6 whitespace-pre-wrap border-l-2 border-primary/50 pl-3 text-[0.8em] italic text-muted-foreground">
                              {session.notes[q.id]}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
              )}
            </div>
          </div>

          {/* Pages */}
          <div className="pb-safe border-t bg-card">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <Button variant="outline" size="touch" onClick={() => go(-1)} disabled={page === 0}>
                <ChevronLeft />
                {t("confession.previous")}
              </Button>
              <div className="flex gap-1.5" aria-hidden>
                {pages.map((p, i) => (
                  <span key={p.key} className={cn("h-2 w-2 rounded-full", i === page ? "bg-primary" : "bg-muted-foreground/30")} />
                ))}
              </div>
              <Button variant="outline" size="touch" onClick={() => go(1)} disabled={page >= pages.length - 1}>
                {t("confession.next_page")}
                <ChevronRight />
              </Button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
