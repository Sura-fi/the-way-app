"use client";

import { motion } from "framer-motion";
import { ReactNode } from "react";
import { Logo } from "@/components/app/Logo";
import { useLocale } from "@/components/providers/LocaleProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Shared layout for /login and /register pages.
 * Centers the form card vertically and horizontally
 * on a parchment background with a subtle fade-in.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  const { locale, switchLocale } = useLocale();

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 bg-background">
      {/* Language switch: these screens follow the saved language (Amharic
          by default), so someone who reads English needs a way out here too */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => switchLocale(locale === "am" ? "en" : "am")}
        className="absolute right-3 top-3 h-11 w-11 text-xl"
        aria-label={locale === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
        title={locale === "am" ? "Switch to English" : "ወደ አማርኛ ቀይር"}
      >
        {locale === "am" ? "🇬🇧" : "🇪🇹"}
      </Button>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="w-full max-w-md"
      >
        {/* App logo + title */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <Logo size="xl" />
          </div>
          <h1 className="text-3xl font-bold font-ethiopic">
            መንገዱ
          </h1>
          <p className="text-muted-foreground mt-1">The Way</p>
        </div>

        {/* Auth card */}
        <Card>
          <CardContent className={cn("p-5", locale === "am" && "font-ethiopic")}>
            {children}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
