// Testy e2e Nexus Pulse drogą użytkownika: strona startowa, tryb tekstowy (odpowiedź modelu w dymku),
// konto (rejestracja, sesja, wylogowanie), PWA (manifest, service worker), kontrakt API.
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
    const pole = page.getByLabel("Wiadomość tekstowa");
    await pole.fill("Odpowiedz jednym krótkim zdaniem: jak masz na imię?");
    await pole.press("Enter");
    const dymki = page.locator(".pulse-bubble");
    await expect(dymki).toHaveCount(2, { timeout: 60_000 });
    await expect(dymki.nth(1)).not.toHaveText("", { timeout: 60_000 });
  });
});

test.describe("API i PWA", () => {
  test("health, kontrakt, manifest i service worker", async ({ request }) => {
    const health = await request.get("/api/health");
    expect(health.ok()).toBeTruthy();
    const dane = await health.json();
    expect(dane.status).toBe("ok");
    expect(dane.wersja).toMatch(/^\d{4}-\d{2}-\d{2}-/);
    const kontrakt = await request.get("/api/kontrakt");
    expect((await kontrakt.json()).wersjaKontraktu).toMatch(/^\d+\.\d+\.\d+$/);
    expect((await request.get("/manifest.webmanifest")).ok()).toBeTruthy();
    expect((await request.get("/sw.js")).ok()).toBeTruthy();
  });
});

test.describe("konto", () => {
  test("rejestracja, sesja i wylogowanie", async ({ request }) => {
    const email = `e2e-${Date.now()}@danaco-group.pl`;
    const rejestracja = await request.post("/api/auth/register", {
      data: { email, nazwa: "Test e2e", haslo: "Haslo-e2e-2026!" },
    });
    expect(rejestracja.status()).toBe(200);
    expect((await rejestracja.json()).uzytkownik.email).toBe(email);
    const ja = await request.get("/api/auth/me");
    expect(ja.status()).toBe(200);
    const wylogowanie = await request.post("/api/auth/logout");
    expect(wylogowanie.ok()).toBeTruthy();
    expect((await request.get("/api/auth/me")).status()).toBe(401);
    const logowanie = await request.post("/api/auth/login", { data: { email, haslo: "Haslo-e2e-2026!" } });
    expect(logowanie.status()).toBe(200);
    expect((await request.get("/api/auth/me")).status()).toBe(200);
  });

  test("strona konta ma formularz", async ({ page }) => {
    await page.goto("/konto");
    await expect(page.getByLabel(/e-mail/i).first()).toBeVisible();
    await expect(page.getByLabel(/hasło/i).first()).toBeVisible();
  });
});
