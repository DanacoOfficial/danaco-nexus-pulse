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
  sesja: {
    sekret: () => sekret("NEXUS_ZIKO_SESSION_SECRET_FILE", "dev-nexus-ziko-sekret-sesji"),
    ttlGodziny: liczbaEnv("NEXUS_ZIKO_SESSION_TTL_HOURS", 720),
    nazwaCiasteczka: "nexus_ziko_sesja",
    bezpieczne: env("NEXUS_ZIKO_STAGE", "staging") === "production",
  },
} as const;
