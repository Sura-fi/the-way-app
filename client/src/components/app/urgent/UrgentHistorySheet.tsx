"use client";

import { useLocale } from "@/components/providers/LocaleProvider";
import { ShowMoreButton, useShowMore } from "@/components/app/Disclosure";
import { UrgentMessageItem } from "@/components/app/urgent/UrgentMessageItem";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { UrgentMessage } from "@/lib/urgent";
import { cn } from "@/lib/utils";

export type BoxedMessage = { m: UrgentMessage; box: "inbox" | "sent" };

/**
 * God child: every urgent message both ways, newest first, in a bottom sheet.
 * The Father tab itself only shows the unread ones and the latest two.
 */
export function UrgentHistorySheet({
  open,
  onOpenChange,
  messages,
  busyId,
  onMarkRead,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  messages: BoxedMessage[];
  busyId: string | null;
  onMarkRead: (id: string) => void;
}) {
  const { t, locale } = useLocale();
  const { visible, more, showMore } = useShowMore(messages, 20);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn("mx-auto max-h-[92dvh] max-w-lg overflow-y-auto rounded-t-2xl", locale === "am" && "font-ethiopic")}
      >
        <SheetHeader className="text-left">
          <SheetTitle>{t("urgent.all_title")}</SheetTitle>
          <SheetDescription>{t("urgent.all_desc")}</SheetDescription>
        </SheetHeader>
        <div className="mt-4 space-y-3 pb-4">
          {visible.map(({ m, box }) => (
            <UrgentMessageItem
              key={`${box}-${m.id}`}
              message={m}
              box={box}
              asPriest={false}
              busy={busyId === m.id}
              onMarkRead={() => onMarkRead(m.id)}
            />
          ))}
          <ShowMoreButton more={more} onClick={showMore} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
