"use client";

import type { ReactNode } from "react";
import { ConfessionProvider } from "@/hooks/useConfession";

// One session shared by every planner screen. Everything under /confession is
// phone-only: ESLint blocks network code here (see .eslintrc.json).
export default function ConfessionLayout({ children }: { children: ReactNode }) {
  return <ConfessionProvider>{children}</ConfessionProvider>;
}
