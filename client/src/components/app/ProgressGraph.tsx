"use client";

import { useLocale } from "@/components/providers/LocaleProvider";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import type { ActivitySelections } from "@/lib/activities";

type DailyLog = ActivitySelections & { logDate: string };

interface ProgressGraphProps {
  logs: DailyLog[];
  dateRange: string[];
}

// ── Custom Tooltip ──────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload || payload.length === 0) return null;

  const total = payload.reduce(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (sum: number, entry: any) => sum + (entry.value || 0),
    0
  );

  return (
    <div className="rounded-xl border bg-background px-4 py-3 shadow-lg" style={{ fontFamily: "inherit" }}>
      <p className="font-medium text-sm mb-2">{label}</p>
      <div className="space-y-1">
        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
        {payload.map((entry: any, i: number) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}</span>
            <span className="ml-auto font-medium">
              {entry.value === 1 ? "✓" : "—"}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 pt-2 border-t border-border/30 text-xs font-semibold">
        {total}/5
      </div>
    </div>
  );
}

export default function ProgressGraph({ logs, dateRange }: ProgressGraphProps) {
  const { t, locale } = useLocale();
  const logsByDate = new Map(logs.map((l) => [l.logDate, l]));

  const data = dateRange.map((date) => {
    const log = logsByDate.get(date);
    return {
      date: new Date(date + "T12:00:00").toLocaleDateString(locale === "am" ? "am-ET" : "en-US", {
        weekday: "short",
      }),
      [t("today.prayer")]: log?.prayer && log.prayer.length > 0 ? 1 : 0,
      [t("today.bible_reading")]: log?.bibleReading && log.bibleReading.length > 0 ? 1 : 0,
      [t("today.spiritual_books")]: log?.spiritualBooks && log.spiritualBooks.length > 0 ? 1 : 0,
      [t("today.good_deeds")]: log?.goodDeeds && log.goodDeeds.length > 0 ? 1 : 0,
      [t("today.avoiding_evil")]: log?.avoidingEvil && log.avoidingEvil.length > 0 ? 1 : 0,
    };
  });

  // Theme colours (globals.css), so the chart follows the palette. SVG fills
  // accept CSS colours, var() included.
  const colors = [
    "hsl(var(--success))", // sage — Prayer
    "hsl(var(--primary))", // gold — Bible Reading
    "hsl(var(--muted-foreground))", // umber — Spiritual Books
    "hsl(var(--sidebar))", // charcoal — Good Deeds
    "hsl(var(--destructive))", // warm-red — Avoiding Evil
  ];

  const activityKeys = [
    t("today.prayer"),
    t("today.bible_reading"),
    t("today.spiritual_books"),
    t("today.good_deeds"),
    t("today.avoiding_evil"),
  ];

  return (
    <div className="h-72 w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="hsl(var(--border))"
            opacity={0.6}
            vertical={false}
          />
          <XAxis
            dataKey="date"
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            ticks={[0, 1, 2, 3, 4, 5]}
            tickFormatter={(val) => `${val}/5`}
            domain={[0, 5]}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--accent) / 0.3)" }} />
          <Legend
            wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }}
            iconType="circle"
            iconSize={8}
            // Names in the text colour (the dot beside each carries the series colour)
            formatter={(value) => <span className="text-muted-foreground">{value}</span>}
          />
          {activityKeys.map((key, i) => (
            <Bar
              key={key}
              dataKey={key}
              stackId="activities"
              fill={colors[i]}
              // A thin card-coloured edge keeps neighbouring segments apart
              stroke="hsl(var(--card))"
              strokeWidth={1}
              radius={i === activityKeys.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
