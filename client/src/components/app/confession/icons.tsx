import { type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

// ── The confession planner's own icons ──
// Gold like the app's logo. Prayer and self-examination show a person kneeling,
// the posture of confession, like the planner the client asked us to follow
// (our own drawings, not theirs). Drawn on a 48×48 grid. Decorative: the text
// next to them says what they are.

const CREAM = "#FFF8E7";

/** The logo's gold, as an SVG gradient with an id unique to this icon. */
function useGold() {
  const id = `gold-${useId().replace(/:/g, "")}`;
  return {
    fill: `url(#${id})`,
    def: (
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="14" y1="2" x2="30" y2="46">
        <stop offset="0" stopColor="#E6C97F" />
        <stop offset="0.55" stopColor="#C9A04E" />
        <stop offset="1" stopColor="#A27A2C" />
      </linearGradient>
    ),
  };
}

function Icon({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" className={cn("h-12 w-12", className)}>
      {children}
    </svg>
  );
}

/** Limbs are thick round strokes; one gradient makes them read as one body. */
function Limb({ d, width, paint }: { d: string; width: number; paint: string }) {
  return <path d={d} fill="none" stroke={paint} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
}

/** Confessional prayers: kneeling upright, both hands lifted up to God. */
export function PrayerIcon({ className }: { className?: string }) {
  const gold = useGold();
  return (
    <Icon className={className}>
      <defs>{gold.def}</defs>
      <g transform="translate(4.65 0.35)">
        <circle cx="17.5" cy="11.5" r="4.7" fill={gold.fill} />
        <Limb d="M18.5 19.5 L18.5 30.5" width={9} paint={gold.fill} />
        <Limb d="M19.5 18.5 L24 14.5 L27.5 5" width={3.4} paint={gold.fill} />
        <Limb d="M21.5 21 L27 16.5 L30.5 7" width={3.4} paint={gold.fill} />
        <Limb d="M19 30 L22.5 40" width={7.5} paint={gold.fill} />
        <Limb d="M22 41.5 L9 41.5" width={5} paint={gold.fill} />
      </g>
    </Icon>
  );
}

/** Self-examination: kneeling with the head bowed and the hands joined. */
export function ExaminationIcon({ className }: { className?: string }) {
  const gold = useGold();
  return (
    <Icon className={className}>
      <defs>{gold.def}</defs>
      <g transform="translate(24 24) scale(1.12) translate(-21.4 -27.4)">
        <circle cx="27" cy="15.5" r="4.7" fill={gold.fill} />
        <Limb d="M22 21.5 L16.5 32" width={9} paint={gold.fill} />
        <Limb d="M23.5 22.5 L24.5 29.5 L29.5 24.5" width={3.6} paint={gold.fill} />
        <Limb d="M16 33.5 L30.5 38.5" width={7.5} paint={gold.fill} />
        <Limb d="M31 41.5 L11 41.5" width={5} paint={gold.fill} />
      </g>
    </Icon>
  );
}

/** The saved list: a scroll sealed with the cross. */
export function ConfessionListIcon({ className }: { className?: string }) {
  const gold = useGold();
  return (
    <Icon className={className}>
      <defs>{gold.def}</defs>
      <rect x="12.5" y="9" width="23" height="31" fill={gold.fill} />
      <rect x="9.5" y="5.5" width="29" height="6.5" rx="3.25" fill="#B48A3A" />
      <rect x="9.5" y="37" width="29" height="6.5" rx="3.25" fill="#B48A3A" />
      <path
        fill={CREAM}
        d="M21.6 15L26.4 15Q25 16.8 25 19Q27.2 19 29 17.6L29 22.4Q27.2 21 25 21Q25 24.3 26.4 27L21.6 27Q23 24.3 23 21Q20.8 21 19 22.4L19 17.6Q20.8 19 23 19Q23 16.8 21.6 15Z"
      />
      <path d="M18 30.5h12M19.5 34h9" stroke={CREAM} strokeWidth="1.6" strokeLinecap="round" />
    </Icon>
  );
}

/** The round parchment-and-gold frame the icons sit in. */
export function IconMedallion({ size = "lg", className, children }: { size?: "md" | "lg"; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full",
        "bg-[radial-gradient(circle_at_50%_35%,#FFF8E6,#F0E2C2)] shadow-[inset_0_0_0_1.5px_rgba(196,168,98,0.55)]",
        size === "lg" ? "h-[4.5rem] w-[4.5rem] [&>svg]:h-14 [&>svg]:w-14" : "h-14 w-14 [&>svg]:h-10 [&>svg]:w-10",
        className
      )}
    >
      {children}
    </span>
  );
}
