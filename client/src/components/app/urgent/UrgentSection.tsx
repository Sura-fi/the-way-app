"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Siren } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { ComingSoon } from "@/components/app/ComingSoon";
import { UrgentComposer } from "@/components/app/urgent/UrgentComposer";
import { UrgentMessageItem } from "@/components/app/urgent/UrgentMessageItem";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/api";
import { formatWhen, useUrgentBoxes, type UrgentQuota } from "@/lib/urgent";

/**
 * God child, on the Father tab: "Urgent: I need Father", how many are left
 * this week, and the urgent messages both ways (with Sent / Seen).
 */
export function UrgentSection({ highlightId }: { highlightId: string | null }) {
  const { t, locale } = useLocale();
  const { inbox, sent, supported, markRead, addSent } = useUrgentBoxes();
  const [quota, setQuota] = useState<UrgentQuota | null>(null);
  const [composing, setComposing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const loadQuota = useCallback(() => {
    apiFetch<UrgentQuota>("/api/urgent/quota")
      .then(setQuota)
      .catch(() => {
        // Offline: the button still opens; the server enforces the limit
      });
  }, []);
  useEffect(loadQuota, [loadQuota]);

  // Both directions in one conversation-like list, newest first
  const messages = useMemo(
    () =>
      [...(inbox ?? []).map((m) => ({ m, box: "inbox" as const })), ...(sent ?? []).map((m) => ({ m, box: "sent" as const }))].sort(
        (a, b) => b.m.createdAt.localeCompare(a.m.createdAt)
      ),
    [inbox, sent]
  );

  if (!supported) {
    return <ComingSoon icon={Siren} title={t("father.urgent_title")} description={t("father.urgent_soon")} />;
  }

  const left = quota ? Math.max(0, quota.limit - quota.used) : null;

  const handleMarkRead = async (id: string) => {
    setBusy(id);
    try {
      await markRead(id);
    } catch {
      toast.error(t("urgent.read_failed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 font-bold">
        <Siren className="h-5 w-5 text-destructive" />
        {t("father.urgent_title")}
      </h2>

      <Card>
        <CardContent className="space-y-3 p-5">
          <p className="text-sm leading-relaxed text-muted-foreground">{t("urgent.child_intro")}</p>
          <Button size="touch" variant="destructive" className="w-full" onClick={() => setComposing(true)}>
            <Siren />
            {t("urgent.child_button")}
          </Button>
          {quota && left !== null && (
            <p className="text-center text-xs text-muted-foreground" aria-live="polite">
              {left > 0
                ? t("urgent.left_this_week").replace("{left}", String(left)).replace("{limit}", String(quota.limit))
                : quota.resetsAt
                  ? t("urgent.limit_until").replace("{date}", formatWhen(quota.resetsAt, locale))
                  : t("urgent.limit_reached")}
            </p>
          )}
        </CardContent>
      </Card>

      {messages.map(({ m, box }) => (
        <UrgentMessageItem
          key={`${box}-${m.id}`}
          message={m}
          box={box}
          asPriest={false}
          highlighted={highlightId === m.id}
          busy={busy === m.id}
          onMarkRead={() => void handleMarkRead(m.id)}
        />
      ))}

      <UrgentComposer
        open={composing}
        onOpenChange={setComposing}
        asPriest={false}
        quota={quota}
        onSent={(m) => {
          addSent(m);
          loadQuota();
        }}
        onLimit={loadQuota}
      />
    </section>
  );
}
