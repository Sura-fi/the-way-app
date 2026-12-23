"use client";

import { ReactNode, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  CalendarClock,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Siren,
  UserCircle,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useHubEvent } from "@/components/providers/QuoteProvider";
import { NotificationListener } from "@/components/app/NotificationListener";
import { UrgentAlert } from "@/components/app/urgent/UrgentAlert";
import { WhatsNew } from "@/components/app/WhatsNew";
import ProtectedRoute from "@/components/providers/ProtectedRoute";
import { Logo } from "@/components/app/Logo";
import { LogoutConfirmDialog, useLogoutConfirm } from "@/components/app/LogoutConfirm";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { ReviewReplied } from "@/lib/reviews";
import { useUrgentUnread } from "@/lib/urgent";
import { cn } from "@/lib/utils";

// ── The five priest sections ────────────────────
// `match` decides when a link is highlighted: /users/[id] is a god child's
// detail page, so it belongs to "God Children".
const NAV: {
  href: string;
  labelKey: string;
  icon: LucideIcon;
  match: (path: string) => boolean;
}[] = [
  { href: "/dashboard", labelKey: "priest.dashboard", icon: LayoutDashboard, match: (p) => p === "/dashboard" },
  {
    href: "/children",
    labelKey: "priest.god_children",
    icon: Users,
    match: (p) => p.startsWith("/children") || p.startsWith("/users"),
  },
  { href: "/schedule", labelKey: "priest.nav_schedule", icon: CalendarClock, match: (p) => p.startsWith("/schedule") },
  { href: "/urgent", labelKey: "priest.nav_urgent", icon: Siren, match: (p) => p.startsWith("/urgent") },
  // Stays under /dashboard: /profile already belongs to the god child
  // (route groups don't prefix URLs, so URLs must be unique across groups).
  { href: "/dashboard/profile", labelKey: "priest.profile", icon: UserCircle, match: (p) => p === "/dashboard/profile" },
];

export default function PriestLayout({ children }: { children: ReactNode }) {
  const { logout } = useAuth();
  const { isOnline } = useOnline();
  const { t, locale, switchLocale } = useLocale();
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const { confirmDiscard, dialogProps } = useLogoutConfirm();
  const urgentUnread = useUrgentUnread();

  // A god child replied to a comment. On that child's page the reply appears
  // in place (ReviewSection listens too), so only toast everywhere else.
  useHubEvent<ReviewReplied>("ReviewReplied", (ev) => {
    const childPage = `/users/${ev.godChildId}`;
    if (pathname === childPage) return;
    toast(t("priest.reply_toast").replace("{name}", ev.godChildName), {
      description: ev.reply.length > 120 ? `${ev.reply.slice(0, 120)}…` : ev.reply,
      action: { label: t("priest.open"), onClick: () => router.push(childPage) },
      duration: 10000,
    });
  });

  const handleSignOut = () => {
    setMenuOpen(false);
    void logout(confirmDiscard);
  };

  // ── Shared by the desktop sidebar and the mobile sheet ──
  const brand = (
    <div className="border-b border-sidebar-border/20 px-6 py-5">
      <div className="mb-1 flex items-center gap-3">
        <Logo size="md" />
        <span className="mt-1 font-ethiopic text-2xl font-bold tracking-wide text-sidebar-primary">መንገዱ</span>
      </div>
      <p className="mt-1 text-xs">{t("priest.dashboard")}</p>
    </div>
  );

  const nav = (
    <nav className="flex-1 space-y-1 px-4 py-4">
      {NAV.map(({ href, labelKey, icon: Icon, match }) => {
        const active = match(pathname);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setMenuOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
              active
                ? "bg-sidebar-primary/20 font-medium text-sidebar-primary"
                : "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{t(labelKey)}</span>
            {href === "/urgent" && urgentUnread > 0 && (
              <span
                className="ml-auto rounded-full bg-destructive px-2 py-0.5 text-xs font-bold text-destructive-foreground"
                aria-label={t("urgent.unread_count").replace("{count}", String(urgentUnread))}
              >
                {urgentUnread}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="space-y-4 border-t border-sidebar-border/20 px-4 py-6">
      {/* Online status pill */}
      <div className="mx-2 flex items-center justify-center gap-2 rounded-full bg-sidebar-accent/60 px-3 py-1.5">
        <span className={cn("h-1.5 w-1.5 rounded-full", isOnline ? "animate-pulse bg-emerald-500" : "bg-rose-500")} />
        <span className="text-[10px] font-bold uppercase tracking-widest">
          {isOnline ? t("priest.online") : t("priest.offline")}
        </span>
      </div>

      {/* Language toggle */}
      <button
        onClick={() => switchLocale(locale === "am" ? "en" : "am")}
        className="group flex min-h-[44px] w-full items-center justify-between rounded-xl bg-sidebar-accent/60 px-4 py-2.5 text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        title={locale === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
      >
        <span className="flex items-center gap-2.5">
          <Globe className="h-4 w-4" />
          <span className={cn("font-medium", locale === "en" && "font-ethiopic")}>
            {locale === "am" ? "English" : "አማርኛ"}
          </span>
        </span>
        <span className="text-lg opacity-70 grayscale transition-all duration-300 group-hover:opacity-100 group-hover:grayscale-0">
          {locale === "am" ? "🇬🇧" : "🇪🇹"}
        </span>
      </button>

      {/* Sign out */}
      <button
        onClick={handleSignOut}
        className="group flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors hover:bg-destructive/15 hover:text-destructive-foreground"
      >
        <LogOut className="h-4 w-4 opacity-70 group-hover:opacity-100" />
        {t("priest.sign_out")}
      </button>
    </div>
  );

  return (
    <ProtectedRoute allowedRoles={["Priest"]}>
      <NotificationListener />
      <UrgentAlert />
      <WhatsNew role="Priest" />
      <div className="flex min-h-screen bg-background">
        {/* ── Desktop sidebar ─────────────────────── */}
        <aside className="hidden w-64 flex-col bg-sidebar text-sidebar-foreground md:flex">
          {brand}
          {nav}
          {footer}
        </aside>

        {/* ── Mobile top bar ──────────────────────── */}
        <header className="fixed left-0 right-0 top-0 z-30 flex items-center justify-between border-b bg-card px-4 py-3 md:hidden">
          <div className="flex items-center gap-2.5">
            <Logo size="sm" />
            <span className="mt-0.5 font-ethiopic text-xl font-bold tracking-wide text-primary">መንገዱ</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMenuOpen(true)}
            aria-label={t("nav.menu")}
            className="relative text-muted-foreground"
          >
            <Menu className="h-5 w-5" />
            {urgentUnread > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-destructive" aria-hidden />
            )}
          </Button>
        </header>

        {/* ── Mobile menu (same content as the sidebar) ── */}
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent
            side="left"
            className="flex w-64 flex-col gap-0 border-sidebar-border/20 bg-sidebar p-0 text-sidebar-foreground md:hidden"
          >
            <SheetTitle className="sr-only">{t("nav.menu")}</SheetTitle>
            <SheetDescription className="sr-only">{t("priest.dashboard")}</SheetDescription>
            <div className="pt-6">{brand}</div>
            {nav}
            {footer}
          </SheetContent>
        </Sheet>

        <LogoutConfirmDialog {...dialogProps} />

        {/* ── Main content ────────────────────────── */}
        <motion.main
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="mt-14 flex-1 overflow-auto p-8 md:mt-0"
        >
          {children}
        </motion.main>
      </div>
    </ProtectedRoute>
  );
}
