import { type PlanDay, readingParts } from "@/lib/biblePlan";
import { cn } from "@/lib/utils";

/** A day's reading, one book per line: "ኦሪት ዘፀአት  32–35". */
export function ReadingLines({
  day,
  locale,
  className,
}: {
  day: PlanDay;
  locale: "am" | "en";
  className?: string;
}) {
  return (
    <div className={cn("space-y-0.5", className)}>
      {readingParts(day, locale).map((part, i) => (
        <p key={i} className={cn("leading-snug", locale === "am" && "font-ethiopic")}>
          <span className="font-semibold">{part.book}</span>{" "}
          <span className="tabular-nums text-muted-foreground">{part.chapters}</span>
        </p>
      ))}
    </div>
  );
}
