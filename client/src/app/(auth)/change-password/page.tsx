"use client";

import { useState, FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { getStoredUser, saveAuth } from "@/lib/auth";
import { errorText } from "@/lib/errors";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { t } = useLocale();

  // ── Form State ────────────────────────────────
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ── Handle Submit ─────────────────────────────
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    // Client-side validation: passwords must match
    if (newPassword !== confirmPassword) {
      setError(t("auth.password_mismatch"));
      return;
    }

    // Client-side validation: minimum length
    if (newPassword.length < 6) {
      setError(t("auth.password_too_short"));
      return;
    }

    setIsSubmitting(true);

    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      // Success: update localStorage so the app knows
      // mustChangePassword is now false
      const storedUser = getStoredUser();
      if (storedUser) {
        saveAuth({ ...storedUser, mustChangePassword: false });
      }

      // Redirect to dashboard (Priest is the only role
      // that has mustChangePassword = true)
      router.push("/dashboard");
    } catch (err) {
      setError(errorText(err, t, "auth.change_password_failed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <h2 className="text-xl font-semibold text-center">
        {t("auth.change_password")}
      </h2>

      <p className="text-sm text-muted-foreground text-center">
        {t("auth.change_password_desc")}
      </p>

      {/* Error Banner */}
      {error && (
        <div role="alert" className="bg-destructive/10 border border-destructive/30 text-destructive text-sm rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      {/* Current Password */}
      <div className="space-y-1.5">
        <Label htmlFor="current-password" className="text-muted-foreground">
          {t("auth.current_password")}
        </Label>
        <div className="relative">
          <Input
            id="current-password"
            type={showCurrentPassword ? "text" : "password"}
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••••"
            className="h-11 pr-11"
          />
          <button
            type="button"
            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label={showCurrentPassword ? t("auth.hide_password") : t("auth.show_password")}
          >
            {showCurrentPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* New Password */}
      <div className="space-y-1.5">
        <Label htmlFor="new-password" className="text-muted-foreground">
          {t("auth.new_password")}
        </Label>
        <div className="relative">
          <Input
            id="new-password"
            type={showNewPassword ? "text" : "password"}
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="••••••••"
            className="h-11 pr-11"
          />
          <button
            type="button"
            onClick={() => setShowNewPassword(!showNewPassword)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label={showNewPassword ? t("auth.hide_password") : t("auth.show_password")}
          >
            {showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Confirm New Password */}
      <div className="space-y-1.5">
        <Label htmlFor="confirm-password" className="text-muted-foreground">
          {t("auth.confirm_new_password")}
        </Label>
        <div className="relative">
          <Input
            id="confirm-password"
            type={showConfirmPassword ? "text" : "password"}
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            className="h-11 pr-11"
          />
          <button
            type="button"
            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label={showConfirmPassword ? t("auth.hide_password") : t("auth.show_password")}
          >
            {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Submit Button */}
      <Button type="submit" size="touch" disabled={isSubmitting} className="w-full font-semibold">
        {isSubmitting ? t("auth.changing_password") : t("auth.change_password")}
      </Button>
    </form>
  );
}
