"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PenSquare, Siren } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { ComingSoon } from "@/components/app/ComingSoon";
import { UrgentComposer } from "@/components/app/urgent/UrgentComposer";
import { UrgentMessageItem } from "@/components/app/urgent/UrgentMessageItem";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUrgentBoxes } from "@/lib/urgent";

// useSearchParams needs a Suspense boundary for the production build (Next 14)
export default function UrgentPage() {
  return (
    <Suspense fallback={<Skeleton className="h-40 max-w-3xl rounded-xl" />}>
      <UrgentInbox />
    </Suspense>
  );
}

/**
 * Father's urgent messages: the inbox (unread first; mark read, reply), a new
 * message to any god child, and what he sent (Sent / Seen).
 */
function UrgentInbox() {
  const { t } = useLocale();
  // ?id=<message> comes from the notification
  const focusId = useSearchParams().get("id");
  const { inbox, sent, failed, supported, markRead, addSent } = useUrgentBoxes();
  const [composer, setComposer] = useState<{ open: boolean; recipient: { id: string; name: string } | null }>({
    open: false,
    recipient: null,
  });
  const [busy, setBusy] = useState<string | null>(null);

  if (!supported) {
    return (
      <div className="max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold">{t("priest.nav_urgent")}</h1>
        <ComingSoon icon={Siren} title={t("priest.nav_urgent")} description={t("priest.urgent_soon")} />
      </div>
    );
  }

  const unread = inbox?.filter((m) => !m.readAt).length ?? 0;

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

  const empty = (text: string) => (
    <Card className="shadow-none">
      <CardContent className="p-6 text-center text-sm text-muted-foreground">{text}</CardContent>
    </Card>
  );

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Siren className="h-6 w-6 text-destructive" />
          {t("priest.nav_urgent")}
        </h1>
        <Button variant="destructive" onClick={() => setComposer({ open: true, recipient: null })}>
          <PenSquare />
          {t("urgent.new_title")}
        </Button>
      </div>

      <Tabs defaultValue="inbox">
        <TabsList>
          <TabsTrigger value="inbox">
            {t("urgent.inbox")}
            {unread > 0 && ` (${unread})`}
          </TabsTrigger>
          <TabsTrigger value="sent">{t("urgent.sent_tab")}</TabsTrigger>
        </TabsList>

        <TabsContent value="inbox" className="space-y-3">
          {inbox === null ? (
            <Skeleton className="h-28 rounded-xl" />
          ) : failed && inbox.length === 0 ? (
            empty(t("common.load_failed"))
          ) : inbox.length === 0 ? (
            empty(t("urgent.inbox_empty"))
          ) : (
            inbox.map((m) => (
              <UrgentMessageItem
                key={m.id}
                message={m}
                box="inbox"
                asPriest
                highlighted={focusId === m.id}
                busy={busy === m.id}
                onMarkRead={() => void handleMarkRead(m.id)}
                onReply={() => setComposer({ open: true, recipient: { id: m.senderId, name: m.senderName } })}
              />
            ))
          )}
        </TabsContent>

        <TabsContent value="sent" className="space-y-3">
          {sent === null ? (
            <Skeleton className="h-28 rounded-xl" />
          ) : sent.length === 0 ? (
            empty(t("urgent.sent_empty"))
          ) : (
            sent.map((m) => <UrgentMessageItem key={m.id} message={m} box="sent" asPriest />)
          )}
        </TabsContent>
      </Tabs>

      <UrgentComposer
        open={composer.open}
        onOpenChange={(open) => setComposer((c) => ({ ...c, open }))}
        asPriest
        recipient={composer.recipient}
        onSent={addSent}
      />
    </div>
  );
}
