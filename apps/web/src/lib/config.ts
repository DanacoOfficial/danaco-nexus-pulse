// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/lib/config.ts
// Responsibility:   Implements config.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// apps/web — jedyny moduł konfiguracji aplikacji: zmienne DANACO_NEXUS_PULSE_* (typ, wartość domyślna, walidacja).
// Wartości są wstawiane przy budowie (`env` w next.config.ts), więc błędna wartość zatrzymuje budowę, a w przeglądarce
// czytana jest już zwalidowana. Odwołania `process.env.NAZWA` muszą być dosłowne, bo tylko takie Next podmienia.
// Opis każdej zmiennej jest w .env.example. PORT i HOSTNAME serwera standalone czyta sam Next.js (nie kod aplikacji).
import { readConfiguration, type EnvironmentReader, type EnvironmentSource } from "@nexus-pulse/core/environment";

/** Zmienne aplikacji web; lista jest też źródłem kluczy `env` w next.config.ts. */
export const WEB_VARIABLES = [
  "DANACO_NEXUS_PULSE_PUBLIC_API_URL",
  "DANACO_NEXUS_PULSE_PUBLIC_ACCOUNTS_URL",
  "DANACO_NEXUS_PULSE_CONTACT_EMAIL",
  "DANACO_NEXUS_PULSE_SPEECH_LANGUAGE",
  "DANACO_NEXUS_PULSE_FEATURE_INTRO_ANIMATION",
  "DANACO_NEXUS_PULSE_FEATURE_PWA_AUTOUPDATE",
] as const;

/** Źródło ze zmiennymi procesu budowy (dosłowne odwołania, żeby Next mógł je podmienić). */
export function processSource(): EnvironmentSource {
  return {
    DANACO_NEXUS_PULSE_PUBLIC_API_URL: process.env.DANACO_NEXUS_PULSE_PUBLIC_API_URL,
    DANACO_NEXUS_PULSE_PUBLIC_ACCOUNTS_URL: process.env.DANACO_NEXUS_PULSE_PUBLIC_ACCOUNTS_URL,
    DANACO_NEXUS_PULSE_CONTACT_EMAIL: process.env.DANACO_NEXUS_PULSE_CONTACT_EMAIL,
    DANACO_NEXUS_PULSE_SPEECH_LANGUAGE: process.env.DANACO_NEXUS_PULSE_SPEECH_LANGUAGE,
    DANACO_NEXUS_PULSE_FEATURE_INTRO_ANIMATION: process.env.DANACO_NEXUS_PULSE_FEATURE_INTRO_ANIMATION,
    DANACO_NEXUS_PULSE_FEATURE_PWA_AUTOUPDATE: process.env.DANACO_NEXUS_PULSE_FEATURE_PWA_AUTOUPDATE,
  };
}

export function describeConfiguration(env: EnvironmentReader) {
  return {
    /** Adres API czasu rzeczywistego dla przeglądarki; pusty = ten sam host (Caddy kieruje /ws i /api). */
    publicApiUrl: env.url("PUBLIC_API_URL", { default: "" }),
    /** Adres usługi kont dla przeglądarki; pusty = ten sam host. */
    publicAccountsUrl: env.url("PUBLIC_ACCOUNTS_URL", { default: "" }),
    /** Adres kontaktowy pokazywany na stronie pomocy. */
    contactEmail: env.text("CONTACT_EMAIL", {
      default: "support@danaco-group.pl",
      pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    }),
    /** Język rozpoznawania mowy wysyłany przy starcie sesji. */
    speechLanguage: env.text("SPEECH_LANGUAGE", { default: "pl-PL", pattern: /^[a-z]{2,3}-[A-Z]{2}$/ }),
    features: {
      introAnimation: env.flag("FEATURE_INTRO_ANIMATION", { default: true }),
      pwaAutoupdate: env.flag("FEATURE_PWA_AUTOUPDATE", { default: true }),
    },
  } as const;
}

export type WebConfig = ReturnType<typeof describeConfiguration>;

export function loadConfiguration(source: EnvironmentSource = processSource()): WebConfig {
  return readConfiguration("apps/web", describeConfiguration, source);
}

export const webConfig = loadConfiguration();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
