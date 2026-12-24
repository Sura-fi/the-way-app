"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PenSquare, Siren } from "lucide-react";
import { toast } from "sonner";
import { useLocale } from "@/components/providers/LocaleProvider";
import { ComingSoon } from "@/components/app/ComingSoon";
import { Disclosure, ShowMoreButton, useShowMore } from "@/components/app/Disclosure";
import { UrgentComposer } from "@/components/app/urgent/UrgentComposer";
import { UrgentMessageItem } from "@/components/app/urgent/UrgentMessageItem";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUrgentBoxes, type UrgentMessage } from "@/lib/urgent";

// useSearchParams needs a Suspense boundary for the production build (Next 14)
export default function UrgentPage() {
  return (
    <Suspense fallback={<Skeleton className="h-40 max-w-3xl rounded-xl" />}>
      <UrgentInbox />
    </Suspense>
  );
}

/**
 * Father's urgent messages: the inbox (unread on top; the read ones folded
 * into "Read (N)"), a new message to any god child, and what he sent
 * (Sent / Seen), ten at a time.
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

  const unreadList = useMemo(() => inbox?.filter((m) => !m.readAt) ?? [], [inbox]);
  const readList = useMemo(() => inbox?.filter((m) => m.readAt) ?? [], [inbox]);
  const isFocus = (m: UrgentMessage) => m.id === focusId;
  const readMore = useShowMore(readList, 10, isFocus);
  const sentMore = useShowMore(sent ?? [], 10, isFocus);

  // A notification pointing at a message that's already read opens "Read (N)"
  const [readOpen, setReadOpen] = useState(false);
  const focusInRead = readList.some(isFocus);
  useEffect(() => {
    if (focusInRead) setReadOpen(true);
  }, [focusInRead]);

  if (!supported) {
    return (
      <div className="max-w-3xl space-y-6">
        <h1 className="text-2xl font-bold">{t("priest.nav_urgent")}</h1>
        <ComingSoon icon={Siren} title={t("priest.nav_urgent")} description={t("priest.urgent_soon")} />
      </div>
    );
  }

  const unread = unreadList.length;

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

  const renderInboxItem = (m: UrgentMessage) => (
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
  );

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
            <>
              {unreadList.length === 0 && <p className="px-1 text-sm text-muted-foreground">{t("urgent.no_unread")}</p>}
              {unreadList.map(renderInboxItem)}
              {readList.length > 0 && (
                <Disclosure
                  label={t("urgent.read_group").replace("{count}", String(readList.length))}
                  open={readOpen}
                  onOpenChange={setReadOpen}
                >
                  {readMore.visible.map(renderInboxItem)}
                  <ShowMoreButton more={readMore.more} onClick={readMore.showMore} />
                </Disclosure>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="sent" className="space-y-3">
          {sent === null ? (
            <Skeleton className="h-28 rounded-xl" />
          ) : sent.length === 0 ? (
            empty(t("urgent.sent_empty"))
          ) : (
            <>
              {sentMore.visible.map((m) => (
                <UrgentMessageItem key={m.id} message={m} box="sent" asPriest highlighted={focusId === m.id} />
              ))}
              <ShowMoreButton more={sentMore.more} onClick={sentMore.showMore} />
            </>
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
