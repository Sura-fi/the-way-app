"use client";

import { useEffect } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useOnline } from "@/components/providers/OnlineStatusProvider";
import { syncPreferences } from "@/lib/preferences";

/**
 * Renders nothing. Whenever a signed-in user is online, it makes sure the server
 * knows their current time zone and language (only sends when they changed).
 */
export function PreferencesSync() {
  const { user } = useAuth();
  const { locale } = useLocale();
  const { isOnline } = useOnline();

  useEffect(() => {
    if (user && isOnline) {
      void syncPreferences(locale);
    }
  }, [user, locale, isOnline]);

  return null;
}
