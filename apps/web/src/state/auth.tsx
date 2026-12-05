// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/state/auth.tsx
// Responsibility:   Auth and settings state: loads the profile and settings from the accounts API, caches them locally and saves changes with a delay.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import { webConfig } from "@/lib/config";
import type * as React from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, DEFAULT_SETTINGS, api, type Profile, type UserSettings } from "@/lib/api";
import { useI18n } from "./i18n";

const SETTINGS_KEY = "nexus-pulse-settings";

export type AuthStatus = "loading" | "anonymous" | "authenticated";

interface AuthValue {
  status: AuthStatus;
  user: Profile | null;
  settings: UserSettings;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;
  setUserName: (name: string) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

function readLocalSettings(): UserSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<UserSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function writeLocalSettings(settings: UserSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Pamięć lokalna jest niedostępna (tryb prywatny), więc ustawienia istnieją tylko w tej karcie.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { setLanguage } = useI18n();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const pending = useRef<Partial<UserSettings>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const data = await api.me();
      setUser(data.user);
      setSettings(data.settings);
      setLanguage(data.settings.language);
      setStatus("authenticated");
    } catch (error) {
      const local = readLocalSettings();
      setUser(null);
      setSettings(local);
      setStatus("anonymous");
      if (!(error instanceof ApiError) || error.status !== 401) return;
    }
  }, [setLanguage]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string): Promise<void> => {
      await api.login(email, password);
      await refresh();
    },
    [refresh],
  );

  const register = useCallback(
    async (email: string, name: string, password: string): Promise<void> => {
      await api.register(email, name, password);
      await refresh();
    },
    [refresh],
  );

  const logout = useCallback(async (): Promise<void> => {
    await api.logout().catch(() => undefined);
    setUser(null);
    setSettings(readLocalSettings());
    setStatus("anonymous");
  }, []);

  const flush = useCallback(async (): Promise<void> => {
    const patch = pending.current;
    pending.current = {};
    if (Object.keys(patch).length === 0) return;
    try {
      const result = await api.saveSettings(patch);
      setSettings(result.settings);
    } catch {
      // Ostatnia wartość zostaje w stanie lokalnym, a kolejna zmiana ponowi zapis.
    }
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>): Promise<void> => {
      setSettings((current) => {
        const next = { ...current, ...patch };
        if (status !== "authenticated") writeLocalSettings(next);
        return next;
      });
      if (patch.language) setLanguage(patch.language);
      if (status !== "authenticated") return;
      pending.current = { ...pending.current, ...patch };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), webConfig.ui.settingsSaveDelayMs);
    },
    [flush, setLanguage, status],
  );

  const resetSettings = useCallback(async (): Promise<void> => {
    pending.current = {};
    if (status === "authenticated") {
      const result = await api.resetSettings();
      setSettings(result.settings);
      setLanguage(result.settings.language);
      return;
    }
    writeLocalSettings(DEFAULT_SETTINGS);
    setSettings(DEFAULT_SETTINGS);
    setLanguage(DEFAULT_SETTINGS.language);
  }, [setLanguage, status]);

  const setUserName = useCallback((name: string): void => {
    setUser((current) => (current ? { ...current, name } : current));
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ status, user, settings, refresh, login, register, logout, updateSettings, resetSettings, setUserName }),
    [status, user, settings, refresh, login, register, logout, updateSettings, resetSettings, setUserName],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth poza AuthProvider");
  return value;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
