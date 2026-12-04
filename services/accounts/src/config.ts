// services/accounts — konfiguracja z zmiennych środowiskowych. Hasło bazy i sekret sesji z plików wskazanych zmiennymi.
import { readFileSync } from "node:fs";
import { env, liczbaEnv } from "@nexus-pulse/core";

function sekret(nazwaFile: string, domyslny = ""): string {
  const sciezka = process.env[nazwaFile];
  if (!sciezka) return domyslny;
  try {
    return readFileSync(sciezka, "utf8").trim();
  } catch {
    return domyslny;
  }
}

export const config = {
  stage: env("NEXUS_PULSE_STAGE", "staging"),
  http: {
    host: env("NEXUS_PULSE_ACCOUNTS_HOST", "127.0.0.1"),
    port: liczbaEnv("NEXUS_PULSE_ACCOUNTS_PORT", 9071),
  },
  db: {
    host: env("NEXUS_PULSE_DB_HOST", "127.0.0.1"),
    port: liczbaEnv("NEXUS_PULSE_DB_PORT", 5432),
    nazwa: env("NEXUS_PULSE_DB_NAME", "nexus_pulse"),
    uzytkownik: env("NEXUS_PULSE_DB_USER", "danaco_nexus_pulse"),
    haslo: () => sekret("NEXUS_PULSE_DB_PASSWORD_FILE"),
  },
  admin: {
    /** Adresy e-mail kont, które dostają rolę administratora przy logowaniu (lista po przecinku). */
    emails: env("NEXUS_PULSE_ADMIN_EMAILS", "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  },
  limits: {
    loginPerWindow: liczbaEnv("NEXUS_PULSE_LOGIN_ATTEMPTS", 8),
    loginWindowMinutes: liczbaEnv("NEXUS_PULSE_LOGIN_WINDOW_MINUTES", 10),
    registerPerHour: liczbaEnv(
      "NEXUS_PULSE_REGISTER_PER_HOUR",
      env("NEXUS_PULSE_STAGE", "staging") === "production" ? 6 : 120,
    ),
    writesPerMinute: liczbaEnv("NEXUS_PULSE_WRITES_PER_MINUTE", 120),
    maxConversationsPerAccount: liczbaEnv("NEXUS_PULSE_MAX_CONVERSATIONS", 2000),
  },
  sesja: {
    sekret: () => sekret("NEXUS_PULSE_SESSION_SECRET_FILE", "dev-nexus-pulse-sekret-sesji"),
    ttlGodziny: liczbaEnv("NEXUS_PULSE_SESSION_TTL_HOURS", 720),
    nazwaCiasteczka: "nexus_pulse_sesja",
    bezpieczne: env("NEXUS_PULSE_STAGE", "staging") === "production",
  },
} as const;
