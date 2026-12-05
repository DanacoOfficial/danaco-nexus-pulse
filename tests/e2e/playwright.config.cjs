// Konfiguracja testów e2e Nexus Pulse (Playwright). Adres badanego etapu w NEXUS_PULSE_E2E_URL (domyślnie staging).
// Uruchomienie na serwerze: NODE_PATH=/danaco-nexus/danaco-programs/kod/node/lib/node_modules playwright test -c tests/e2e/playwright.config.cjs
const { defineConfig, devices } = require("@playwright/test");

const baseURL = process.env.NEXUS_PULSE_E2E_URL || "https://pulse.danaco-nexus.pl";
// Wprowadzenie dla nowych użytkowników zakrywa stronę; testy startują z ustawieniem „wprowadzenie ukończone”.
const storageState = {
  cookies: [],
  origins: [
    {
      origin: new URL(baseURL).origin,
      localStorage: [{ name: "nexus-pulse-settings", value: JSON.stringify({ onboardingDone: true }) }],
    },
  ],
};

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: /.*\.spec\.cjs/,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  workers: 2,
  retries: 1,
  reporter: [["list"], ["json", { outputFile: process.env.NEXUS_PULSE_E2E_REPORT || "/tmp/nexus-pulse-e2e.json" }]],
  use: {
    baseURL,
    storageState,
    locale: "pl-PL",
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
});
