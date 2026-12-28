"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLocale } from "@/components/providers/LocaleProvider";
import { ArrowLeft, UserCircle, BookOpen, Mail, Phone, Edit3, Check, X } from "lucide-react";
import NoteSection from "@/components/app/NoteSection";
import { NotificationSettingsCard } from "@/components/app/NotificationSettingsCard";
import { AvatarUploader } from "@/components/app/AvatarUploader";
import { APP_VERSION } from "@/lib/version";
import en from "@/locales/en.json";
import am from "@/locales/am.json";
import { PHONE_REGEX } from "@/lib/validation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function PriestProfilePage() {
  const router = useRouter();
  const { user, updateProfile} = useAuth();
  const { t, locale } = useLocale();

  const LOCALE_DATA = { en, am } as const;
  const l = LOCALE_DATA[locale as keyof typeof LOCALE_DATA] || en;
  const scripture = l.notes.priest_scripture;

    // Inline editors
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const saveName = async () => {
    const name = nameDraft.trim();
    if (!name) { setError(t("profile.name_empty")); return; }
    setSaving(true);
    try {
      await updateProfile({ formalName: name });
      setEditingName(false); setError("");
    } catch { setError(t("profile.save_failed")); }
    setSaving(false);
  };

  const savePhone = async () => {
    const phone = phoneDraft.trim();
    if (phone && !PHONE_REGEX.test(phone)) { setError(t("profile.phone_invalid")); return; }
    setSaving(true);
    try {
      await updateProfile({ phoneNumber: phone });
      setEditingPhone(false); setError("");
    } catch { setError(t("profile.save_failed")); }
    setSaving(false);
  };

  const scriptureCard = (
    <Card className="bg-gradient-to-br from-primary/5 to-secondary">
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <BookOpen className="w-5 h-5 text-primary mt-0.5 shrink-0" />
          <div className="space-y-2">
            <h3 className="text-sm font-bold">
              {scripture.title}
            </h3>
            <p className="text-sm text-muted-foreground/70 italic leading-relaxed">
              {scripture.intro}
            </p>
            <ul className="space-y-1">
              {scripture.verses.map((verse: string, i: number) => (
                <li key={i} className="text-sm flex items-start gap-2">
                  <span className="text-primary mt-0.5">✝</span>
                  {verse}
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground font-medium">
              — {scripture.reference}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );

    return (
    <div className="space-y-6">
      {/* Back button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => router.push("/dashboard")}
        className="-ml-2 text-muted-foreground"
        aria-label={t("profile.back_dashboard")}
      >
        <ArrowLeft />
      </Button>

      {/* Profile header — avatar + editable name */}
      <Card>
        <CardContent className="px-5 py-8 text-center space-y-4">
          <div className="flex justify-center">
            <AvatarUploader
              src={user?.profilePictureUrl}
              name={user?.spiritualName}
              onChange={(dataUrl) => updateProfile({ profilePicture: dataUrl })}
              sizeClasses="w-28 h-28"
              textClasses="text-4xl"
            />
          </div>

          {editingName ? (
            <div className="flex items-center justify-center gap-2">
              <Input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                maxLength={100}
                autoFocus
                aria-label={t("auth.formal_name")}
                className="h-10 max-w-xs text-center text-lg md:text-lg"
              />
              <Button
                variant="ghost"
                size="icon"
                onClick={saveName}
                disabled={saving}
                className="text-success hover:bg-success/10 hover:text-success"
                aria-label={t("profile.save")}
              >
                <Check />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => { setEditingName(false); setError(""); }}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                aria-label={t("common.cancel")}
              >
                <X />
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-2xl font-bold font-ethiopic">
                {user?.formalName || "—"}
              </h1>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => { setNameDraft(user?.formalName || ""); setError(""); setEditingName(true); }}
                className="h-8 w-8 text-muted-foreground"
                aria-label={t("profile.edit")}
              >
                <Edit3 />
              </Button>
            </div>
          )}

          <Badge variant="success" className="rounded-full bg-success/10 px-4 py-1.5 font-bold uppercase tracking-wider">
            {t("priest.god_father")}
          </Badge>

          {error && <p className="text-xs text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {/* Info card — role, email (static), phone (editable) */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <UserCircle className="w-4 h-4 text-primary" />
            {t("priest.profile")}
          </h2>

          <div className="space-y-0 text-sm">
            {/* Role row */}
            <div className="flex justify-between items-center py-2 border-b border-border/20">
              <span className="text-muted-foreground">{t("priest.role")}</span>
              <span className="font-medium bg-primary/10 px-3 py-1 rounded-md">
                {t("priest.god_father")}
              </span>
            </div>

            {/* Email row — static */}
            <div className="flex justify-between items-center py-2 border-b border-border/20">
              <span className="text-muted-foreground flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" />
                {t("auth.email")}
              </span>
              <span className="font-medium">
                {user?.email || "priest@theway.app"}
              </span>
            </div>

            {/* Phone row — editable */}
            <div className="flex justify-between items-center py-2">
              <span className="text-muted-foreground flex items-center gap-2">
                <Phone className="w-4 h-4 text-primary" />
                {t("auth.phone")}
              </span>
              {editingPhone ? (
                <span className="flex items-center gap-1">
                  <Input
                    value={phoneDraft}
                    onChange={(e) => setPhoneDraft(e.target.value)}
                    placeholder="0912345678"
                    aria-label={t("auth.phone")}
                    className="h-8 w-40 text-sm md:text-sm"
                    autoFocus
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={savePhone}
                    disabled={saving}
                    className="h-8 w-8 text-success hover:bg-success/10 hover:text-success"
                    aria-label={t("profile.save")}
                  >
                    <Check />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => { setEditingPhone(false); setError(""); }}
                    className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label={t("common.cancel")}
                  >
                    <X />
                  </Button>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <span className="font-medium">
                    {user?.phoneNumber || t("profile.no_phone")}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => { setPhoneDraft(user?.phoneNumber || ""); setError(""); setEditingPhone(true); }}
                    className="h-8 w-8 text-muted-foreground"
                    aria-label={t("profile.edit")}
                  >
                    <Edit3 />
                  </Button>
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notifications (Phase 5) */}
      <section className="space-y-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">{t("notify.title")}</h2>
        <NotificationSettingsCard />
      </section>

      {/* Notes Section with John 21 card */}
      <NoteSection scriptureCard={scriptureCard} />

      <p className="text-center text-[10px] text-muted-foreground/60 tracking-wider pt-2">
        v{APP_VERSION}
      </p>
    </div>
  );
}
