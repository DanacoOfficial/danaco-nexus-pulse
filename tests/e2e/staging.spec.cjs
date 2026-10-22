// Testy e2e Nexus Ziko drogą użytkownika: strona startowa, przełącznik płci, tryb tekstowy (odpowiedź modelu w dymku),
// konto (rejestracja, sesja, wylogowanie), PWA (manifest, service worker), kontrakt API.
const { test, expect } = require("@playwright/test");

test.describe("strona startowa", () => {
  test("ładuje się z tytułem, przełącznikiem płci i trybami", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Nexus Ziko/i);
    await expect(page.getByRole("radio", { name: "On", exact: true })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Ona", exact: true })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Tekst" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Głos" })).toBeVisible();
  });

  test("przełącznik płci zapamiętuje wybór", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("radio", { name: "Ona", exact: true }).click();
    await expect(page.getByRole("radio", { name: "Ona", exact: true })).toBeChecked();
    await page.reload();
    await expect(page.getByRole("radio", { name: "Ona", exact: true })).toBeChecked();
    await page.getByRole("radio", { name: "On", exact: true }).click();
    await expect(page.getByRole("radio", { name: "On", exact: true })).toBeChecked();
  });

  test("zmiana płci bez błędu klienta: po przeładowaniu z zapamiętaną Ona i w trakcie wczytywania twarzy", async ({ page }) => {
    // regresja: przeładowanie z zapamiętaną płcią k wymieniało awatar w trakcie wczytywania → „Application error”
    const bledy = [];
    page.on("pageerror", (e) => bledy.push(e.message));
    await page.goto("/");
    await page.getByRole("radio", { name: "Ona", exact: true }).click();
    await page.reload();
    await expect(page.getByRole("radio", { name: "Ona", exact: true })).toBeChecked();
    // szybkie przełączenia, zanim głowa zdąży się wczytać
    await page.getByRole("radio", { name: "On", exact: true }).click();
    await page.getByRole("radio", { name: "Ona", exact: true }).click();
    await page.getByRole("radio", { name: "On", exact: true }).click();
    await expect(page.getByRole("radio", { name: "On", exact: true })).toBeChecked();
    await expect(page.locator("canvas.nexus-scena, .nexus-scena canvas").first()).toBeVisible();
    // błędy przychodzą asynchronicznie (koniec wczytywania modelu): okno obserwacji
    await page.waitForTimeout(6000);
    await expect(page.getByRole("heading", { name: /Application error/i })).toHaveCount(0);
    expect(bledy).toEqual([]);
  });

  test("tryb tekstowy: pytanie i odpowiedź modelu w dymku", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "Tekst" }).click();
    const pole = page.getByLabel("Wiadomość tekstowa");
    await pole.fill("Odpowiedz jednym krótkim zdaniem: jak masz na imię?");
    await pole.press("Enter");
    const dymki = page.locator(".nexus-bania");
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
    expect((await request.get("/face/glowa.glb")).ok()).toBeTruthy();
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
