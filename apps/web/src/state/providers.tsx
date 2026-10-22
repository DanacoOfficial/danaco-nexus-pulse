"use client";
import type * as React from "react";
import { useEffect } from "react";
import { useAuth, AuthProvider } from "./auth";
import { I18nProvider } from "./i18n";
import { ToastProvider } from "./toast";

function SettingsApplier(): null {
  const { settings } = useAuth();

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const apply = (): void => {
      const resolved = settings.theme === "system" ? (media.matches ? "light" : "dark") : settings.theme;
      root.dataset.theme = resolved;
      root.style.colorScheme = resolved;
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [settings.theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.largeText = String(settings.largeText);
    root.dataset.highContrast = String(settings.highContrast);
    root.dataset.reducedMotion = String(settings.reducedMotion);
  }, [settings.largeText, settings.highContrast, settings.reducedMotion]);

  return null;
}

export function AppProviders({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <I18nProvider>
      <AuthProvider>
        <ToastProvider>
          <SettingsApplier />
          {children}
        </ToastProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
