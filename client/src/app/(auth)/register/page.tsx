"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorText } from "@/lib/errors";
import { PHONE_REGEX } from "@/lib/validation";

export default function RegisterPage() {
  const { register } = useAuth();
  const { t, locale } = useLocale();

  // ── Form State ────────────────────────────────
  const [formalName, setFormalName] = useState("");
  const [spiritualName, setSpiritualName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);


  // ── Handle Submit ─────────────────────────────
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    // Client-side validation
    if (password !== confirmPassword) {
      setError(t("auth.passwords_dont_match"));
      return;
    }

    if (password.length < 6) {
      setError(t("auth.password_too_short"));
      return;
    }

    if (phoneNumber && !PHONE_REGEX.test(phoneNumber)) {
      setError(t("auth.phone_invalid_example"));
      return;
    }

    setIsSubmitting(true);

    try {
      await register({ formalName, spiritualName, email, password, phoneNumber });
      // Redirect happens inside AuthProvider.register()
    } catch (err) {
      setError(errorText(err, t, "auth.register_failed"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="relative">
        <Link
          href="/login"
          className="absolute -left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          aria-label={t("auth.back_login")}
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h2 className="text-xl font-semibold text-center">
          {t("auth.create_account")}
        </h2>
      </div>

      {/* Error Banner */}
      {error && (
        <div role="alert" className="bg-destructive/10 border border-destructive/30 text-destructive text-sm rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      {/* Formal Name */}
      <div className="space-y-1.5">
        <Label htmlFor="reg-formal-name" className="text-muted-foreground">
          {t("auth.formal_name")}
        </Label>
        <Input
          id="reg-formal-name"
          type="text"
          required
          value={formalName}
          onChange={(e) => setFormalName(e.target.value)}
          placeholder={t("auth.full_name_placeholder")}
          className="h-11"
        />
      </div>

      {/* Spiritual Name */}
      <div className="space-y-1.5">
        <Label htmlFor="reg-spiritual-name" className="text-muted-foreground">
          {t("auth.spiritual_name")}
          {/* In English, keep the Amharic term next to it as a hint */}
          {locale === "en" && <span className="font-ethiopic"> / የክርስትና ስም</span>}
        </Label>
        <Input
          id="reg-spiritual-name"
          type="text"
          required
          value={spiritualName}
          onChange={(e) => setSpiritualName(e.target.value)}
          placeholder={t("auth.baptismal_name_placeholder")}
          className="h-11"
        />
      </div>

      {/* Email */}
      <div className="space-y-1.5">
        <Label htmlFor="reg-email" className="text-muted-foreground">
          {t("auth.email")}
        </Label>
        <Input
          id="reg-email"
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
        <Label htmlFor="reg-password" className="text-muted-foreground">
          {t("auth.password")}
        </Label>
        <div className="relative">
          <Input
            id="reg-password"
            type={showPassword ? "text" : "password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t("auth.password_min_placeholder")}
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

      {/* Confirm Password */}
      <div className="space-y-1.5">
        <Label htmlFor="reg-confirm" className="text-muted-foreground">
          {t("auth.confirm_password")}
        </Label>
        <div className="relative">
          <Input
            id="reg-confirm"
            type={showConfirmPassword ? "text" : "password"}
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder={t("auth.password_again_placeholder")}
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

      {/* Phone Number (optional, GodChild only) */}
      <div className="space-y-1.5">
        <Label htmlFor="reg-phone" className="text-muted-foreground">
          {t("auth.phone_optional")}
        </Label>
        <Input
          id="reg-phone"
          type="tel"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          placeholder={t("auth.phone_placeholder")}
          className="h-11"
        />
      </div>

      {/* Submit */}
      <Button type="submit" size="touch" disabled={isSubmitting} className="w-full font-semibold">
        {isSubmitting ? t("auth.creating_account") : t("auth.create_account")}
      </Button>

      {/* Link to Login */}
      <p className="text-center text-sm text-muted-foreground">
        {t("auth.have_account")}{" "}
        <Link
          href="/login"
          className="-my-3 inline-block py-3 font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-4"
        >
          {t("auth.sign_in")}
        </Link>
      </p>
    </form>
  );
}
