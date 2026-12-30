"use client";

import { createContext, useContext, useEffect, useRef, ReactNode } from "react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { syncPendingLogs } from "@/lib/sync";

// ── Context ─────────────────────────────────────
interface OnlineContextType {
  isOnline: boolean;
}

const OnlineContext = createContext<OnlineContextType | undefined>(undefined);

// How often to look again whether the person has finished writing
const CATCH_UP_CHECK_MS = 4000;

/** Is someone writing, or is a window open? Then the page must not be reloaded. */
function isInUse(): boolean {
  if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return true;
  const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"])'
  );
  return Array.from(fields).some((field) => field === document.activeElement || field.value !== "");
}

// ── Provider ────────────────────────────────────
export function OnlineStatusProvider({ children }: { children: ReactNode }) {
  const { isOnline } = useOnlineStatus();
  const wasOffline = useRef(false);

  // When the internet comes back: send what was saved on the phone, then load
  // the page again so it shows what was missed (messages, appointments, …).
  // The reload waits for as long as the person is writing something.
  useEffect(() => {
    if (!isOnline) {
      wasOffline.current = true;
      return;
    }

    let stopped = false;
    let check: ReturnType<typeof setInterval> | undefined;

    const catchUp = () => {
      if (stopped || isInUse()) return;
      clearInterval(check);
      window.location.reload();
    };

    // Small delay to let the network stabilize
    const timer = setTimeout(async () => {
      await syncPendingLogs();
      if (stopped || !wasOffline.current) return;
      check = setInterval(catchUp, CATCH_UP_CHECK_MS);
      catchUp();
    }, 1500);

    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(check);
    };
  }, [isOnline]);

  return (
    <OnlineContext.Provider value={{ isOnline }}>
      {children}
    </OnlineContext.Provider>
  );
}

// ── Hook ────────────────────────────────────────
export function useOnline() {
  const context = useContext(OnlineContext);
  if (context === undefined) {
    throw new Error("useOnline must be used within an OnlineStatusProvider");
  }
  return context;
}
