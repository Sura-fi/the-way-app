"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useQuote } from "@/components/providers/QuoteProvider";

import { useLocale } from "@/components/providers/LocaleProvider";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { clockOf, formatEthiopianTime } from "@/lib/ethiopianClock";

export default function QuoteCallout() {
  const { quote, isLoading } = useQuote();
  const { t, locale } = useLocale();

  if (isLoading) {
    return (
      <Card className="border-l-4 border-l-primary">
        <CardContent className="space-y-2 p-5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </CardContent>
      </Card>
    );
  }

  if (!quote) return null;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={quote.id}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        <Card className="border-l-4 border-l-primary">
          <CardContent className="p-5">
            {/* Cross icon + label */}
            <div className="flex items-center gap-2 mb-2">
              <span className="text-primary text-lg">✝</span>
              <span className="text-xs font-medium text-primary uppercase tracking-wide">
                {t("today.quote_title")}
              </span>
            </div>

            {/* Quote text */}
            <p className="font-ethiopic italic leading-relaxed">
              &ldquo;{quote.content}&rdquo;
            </p>

            {/* Publisher + time */}
            <p className="text-xs text-muted-foreground mt-3">
              — {t("priest.title")} {quote.publisherName} •{" "}
              {new Date(quote.publishedAt).toLocaleDateString(locale === "am" ? "am-ET" : "en-US", {
                month: "short",
                day: "numeric",
              })}{" "}
              · {formatEthiopianTime(clockOf(new Date(quote.publishedAt)), locale)}
            </p>
          </CardContent>
        </Card>
      </motion.div>
    </AnimatePresence>
  );
}
