"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ConfessionQuestion, LifeState } from "@/data/confession/types";
import {
  type ConfessionSession,
  type SessionEvent,
  isUsable,
  newSession,
  questionsFor,
  reduce,
  upgradeSession,
} from "@/lib/confession";
import { createSession, deleteSession, loadSession, purgeExpiredConfession, updateSession } from "@/lib/confessionStore";

interface ConfessionContextValue {
  session: ConfessionSession | null;
  /** The questions for the session's state of life (and service), in order. */
  questions: ConfessionQuestion[];
  loading: boolean;
  start: (state: LifeState, serves: boolean) => Promise<void>;
  dispatch: (event: SessionEvent) => void;
  remove: () => Promise<void>;
}

const ConfessionContext = createContext<ConfessionContextValue | null>(null);

// Typing a note or reflection is saved after a short pause instead of on every
// key; answers are saved at once (autosave: an interruption loses nothing).
const TEXT_SAVE_DELAY_MS = 400;

/**
 * Holds the confession session for every screen under /confession, so moving
 * between them never reloads or loses anything. Every change goes through the
 * state machine in lib/confession.ts, then to this phone's IndexedDB. Nothing
 * here (or anywhere in the planner) talks to the server.
 */
export function ConfessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ConfessionSession | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef<ConfessionSession | null>(null);
  // A change not written yet (typing waits for a pause), and its timer
  const unsaved = useRef<ConfessionSession | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dropUnsaved = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    unsaved.current = null;
  }, []);

  // Writes the unsaved change, if there is one. Called after a pause in typing
  // and when the screen closes or the app is hidden. Writing only what changed
  // (and only into a session that still exists) means closing a screen after
  // logout or Delete can never put the list back.
  const flush = useCallback(() => {
    const next = unsaved.current;
    dropUnsaved();
    if (next) updateSession(next).catch(() => {});
  }, [dropUnsaved]);

  const show = useCallback((next: ConfessionSession | null) => {
    latest.current = next;
    setSession(next);
  }, []);

  const dispatch = useCallback(
    (event: SessionEvent) => {
      const previous = latest.current;
      if (!previous) return;
      const next = reduce(previous, event);
      if (next === previous) return; // not allowed in this state
      show(next);
      unsaved.current = next;
      if (timer.current) clearTimeout(timer.current);
      if (event.type === "note" || event.type === "reflect") {
        timer.current = setTimeout(flush, TEXT_SAVE_DELAY_MS);
      } else {
        flush();
      }
    },
    [flush, show]
  );

  const start = useCallback(
    async (state: LifeState, serves: boolean) => {
      dropUnsaved();
      const fresh = newSession(state, serves);
      show(fresh);
      await createSession(fresh).catch(() => {});
    },
    [dropUnsaved, show]
  );

  const remove = useCallback(async () => {
    dropUnsaved();
    show(null);
    await deleteSession().catch(() => {});
  }, [dropUnsaved, show]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await purgeExpiredConfession();
      let stored = await loadSession().catch(() => null);
      if (stored) stored = upgradeSession(stored);
      // Expired, or answered against questions that have since changed
      if (stored && !isUsable(stored)) {
        await deleteSession().catch(() => {});
        stored = null;
      }
      if (cancelled) return;
      show(stored);
      setLoading(false);
    })();

    // Leaving the app: write any pending text now. Coming back after the
    // 7 days ran out: the session disappears.
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        flush();
      } else if (latest.current && !isUsable(latest.current)) {
        void remove();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      cancelled = true;
      flush();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, [flush, remove, show]);

  const lifeState = session?.state;
  const serves = session?.serves ?? false;
  const contentVersion = session?.contentVersion;
  const questions = useMemo(
    () => (lifeState && contentVersion ? questionsFor({ state: lifeState, serves, contentVersion }) : []),
    [lifeState, serves, contentVersion]
  );

  const value = useMemo(
    () => ({ session, questions, loading, start, dispatch, remove }),
    [session, questions, loading, start, dispatch, remove]
  );
  return <ConfessionContext.Provider value={value}>{children}</ConfessionContext.Provider>;
}

export function useConfession(): ConfessionContextValue {
  const value = useContext(ConfessionContext);
  if (!value) throw new Error("useConfession must be used inside <ConfessionProvider>");
  return value;
}
