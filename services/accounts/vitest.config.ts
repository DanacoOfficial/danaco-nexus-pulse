import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Wartości zmiennych wymaganych przez config.ts na czas testów (adresy lokalne, plik sekretu z katalogu tests/fixtures).
export default defineConfig({
  test: {
    env: {
      DANACO_NEXUS_PULSE_ACCOUNTS_PORT: "9081",
      DANACO_NEXUS_PULSE_DB_HOST: "127.0.0.1",
      DANACO_NEXUS_PULSE_SESSION_SECRET_FILE: fileURLToPath(
        new URL("../../tests/fixtures/session-secret.txt", import.meta.url),
      ),
    },
  },
});
