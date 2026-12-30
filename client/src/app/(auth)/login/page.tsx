"use client";

import { useState, useEffect, FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorText } from "@/lib/errors";

export default function LoginPage() {
  const { login } = useAuth();
  const { t } = useLocale();

  // ── Form State ────────────────────────────────
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Hide the "Create one" (self-register) link when arriving via the Priest
  // door (/login?role=priest) — registration is for new god children only.
  const [isPriest, setIsPriest] = useState(false);
  useEffect(() => {
    const role = new URLSearchParams(window.location.search).get("role");
    setIsPriest(role === "priest");
  }, []);

  // ── Handle Submit ─────────────────────────────
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await login({ email, password });
      // Redirect happens inside AuthProvider.login()
    } catch (err) {
      setError(errorText(err, t, "auth.login_failed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="relative">
        <Link
          href="/"
          className="absolute -left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          aria-label={t("auth.back_home")}
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h2 className="text-xl font-semibold text-center">
          {t("auth.sign_in")}
        </h2>
      </div>

      {/* Error Banner */}
      {error && (
        <div role="alert" className="bg-destructive/10 border border-destructive/30 text-destructive text-sm rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      {/* Email */}
      <div className="space-y-1.5">
        <Label htmlFor="login-email" className="text-muted-foreground">
          {t("auth.email")}
        </Label>
        <Input
          id="login-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="h-11"
        />
      </div>

      {/* Password */}
      <div className="space-y-1.5">
        <Label htmlFor="login-password" className="text-muted-foreground">
          {t("auth.password")}
        </Label>
        <div className="relative">
          <Input
            id="login-password"
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="h-11 pr-11"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label={showPassword ? t("auth.hide_password") : t("auth.show_password")}
          >
            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Submit Button */}
      <Button type="submit" size="touch" disabled={isSubmitting} className="w-full font-semibold">
        {isSubmitting ? t("auth.signing_in") : t("auth.sign_in")}
      </Button>

      {/* Link to Register — god children only (hidden on the Priest entry) */}
      {!isPriest && (
        <p className="text-center text-sm text-muted-foreground">
          {t("auth.no_account")}{" "}
          <Link
            href="/register"
            className="-my-3 inline-block py-3 font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-4"
          >
            {t("auth.create_one")}
          </Link>
        </p>
      )}
    </form>
  );
}
