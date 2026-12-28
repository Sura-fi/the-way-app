"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import type { UserSummary } from "@/lib/types";

export interface PickedChild {
  id: string;
  name: string;
}

/** Father: find an active god child by name (urgent messages, booking for someone). */
export function ChildPicker({ onPick }: { onPick: (child: PickedChild) => void }) {
  const { t } = useLocale();
  const [search, setSearch] = useState("");
  const [children, setChildren] = useState<UserSummary[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      apiFetch<UserSummary[]>(`/api/users?search=${encodeURIComponent(search)}&isActive=true&page=1&pageSize=20`)
        .then((list) => !cancelled && setChildren(list))
        .catch(() => !cancelled && setChildren([]));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  return (
    <div className="mt-4 space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("priest.search")}
          className="h-11 pl-9"
          aria-label={t("priest.search")}
          autoFocus
        />
      </div>
      <div className="max-h-[50dvh] space-y-1 overflow-y-auto">
        {children === null ? null : children.length === 0 ? (
          <p className="p-3 text-sm text-muted-foreground">{t("priest.no_users")}</p>
        ) : (
          children.map((c) => (
            <button
              key={c.id}
              onClick={() => onPick({ id: c.id, name: c.formalName })}
              className="flex min-h-[44px] w-full flex-col items-start rounded-lg px-3 py-2 text-left transition-colors hover:bg-secondary"
            >
              <span className="font-medium">{c.formalName}</span>
              <span className="font-ethiopic text-sm text-muted-foreground">{c.spiritualName}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
