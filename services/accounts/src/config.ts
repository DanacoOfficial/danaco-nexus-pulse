// services/accounts — konfiguracja z zmiennych środowiskowych. Hasło bazy i sekret sesji z plików wskazanych zmiennymi.
import { readFileSync } from "node:fs";
import { env, liczbaEnv } from "@nexus-ziko/core";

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
  stage: env("NEXUS_ZIKO_STAGE", "staging"),
  http: {
    host: env("NEXUS_ZIKO_ACCOUNTS_HOST", "127.0.0.1"),
    port: liczbaEnv("NEXUS_ZIKO_ACCOUNTS_PORT", 9071),
  },
  db: {
    host: env("NEXUS_ZIKO_DB_HOST", "127.0.0.1"),
    port: liczbaEnv("NEXUS_ZIKO_DB_PORT", 5432),
    nazwa: env("NEXUS_ZIKO_DB_NAME", "nexus_ziko"),
    uzytkownik: env("NEXUS_ZIKO_DB_USER", "danaco_nexus_ziko"),
    haslo: () => sekret("NEXUS_ZIKO_DB_PASSWORD_FILE"),
  },
  admin: {
    /** Adresy e-mail kont, które dostają rolę administratora przy logowaniu (lista po przecinku). */
    emails: env("NEXUS_ZIKO_ADMIN_EMAILS", "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  },
  limits: {
    loginPerWindow: liczbaEnv("NEXUS_ZIKO_LOGIN_ATTEMPTS", 8),
    loginWindowMinutes: liczbaEnv("NEXUS_ZIKO_LOGIN_WINDOW_MINUTES", 10),
    registerPerHour: liczbaEnv("NEXUS_ZIKO_REGISTER_PER_HOUR", env("NEXUS_ZIKO_STAGE", "staging") === "production" ? 6 : 120),
    writesPerMinute: liczbaEnv("NEXUS_ZIKO_WRITES_PER_MINUTE", 120),
    maxConversationsPerAccount: liczbaEnv("NEXUS_ZIKO_MAX_CONVERSATIONS", 2000),
  },
  sesja: {
    sekret: () => sekret("NEXUS_ZIKO_SESSION_SECRET_FILE", "dev-nexus-ziko-sekret-sesji"),
    ttlGodziny: liczbaEnv("NEXUS_ZIKO_SESSION_TTL_HOURS", 720),
    nazwaCiasteczka: "nexus_ziko_sesja",
    bezpieczne: env("NEXUS_ZIKO_STAGE", "staging") === "production",
  },
} as const;
