import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  // Light-only app: dark: styles apply only under a .dark class, which we
  // never set. With the default ("media") a phone in dark mode would pick
  // up half of the dark: styles inside shadcn components.
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    // lib/ holds a few class strings too (e.g. comment expiry colours in
    // lib/reviews.ts); without this they only work if a page repeats them.
    "./src/lib/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // ── Sacred Serenity Color Palette ──────────────
        // Used directly by the existing screens.
        parchment: {
          light: "#FAF6F0",   // Page backgrounds
          DEFAULT: "#F0E6D4", // Card surfaces, callout backgrounds
          dark: "#E8DBC8",    // Hover states, subtle borders
        },
        gold: {
          muted: "#C4A862",   // Accents, active toggle glow, icons
          bright: "#D4B96B",  // Toggle "ON" state, highlight borders
        },
        umber: {
          deep: "#3E2C1E",    // Primary text, headings
          soft: "#6B5744",    // Secondary text, labels
        },
        charcoal: "#2D2A26",    // Dark surfaces (Priest sidebar)
        "cream-white": "#FFFDF7", // Input fields, light surfaces
        sage: "#5A7A5E",        // Success / "Done" toggle state
        "warm-red": "#8B3A3A",  // Error states, destructive actions

        // ── shadcn/ui design tokens ────────────────────
        // Values live in globals.css (:root) and map onto the palette above.
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        burgundy: "hsl(var(--burgundy))",
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        sidebar: {
          DEFAULT: "hsl(var(--sidebar))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
        },
      },

      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },

      // ── Font Families ─────────────────────────────
      fontFamily: {
        ethiopic: ["var(--font-noto-serif-ethiopic)", "serif"],
        sans: ["var(--font-inter)", "sans-serif"],
      },

      // ── Subtle Animations ─────────────────────────
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        // shadcn Accordion open/close (height comes from Radix)
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.3s ease-out",
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [animate],
};

export default config;
