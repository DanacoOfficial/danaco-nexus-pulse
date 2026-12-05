// services/accounts — konfiguracja z zmiennych środowiskowych. Hasło bazy i sekret sesji z plików wskazanych zmiennymi.
import { readFileSync } from "node:fs";
import { env, numberEnv } from "@nexus-pulse/core";

function secret(fileEnvName: string, defaultValue = ""): string {
  const path = process.env[fileEnvName];
  if (!path) return defaultValue;
  try {
    return readFileSync(path, "utf8").trim();
  } catch {
    return defaultValue;
  }
}

export const config = {
  stage: env("NEXUS_PULSE_STAGE", "staging"),
  http: {
    host: env("NEXUS_PULSE_ACCOUNTS_HOST", "127.0.0.1"),
    port: numberEnv("NEXUS_PULSE_ACCOUNTS_PORT", 9071),
  },
  db: {
    host: env("NEXUS_PULSE_DB_HOST", "127.0.0.1"),
    port: numberEnv("NEXUS_PULSE_DB_PORT", 5432),
    name: env("NEXUS_PULSE_DB_NAME", "nexus_pulse"),
    user: env("NEXUS_PULSE_DB_USER", "danaco_nexus_pulse"),
    password: () => secret("NEXUS_PULSE_DB_PASSWORD_FILE"),
  },
  admin: {
    /** Adresy e-mail kont, które dostają rolę administratora przy logowaniu (lista po przecinku). */
    emails: env("NEXUS_PULSE_ADMIN_EMAILS", "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  },
  limits: {
    loginPerWindow: numberEnv("NEXUS_PULSE_LOGIN_ATTEMPTS", 8),
    loginWindowMinutes: numberEnv("NEXUS_PULSE_LOGIN_WINDOW_MINUTES", 10),
    registerPerHour: numberEnv(
      "NEXUS_PULSE_REGISTER_PER_HOUR",
      env("NEXUS_PULSE_STAGE", "staging") === "production" ? 6 : 120,
    ),
    writesPerMinute: numberEnv("NEXUS_PULSE_WRITES_PER_MINUTE", 120),
    maxConversationsPerAccount: numberEnv("NEXUS_PULSE_MAX_CONVERSATIONS", 2000),
  },
  session: {
    secret: () => secret("NEXUS_PULSE_SESSION_SECRET_FILE", "dev-nexus-pulse-session-secret"),
    ttlHours: numberEnv("NEXUS_PULSE_SESSION_TTL_HOURS", 720),
    cookieName: "nexus_pulse_session",
    secure: env("NEXUS_PULSE_STAGE", "staging") === "production",
  },
} as const;
