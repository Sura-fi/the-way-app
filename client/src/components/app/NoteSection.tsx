"use client";

import { useState, useEffect, FormEvent } from "react";
import { useLocale } from "@/components/providers/LocaleProvider";
import { useConfirm } from "@/components/app/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api";
import { formatReviewDate } from "@/lib/reviews";
import { cn } from "@/lib/utils";
import { Book, Trash2 } from "lucide-react";

interface NoteItem {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

const MAX_CHARS = 2000;

export default function NoteSection({
  scriptureCard,
}: {
  scriptureCard?: React.ReactNode;
}) {
  const { t, locale } = useLocale();
  const { confirm, confirmDialog } = useConfirm();
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchNotes() {
      try {
        const data = await apiFetch<NoteItem[]>("/api/notes");
        setNotes(data);
      } catch {
        // silently fail
      }
      setLoading(false);
    }
    fetchNotes();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > MAX_CHARS) return;

    setSaving(true);
    try {
      const note = await apiFetch<NoteItem>("/api/notes", {
        method: "POST",
        body: JSON.stringify({ content: trimmed }),
      });
      setNotes((prev) => [note, ...prev]);
      setContent("");
    } catch {
      // silently fail
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!(await confirm({ title: t("notes.delete_confirm"), destructive: true }))) return;
    setDeletingId(id);
    try {
      await apiFetch(`/api/notes/${id}`, { method: "DELETE" });
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch {
      // silently fail
    }
    setDeletingId(null);
  };

  const charsLeft = MAX_CHARS - content.length;

  return (
    <div className="space-y-6">
      {/* Scripture Card */}
      {scriptureCard}

      {/* New Note Form */}
      <Card>
        <CardContent className="p-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <h3>
              <Label htmlFor="note-content" className="text-sm font-semibold flex items-center gap-2">
                <Book className="w-4 h-4 text-primary" />
                {t("notes.title")}
              </Label>
            </h3>

            <Textarea
              id="note-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t("notes.placeholder")}
              maxLength={MAX_CHARS}
              rows={4}
              className="resize-none leading-relaxed"
            />

            <div className="flex items-center justify-between gap-3">
              <span
                className={cn(
                  "text-xs",
                  charsLeft < 50 ? "text-destructive" : "text-muted-foreground"
                )}
              >
                {t("notes.character_count").replace("{count}", String(charsLeft))}
              </span>

              <Button
                type="submit"
                size="touch"
                disabled={saving || !content.trim() || content.trim().length > MAX_CHARS}
              >
                {saving ? t("notes.saving") : t("notes.save")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Notes List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">
          {t("notes.empty")}
        </p>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <Card
              key={note.id}
              className="relative group"
            >
              <CardContent className="p-5">
                <p className="text-sm whitespace-pre-wrap leading-relaxed pr-8">
                  {note.content}
                </p>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/20">
                  <span className="text-xs text-muted-foreground">
                    {formatReviewDate(note.updatedAt, locale)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(note.id)}
                    disabled={deletingId === note.id}
                    className="-my-2 -mr-2 text-muted-foreground/50 hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                    title={t("notes.delete")}
                    aria-label={t("notes.delete")}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </CardContent>
              {deletingId === note.id && (
                <div className="absolute inset-0 bg-card/60 rounded-xl flex items-center justify-center">
                  <span className="text-xs text-muted-foreground">{t("notes.deleting")}</span>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {confirmDialog}
    </div>
  );
}
