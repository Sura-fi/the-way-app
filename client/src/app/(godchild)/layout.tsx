"use client";

import { ReactNode, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { BookOpen, CalendarDays, Church, HeartHandshake, User, type LucideIcon } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import ProtectedRoute from "@/components/providers/ProtectedRoute";
import { Avatar } from "@/components/app/Avatar";
import { Logo } from "@/components/app/Logo";
import CommentNotifier from "@/components/app/CommentNotifier";
import { NotificationListener } from "@/components/app/NotificationListener";
import { UrgentAlert } from "@/components/app/urgent/UrgentAlert";
import { WhatsNew } from "@/components/app/WhatsNew";
import { useUrgentUnread } from "@/lib/urgent";
import { LogoutConfirmDialog, useLogoutConfirm } from "@/components/app/LogoutConfirm";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { APP_VERSION } from "@/lib/version";
import { cn } from "@/lib/utils";

// ── The five god-child tabs ─────────────────────
// Each tab owns a URL prefix, so /me/history keeps "Me" highlighted.
const TABS: { href: string; labelKey: string; icon: LucideIcon }[] = [
  { href: "/today", labelKey: "nav.tab_today", icon: CalendarDays },
  { href: "/bible", labelKey: "nav.tab_bible", icon: BookOpen },
  { href: "/confession", labelKey: "nav.tab_confession", icon: HeartHandshake },
  { href: "/father", labelKey: "nav.tab_father", icon: Church },
  { href: "/me", labelKey: "nav.tab_me", icon: User },
];

function isActive(pathname: string | null, href: string) {
  return pathname === href || (pathname?.startsWith(`${href}/`) ?? false);
}

export default function GodChildLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { isOnline } = useOnline();
  const { t, locale, switchLocale } = useLocale();
  const [accountOpen, setAccountOpen] = useState(false);
  const { confirmDiscard, dialogProps } = useLogoutConfirm();
  const urgentUnread = useUrgentUnread();

  const handleSignOut = () => {
    setAccountOpen(false); // close the sheet so the confirm dialog isn't stacked on it
    void logout(confirmDiscard);
  };

  const otherLocale = locale === "am" ? "en" : "am";

  return (
    <ProtectedRoute allowedRoles={["GodChild"]}>
      <div className="min-h-screen bg-background">
        {/* ── Top bar ─────────────────────────────── */}
        <header className="flex items-center justify-between border-b bg-card px-4 py-3">
          <div className="flex items-center gap-3">
            <Logo size="md" />
            <div className="flex flex-col justify-center">
              <span className="font-ethiopic text-lg font-bold leading-tight text-primary">
                {t("nav.app_title")}
              </span>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full transition-colors duration-300",
                    isOnline ? "bg-success shadow-[0_0_4px_rgba(90,122,94,0.6)]" : "animate-pulse bg-primary"
                  )}
                />
                <span className="font-medium uppercase tracking-wider">
                  {isOnline ? t("nav.online") : t("nav.offline")}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => switchLocale(otherLocale)}
              className="text-lg opacity-80 hover:opacity-100"
              title={locale === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
            >
              {locale === "am" ? "🇬🇧" : "🇪🇹"}
            </Button>

            {/* Avatar → account sheet */}
            <Sheet open={accountOpen} onOpenChange={setAccountOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full"
                  aria-label={t("nav.account")}
                >
                  <Avatar
                    src={user?.profilePictureUrl}
                    name={user?.spiritualName}
                    sizeClasses="w-8 h-8"
                    textClasses="text-sm"
                  />
                </Button>
              </SheetTrigger>

              <SheetContent side="right" className="flex w-72 flex-col gap-0 bg-card p-0">
                <SheetHeader className="items-center space-y-1 border-b px-6 pb-6 pt-10 text-center">
                  <Avatar
                    src={user?.profilePictureUrl}
                    name={user?.spiritualName}
                    sizeClasses="w-16 h-16"
                    textClasses="text-2xl"
                  />
                  <SheetTitle className="pt-2 font-ethiopic text-xl font-bold leading-snug text-primary">
                    {user?.spiritualName}
                  </SheetTitle>
                  <SheetDescription>{user?.formalName}</SheetDescription>
                </SheetHeader>

                <div className="flex-1 space-y-4 px-6 py-5 text-sm">
                  {user?.phoneNumber && (
                    <p className="font-medium">
                      <span className="mr-2 text-muted-foreground">📞</span>
                      {user.phoneNumber}
                    </p>
                  )}
                  <p className="flex items-center gap-3 font-medium">
                    <span
                      className={cn("h-2 w-2 rounded-full", isOnline ? "bg-success" : "animate-pulse bg-primary")}
                    />
                    {isOnline ? t("nav.online") : t("nav.offline")}
                  </p>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("nav.language")}</span>
                    <Button variant="outline" size="sm" onClick={() => switchLocale(otherLocale)}>
                      {otherLocale === "am" ? "አማርኛ" : "English"}
                    </Button>
                  </div>
                </div>

                <div className="border-t p-6">
                  <Button
                    variant="outline"
                    size="touch"
                    onClick={handleSignOut}
                    className="w-full border-destructive/30 text-destructive hover:bg-destructive/5 hover:text-destructive"
                  >
                    {t("nav.sign_out")}
                  </Button>
                  <p className="mt-3 text-center text-[10px] tracking-wider text-muted-foreground/70">
                    {t("nav.version").replace("{version}", APP_VERSION)}
                  </p>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </header>

        {/* Only shown when logging out would lose unsynced offline activity */}
        <LogoutConfirmDialog {...dialogProps} />

        {/* "You received a comment from …" pop-up */}
        <CommentNotifier />
        <NotificationListener />
        <UrgentAlert />
        <WhatsNew role="GodChild" />

        {/* ── Page content ────────────────────────── */}
        <motion.main
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="mx-auto max-w-lg px-4 py-6 pb-28"
        >
          {children}
        </motion.main>

        {/* ── Bottom tab bar ──────────────────────── */}
        <nav className="pb-safe fixed bottom-0 left-0 right-0 z-30 border-t bg-card">
          <div className="mx-auto flex h-16 max-w-lg items-stretch justify-between px-2">
            {TABS.map(({ href, labelKey, icon: Icon }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    // min 44px wide/tall touch target per tab; flex-auto shares the bar by
                    // the length of the names, so the long ones aren't cut off
                    "flex min-w-[44px] flex-auto flex-col items-center justify-center gap-1 rounded-lg transition-colors",
                    active ? "text-success" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="relative">
                    <Icon className="h-6 w-6" strokeWidth={active ? 2.25 : 2} />
                    {href === "/father" && urgentUnread > 0 && (
                      <span
                        className="absolute -right-1.5 -top-1 min-w-[16px] rounded-full bg-destructive px-1 text-center text-[10px] font-bold leading-4 text-destructive-foreground"
                        aria-label={t("urgent.unread_count").replace("{count}", String(urgentUnread))}
                      >
                        {urgentUnread}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      "max-w-full truncate px-0.5 text-[10px] font-bold leading-snug",
                      locale === "am" && "font-ethiopic"
                    )}
                  >
                    {t(labelKey)}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>
    </ProtectedRoute>
  );
}
