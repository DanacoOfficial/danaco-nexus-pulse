// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/state/i18n.tsx
// Responsibility:   Language state and translation function provider; remembers the language in local storage.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import type * as React from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { detectLanguage, isLanguage, translate, type Language, type MessageKey, type Params } from "@/lib/i18n/core";

const STORAGE_KEY = "nexus-pulse-language";

interface I18nValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: MessageKey, params?: Params) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [language, setLanguageState] = useState<Language>("pl");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    setLanguageState(isLanguage(stored) ? stored : detectLanguage(navigator.languages));
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const t = useCallback((key: MessageKey, params?: Params) => translate(language, key, params), [language]);
  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n poza I18nProvider");
  return value;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
