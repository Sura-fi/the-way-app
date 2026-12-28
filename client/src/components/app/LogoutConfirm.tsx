"use client";

import { useCallback, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { useLocale } from "@/components/providers/LocaleProvider";

/**
 * Bridges AuthProvider.logout(confirmDiscard) to a styled dialog.
 *
 * logout() asks "may I discard unsynced offline data?" by awaiting a
 * Promise<boolean>. This hook hands it a function that opens the dialog and
 * resolves the promise with the user's choice.
 */
export function useLogoutConfirm() {
  const [open, setOpen] = useState(false);
  const resolver = useRef<((proceed: boolean) => void) | null>(null);

  const confirmDiscard = useCallback(
    () =>
      new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setOpen(true);
      }),
    []
  );

  const onResolve = useCallback((proceed: boolean) => {
    resolver.current?.(proceed);
    resolver.current = null;
    setOpen(false);
  }, []);

  return { confirmDiscard, dialogProps: { open, onResolve } };
}

/** Shown only when logging out would lose activity that isn't on the server yet. */
export function LogoutConfirmDialog({
  open,
  onResolve,
}: {
  open: boolean;
  onResolve: (proceed: boolean) => void;
}) {
  const { t } = useLocale();

  return (
    // Esc, a tap outside or "Stay" all count as "don't discard".
    <AlertDialog open={open} onOpenChange={(isOpen) => !isOpen && onResolve(false)}>
      {/* calc(100% - 2rem): keep a 16px gutter on each side on a phone */}
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-ethiopic">{t("nav.logout_confirm_title")}</AlertDialogTitle>
          <AlertDialogDescription className="leading-relaxed">
            {t("nav.logout_confirm_body")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => onResolve(false)}>{t("nav.logout_stay")}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => onResolve(true)}
            className={buttonVariants({ variant: "destructive" })}
          >
            {t("nav.logout_discard")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
