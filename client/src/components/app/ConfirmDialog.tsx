"use client";

import { useCallback, useRef, useState, type ReactElement } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/components/providers/LocaleProvider";
import { cn } from "@/lib/utils";

export interface ConfirmOptions {
  title: string;
  description?: string;
  /** Defaults to "Confirm" (or "Delete" when destructive). */
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button, for deleting or clearing things. */
  destructive?: boolean;
}

/**
 * A styled replacement for window.confirm(), used the same way:
 *
 *   const { confirm, confirmDialog } = useConfirm();
 *   if (!(await confirm({ title: t("…"), destructive: true }))) return;
 *   …
 *   return <>{…}{confirmDialog}</>;
 *
 * confirm() opens the dialog and returns a Promise that resolves to the
 * choice (Esc, a tap outside and Cancel all mean false). Unlike
 * window.confirm it doesn't freeze the page, it's translated, and it looks
 * like the rest of the app.
 */
export function useConfirm(): { confirm: (options: ConfirmOptions) => Promise<boolean>; confirmDialog: ReactElement } {
  const { t, locale } = useLocale();
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback(
    (next: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false); // a confirm still open counts as cancelled
        resolver.current = resolve;
        setOptions(next);
      }),
    []
  );

  const settle = useCallback((ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOptions(null);
  }, []);

  const confirmDialog = (
    <AlertDialog open={options !== null} onOpenChange={(open) => !open && settle(false)}>
      <AlertDialogContent className={cn("w-[calc(100%-2rem)] max-w-sm rounded-2xl", locale === "am" && "font-ethiopic")}>
        <AlertDialogHeader>
          <AlertDialogTitle>{options?.title}</AlertDialogTitle>
          {options?.description && (
            <AlertDialogDescription className="leading-relaxed">{options.description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => settle(false)}>{options?.cancelLabel ?? t("common.cancel")}</AlertDialogCancel>
          <Button variant={options?.destructive ? "destructive" : "default"} onClick={() => settle(true)}>
            {options?.confirmLabel ?? (options?.destructive ? t("common.delete") : t("common.confirm"))}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { confirm, confirmDialog };
}
