"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BellRing,
  BookOpen,
  CalendarClock,
  Church,
  HeartHandshake,
  LayoutDashboard,
  Siren,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getStoredUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

/** Bump when there's a new set of cards to show (once per account per value). */
const WHATS_NEW_VERSION = "2.0";

interface Step {
  icon: LucideIcon;
  /** Key under "whats_new" in the locale files: <key>_title and <key>_body. */
  key: string;
  /** Optional button on this card that opens a page. */
  link?: { href: string; labelKey: string };
}

const STEPS: Record<"GodChild" | "Priest", Step[]> = {
  GodChild: [
    { icon: Sparkles, key: "welcome" },
    { icon: BookOpen, key: "bible" },
    { icon: HeartHandshake, key: "confession" },
    { icon: Church, key: "father" },
    { icon: BellRing, key: "reminders", link: { href: "/me/settings", labelKey: "whats_new.open_notifications" } },
  ],
  Priest: [
    { icon: Sparkles, key: "priest_welcome" },
    { icon: LayoutDashboard, key: "priest_dashboard" },
    { icon: CalendarClock, key: "priest_schedule" },
    { icon: Siren, key: "priest_urgent" },
    { icon: BellRing, key: "priest_notify", link: { href: "/dashboard/profile", labelKey: "whats_new.open_notifications" } },
  ],
};

/** Per account, so a shared phone shows it to each person once. */
function storageKey(): string | null {
  const user = getStoredUser();
  const who = user?.email ?? user?.phoneNumber;
  return who ? `theway_whats_new_${who.toLowerCase()}` : null;
}

/** Another pop-up (a dialog, an urgent alert, Father's new-comment banner) is on screen: wait for it. */
const anotherDialogOpen = () => document.querySelector('[role="dialog"], [role="alertdialog"], [data-popup]') !== null;

/**
 * "What's new in 2.0": a few cards, one at a time, shown once per account
 * after an update. It waits until no other pop-up is open, and never comes
 * back once closed (Skip, Done, Esc or a tap outside all count).
 */
export function WhatsNew({ role }: { role: "GodChild" | "Priest" }) {
  const { t, locale } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const steps = STEPS[role];

  useEffect(() => {
    const key = storageKey();
    if (!key || localStorage.getItem(key) === WHATS_NEW_VERSION) return;
    // Let the page settle first; then open as soon as nothing else is showing
    let timer = setTimeout(function tryOpen() {
      if (anotherDialogOpen()) timer = setTimeout(tryOpen, 2000);
      else setOpen(true);
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  const close = () => {
    const key = storageKey();
    if (key) localStorage.setItem(key, WHATS_NEW_VERSION);
    setOpen(false);
  };

  const step = steps[index];
  const Icon = step.icon;
  const last = index === steps.length - 1;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent
        className={cn("w-[calc(100%-2rem)] max-w-sm rounded-2xl p-6", locale === "am" && "font-ethiopic")}
      >
        <div className="flex flex-col items-center gap-4 pt-2 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Icon className="h-8 w-8" />
          </span>
          {index === 0 && (
            <span className="rounded-full bg-secondary px-3 py-0.5 text-xs font-semibold">{t("whats_new.badge")}</span>
          )}
          <DialogTitle className="text-xl leading-snug">{t(`whats_new.${step.key}_title`)}</DialogTitle>
          <DialogDescription className="min-h-[4.5rem] text-sm leading-relaxed">
            {t(`whats_new.${step.key}_body`)}
          </DialogDescription>
          {step.link && (
            <Button
              variant="link"
              className="h-auto p-0"
              onClick={() => {
                close();
                router.push(step.link!.href);
              }}
            >
              {t(step.link.labelKey)}
            </Button>
          )}
        </div>

        {/* Progress dots */}
        <div className="flex justify-center gap-1.5" aria-label={t("whats_new.step").replace("{n}", String(index + 1)).replace("{total}", String(steps.length))}>
          {steps.map((s, i) => (
            <span
              key={s.key}
              className={cn("h-1.5 rounded-full transition-all", i === index ? "w-5 bg-primary" : "w-1.5 bg-border")}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2">
          {index === 0 ? (
            <Button variant="ghost" onClick={close}>
              {t("whats_new.skip")}
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setIndex((i) => i - 1)}>
              {t("whats_new.back")}
            </Button>
          )}
          <Button size="touch" className="min-w-28" onClick={() => (last ? close() : setIndex((i) => i + 1))}>
            {last ? t("whats_new.done") : t("whats_new.next")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
