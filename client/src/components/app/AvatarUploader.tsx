"use client";

import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { fileToAvatarDataUrl } from "@/lib/image";
import { Avatar } from "@/components/app/Avatar";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";



export function AvatarUploader({
  src,
  name,
  onChange,
  sizeClasses = "w-20 h-20",
  textClasses = "text-3xl",
}: {
  src?: string | null;
  name?: string;
  onChange: (dataUrl: string) => Promise<void> | void;
  sizeClasses?: string;
  textClasses?: string;
}) {
  const { t } = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(t("profile.choose_image"));
      return;
    }
    setError("");
    setBusy(true);
    try {
      const dataUrl = await fileToAvatarDataUrl(file);
      await onChange(dataUrl);
    } catch {
      setError(t("profile.photo_failed"));
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative">
        <Avatar src={src} name={name} sizeClasses={sizeClasses} textClasses={textClasses} zoomable />
        <Button
          type="button"
          size="icon"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="absolute -bottom-1 -right-1 h-8 w-8 rounded-full shadow-md"
          aria-label={t("profile.change_photo")}
        >
          <Camera />
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFile}
        />
      </div>
      {busy && <span className="text-xs text-primary animate-pulse">{t("profile.updating")}</span>}
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  );
}