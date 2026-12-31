import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";

import { useSystemScheme } from "@/lib/hooks";
import { AppIcon } from "@/lib/icons";
import { hydrateStore, useProfile } from "@/lib/store";
import { burnt, resolveTokens, resolveWash, themes } from "@/lib/themes";

const tabs = [
  { to: "/", label: "Today", icon: "sun.max" },
  { to: "/explore", label: "Explore", icon: "compass" },
  { to: "/progress", label: "Progress", icon: "chart" },
  { to: "/profile", label: "Profile", icon: "person.circle" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const p = useProfile();
  const systemScheme = useSystemScheme();
  const location = useLocation();
  const { prefs } = p;

  useEffect(() => {
    hydrateStore();
  }, []);

  const scheme: "light" | "dark" =
    prefs.appearance === "light" ? "light" : prefs.appearance === "dark" ? "dark" : systemScheme;

  const tokens = resolveTokens(
    { theme: prefs.theme, accent: prefs.accent, appearance: prefs.appearance },
    scheme,
  );
  const wash = resolveWash(
    { theme: prefs.theme, accent: prefs.accent, appearance: prefs.appearance },
    scheme,
  );
  const themeDef = themes[prefs.theme];

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", scheme === "dark");
    root.style.setProperty("--background", tokens.background);
    root.style.setProperty("--foreground", tokens.foreground);
    root.style.setProperty("--card", tokens.card);
    root.style.setProperty("--card-foreground", tokens.cardForeground);
    root.style.setProperty("--popover", tokens.card);
    root.style.setProperty("--popover-foreground", tokens.cardForeground);
    root.style.setProperty("--primary", tokens.primary);
    root.style.setProperty("--primary-foreground", tokens.primaryForeground);
    root.style.setProperty("--secondary", tokens.secondary);
    root.style.setProperty("--secondary-foreground", tokens.secondaryForeground);
    root.style.setProperty("--muted", tokens.muted);
    root.style.setProperty("--muted-foreground", tokens.mutedForeground);
    root.style.setProperty("--accent", tokens.secondary);
    root.style.setProperty("--accent-foreground", tokens.foreground);
    root.style.setProperty("--destructive", tokens.destructive);
    root.style.setProperty("--destructive-foreground", tokens.destructiveForeground);
    root.style.setProperty("--border", tokens.border);
    root.style.setProperty("--input", tokens.input);
    root.style.setProperty("--ring", tokens.primary);
    root.style.setProperty("--lm-font-title", themeDef.fonts.title);
    root.style.setProperty("--lm-font-title-weight", String(themeDef.fonts.titleWeight));
    root.style.setProperty("--lm-font-text", themeDef.fonts.text);
    root.style.setProperty("--lm-burnt", burnt[scheme]);
    root.style.setProperty("--lm-wash-0", wash.colors[0]);
    root.style.setProperty("--lm-wash-1", wash.colors[1]);
    root.style.setProperty("--lm-wash-2", wash.colors[2]);
    root.style.setProperty("--lm-glow", wash.glow);
  }, [scheme, tokens, themeDef, wash]);

  const path = location.pathname;
  const showTabs =
    path === "/" || path === "/explore" || path === "/progress" || path === "/profile";
  const glassClass = prefs.reduceTransparency
    ? "lm-glass-solid"
    : prefs.glass === "clear"
      ? "lm-glass-clear"
      : "lm-glass";

  return (
    <div
      className={`min-h-dvh text-foreground ${wash.flat ? "lm-wash-flat" : "lm-wash"} ${
        prefs.largerText ? "lm-larger" : ""
      }`}
    >
      <div className="mx-auto min-h-dvh max-w-[680px] px-5 pt-5 pb-28">{children}</div>

      {showTabs ? (
        <nav
          aria-label="Primary"
          className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4"
        >
          <div
            className={`pointer-events-auto flex items-center gap-1 rounded-full p-1.5 ${glassClass}`}
          >
            {tabs.map((tab) => {
              const active = path === tab.to;
              return (
                <Link
                  key={tab.to}
                  to={tab.to}
                  className={`flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-medium transition-all ${
                    active
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-foreground/80 hover:bg-secondary/70 hover:text-foreground"
                  }`}
                >
                  {tab.icon === "chart" ? (
                    <svg
                      className="h-[18px] w-[18px]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 20h16" />
                      <path d="M7 16v-5" />
                      <path d="M12 16V8" />
                      <path d="M17 16v-3" />
                    </svg>
                  ) : (
                    <AppIcon name={tab.icon} className="h-[18px] w-[18px]" />
                  )}
                  <span className="hidden sm:inline">{tab.label}</span>
                </Link>
              );
            })}
            <div className="mx-0.5 h-6 w-px bg-border" />
            <Link
              to="/add"
              aria-label="Add your own activity"
              className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-secondary text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              <AppIcon name="plus" className="h-5 w-5" />
            </Link>
          </div>
        </nav>
      ) : null}

      <Toaster position="top-center" />
    </div>
  );
}
