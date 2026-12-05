// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/playwright.config.cjs
// Responsibility:   Playwright configuration: target address, timeouts, projects and reporters taken from the e2e environment module.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Konfiguracja testów e2e Nexus Pulse (Playwright). Zmienne DANACO_NEXUS_PULSE_E2E_* czyta wyłącznie environment.cjs
// (wymagany adres badanego etapu DANACO_NEXUS_PULSE_E2E_URL). Uruchomienie: playwright test -c tests/e2e/playwright.config.cjs,
// a na serwerze z NODE_PATH wskazującym katalog modułów globalnych Playwright.
const { defineConfig, devices } = require("@playwright/test");
const { readEnvironment } = require("./environment.cjs");

const { baseURL, report, locale, workers, timeout, expectTimeout, retries } = readEnvironment();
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
  timeout: timeout,
  expect: { timeout: expectTimeout },
  workers: workers,
  retries: retries,
  reporter: report ? [["list"], ["json", { outputFile: report }]] : [["list"]],
  use: {
    baseURL,
    storageState,
    locale: locale,
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
