import { defineConfig } from "vitest/config";

// Wartości zmiennych wymaganych przez config.ts na czas testów (adresy lokalne, bez sieci).
export default defineConfig({
  test: {
    env: {
      DANACO_NEXUS_PULSE_API_PORT: "9080",
      DANACO_NEXUS_PULSE_ACCOUNTS_URL: "http://127.0.0.1:9081",
    },
  },
});
