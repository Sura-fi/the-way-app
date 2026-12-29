"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { cn } from "@/lib/utils";

/**
 * A notice to read before using a page (Confession, Bible): sits right under
 * the page title, bold and burgundy so it isn't missed, and opens the full text.
 */
export function NoticeLink({ href, children }: { href: string; children: ReactNode }) {
  const { locale } = useLocale();
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-3 rounded-xl border border-burgundy/40 bg-burgundy/5 p-4 text-burgundy transition-colors hover:bg-burgundy/10"
    >
      <span className={cn("font-bold leading-snug", locale === "am" && "font-ethiopic")}>{children}</span>
      <ChevronRight className="h-5 w-5 shrink-0" />
    </Link>
  );
}
