// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/staging.spec.cjs
// Responsibility:   Playwright end-to-end tests of the start page, text mode, account creation and API contract against a running stage.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Testy e2e Nexus Pulse drogą użytkownika: strona startowa, tryb tekstowy (odpowiedź modelu w dymku),
// konto (rejestracja, sesja, wylogowanie), service worker, kontrakt API.
const { test, expect } = require("@playwright/test");

test.describe("strona startowa", () => {
  test("ładuje się z tytułem, wizualizatorem głosu i trybami", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Nexus Pulse/i);
    await expect(page.locator(".pulse-orb")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Tekst" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Głos" })).toBeVisible();
  });

  test("tryb tekstowy: pytanie i odpowiedź modelu w dymku", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "Tekst" }).click();
    const field = page.getByLabel("Wiadomość tekstowa");
    await field.fill("Odpowiedz jednym krótkim zdaniem: jak masz na imię?");
    await field.press("Enter");
    const bubbles = page.locator(".pulse-bubble");
    await expect(bubbles).toHaveCount(2, { timeout: 60_000 });
    await expect(bubbles.nth(1)).not.toHaveText("", { timeout: 60_000 });
  });
});

test.describe("API i service worker", () => {
  test("health, kontrakt i service worker", async ({ request }) => {
    const health = await request.get("/api/health");
    expect(health.ok()).toBeTruthy();
    const data = await health.json();
    expect(data.status).toBe("ok");
    expect(data.version).toMatch(/^\d{4}-\d{2}-\d{2}-/);
    const contract = await request.get("/api/contract");
    expect((await contract.json()).contractVersion).toMatch(/^\d+\.\d+\.\d+$/);
    expect((await request.get("/sw.js")).ok()).toBeTruthy();
  });
});

test.describe("konto", () => {
  test("rejestracja, sesja i wylogowanie", async ({ request }) => {
    const email = `e2e-${Date.now()}@danaco-group.pl`;
    const registration = await request.post("/api/auth/register", {
      data: { email, name: "Test e2e", password: "Haslo-e2e-2026!" },
    });
    expect(registration.status()).toBe(200);
    expect((await registration.json()).user.email).toBe(email);
    const ja = await request.get("/api/auth/me");
    expect(ja.status()).toBe(200);
    const logout = await request.post("/api/auth/logout");
    expect(logout.ok()).toBeTruthy();
    expect((await request.get("/api/auth/me")).status()).toBe(401);
    const login = await request.post("/api/auth/login", { data: { email, password: "Haslo-e2e-2026!" } });
    expect(login.status()).toBe(200);
    expect((await request.get("/api/auth/me")).status()).toBe(200);
  });

  test("strona konta ma formularz", async ({ page }) => {
    await page.goto("/account");
    await expect(page.getByLabel(/e-mail/i).first()).toBeVisible();
    await expect(page.getByLabel(/hasło/i).first()).toBeVisible();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
