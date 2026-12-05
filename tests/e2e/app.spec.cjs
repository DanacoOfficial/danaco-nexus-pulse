// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/app.spec.cjs
// Responsibility:   Playwright end-to-end tests of information pages, settings, account, history, export and accessibility against a running stage.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Testy e2e funkcji aplikacji Nexus Pulse: konto (rejestracja, siła hasła, wylogowanie), ustawienia, historia rozmów,
// eksport, strony informacyjne, dostęp administratora. Dane testowe: konto z unikalnym adresem e-mail na uruchomienie.
const { test, expect } = require("@playwright/test");

const unique = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
const PASSWORD = "Zielony-Rower-2026!";

async function register(page, email) {
  await page.goto("/account");
  await page.getByRole("radio", { name: "Rejestracja" }).click();
  await page.getByLabel("Imię").fill("Test E2E");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Utwórz konto" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page
    .getByRole("button", { name: "Pomiń" })
    .click({ timeout: 8000 })
    .catch(() => undefined);
}

test.describe("strony informacyjne", () => {
  test("pomoc, prywatność, regulamin i o aplikacji mają treść i nawigację", async ({ page, isMobile }) => {
    for (const [path, heading] of [
      ["/help", "Pomoc"],
      ["/privacy", "Polityka prywatności"],
      ["/terms", "Regulamin"],
      ["/about", "O Nexus Pulse"],
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      if (!isMobile) await expect(page.getByRole("link", { name: "Historia" }).first()).toBeVisible();
    }
  });

  test("nieznany adres pokazuje stronę 404 z powrotem do rozmowy", async ({ page }) => {
    await page.goto("/nie-ma-takiej-strony");
    await expect(page.getByRole("heading", { name: "Nie ma takiej strony" })).toBeVisible();
    await page.getByRole("link", { name: "Wróć do rozmowy" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("FAQ w pomocy rozwija odpowiedź", async ({ page }) => {
    await page.goto("/help");
    const summary = page.getByText("Jak zacząć rozmowę?");
    await summary.click();
    await expect(page.getByText("dotknij mikrofonu i mów")).toBeVisible();
  });
});

test.describe("ustawienia bez konta", () => {
  test("zmiana języka i motywu jest zapamiętana po przeładowaniu", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Ustawienia" })).toBeVisible();
    await page.getByRole("radio", { name: "English" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await page.getByRole("tab", { name: "Appearance" }).click();
    await page.getByRole("radio", { name: "Light" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("historia rozmów dla niezalogowanego prosi o zalogowanie", async ({ page }) => {
    await page.goto("/conversations");
    await expect(page.getByText("Zaloguj się, aby zobaczyć historię rozmów.")).toBeVisible();
  });

  test("administracja jest niedostępna bez roli administratora", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.getByText("Ta strona jest dostępna tylko dla administratorów.")).toBeVisible();
  });
});

test.describe("konto i historia", () => {
  test("rejestracja pokazuje siłę hasła, loguje i pozwala się wylogować", async ({ page }) => {
    await page.goto("/account");
    await page.getByRole("radio", { name: "Rejestracja" }).click();
    await page.getByLabel("Hasło", { exact: true }).fill("abc");
    await expect(page.getByText("Hasło jest za krótkie")).toBeVisible();
    await register(page, unique());
    await page.goto("/account");
    await expect(page.getByRole("heading", { name: /Cześć, Test E2E/ })).toBeVisible();
    await page.getByRole("button", { name: /Test E2E/ }).click();
    await page.getByRole("menuitem", { name: "Wyloguj" }).click();
    await page.goto("/account");
    await expect(page.getByRole("heading", { name: "Zaloguj się" })).toBeVisible();
  });

  test("zła próba logowania pokazuje komunikat, a nie loguje", async ({ page }) => {
    await page.goto("/account");
    await page.getByLabel("E-mail").fill("nie-istnieje@example.test");
    await page.getByLabel("Hasło", { exact: true }).fill("jakies-haslo-123");
    await page.getByRole("button", { name: "Zaloguj" }).click();
    await expect(page.getByText("Niepoprawny e-mail lub hasło.")).toBeVisible();
  });

  test("ustawienia konta zapisują się na serwerze i wracają po ponownym wejściu", async ({ page }) => {
    await register(page, unique());
    await page.goto("/settings");
    await page.getByRole("tab", { name: "Asystent" }).click();
    await page.getByLabel("Własna instrukcja dla asystenta").fill("Odpowiadaj bardzo krótko.");
    await page.getByLabel("Własna instrukcja dla asystenta").blur();
    await expect(page.getByText("Zapisano").first()).toBeVisible();
    await page.waitForTimeout(1200);
    await page.reload();
    await page.getByRole("tab", { name: "Asystent" }).click();
    await expect(page.getByLabel("Własna instrukcja dla asystenta")).toHaveValue("Odpowiadaj bardzo krótko.");
  });

  test("rozmowa tekstowa zapisuje się w historii, da się ją otworzyć, wyeksportować i usunąć", async ({
    page,
    request,
  }) => {
    await register(page, unique());
    await page.getByRole("tab", { name: "Tekst" }).click();
    const field = page.getByLabel("Wiadomość tekstowa");
    await field.fill("Odpowiedz jednym krótkim zdaniem: jaki jest pierwszy miesiąc roku?");
    await field.press("Enter");
    await expect(page.locator(".pulse-bubble")).toHaveCount(2, { timeout: 60_000 });
    await expect(page.getByText("Rozmowa zapisana")).toBeVisible({ timeout: 20_000 });

    await page.goto("/conversations");
    const row = page.getByRole("link", { name: /Odpowiedz jednym krótkim zdaniem/i }).first();
    await expect(row).toBeVisible();
    await row.click();
    await expect(page.getByText("jaki jest pierwszy miesiąc roku?")).toBeVisible();

    const exportLink = page.getByRole("menuitem", { name: "Markdown (.md)" });
    await page.getByRole("button", { name: "Eksportuj" }).click();
    const href = await exportLink.getAttribute("href");
    const response = await page.request.get(href);
    expect(response.ok()).toBeTruthy();
    expect(response.headers()["content-disposition"]).toContain(".md");
    expect(await response.text()).toContain("# ");

    await page.getByRole("button", { name: "Więcej" }).click();
    await page.getByRole("menuitem", { name: "Usuń rozmowę" }).click();
    await page.getByRole("button", { name: "Usuń" }).click();
    await expect(page).toHaveURL(/\/conversations$/);
    await expect(page.getByText("Nie masz jeszcze zapisanych rozmów.")).toBeVisible();
    expect(request).toBeTruthy();
  });

  test("zmiana hasła wymaga poprawnego obecnego hasła", async ({ page }) => {
    await register(page, unique());
    await page.goto("/account");
    await page.getByRole("tab", { name: "Bezpieczeństwo" }).click();
    await page.getByLabel("Obecne hasło").fill("zle-haslo-123");
    await page.getByLabel("Nowe hasło", { exact: true }).fill("Nowe-Haslo-2026!x");
    await page.getByLabel("Powtórz nowe hasło").fill("Nowe-Haslo-2026!x");
    await page.getByRole("button", { name: "Zmień hasło" }).click();
    await expect(page.getByText("Obecne hasło jest niepoprawne.")).toBeVisible();
  });
});

test.describe("dostępność podstawowa", () => {
  test("link pomijający nawigację przenosi do treści, a okno dialogowe zamyka się Escape", async ({ page }) => {
    await page.goto("/help");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Przejdź do treści" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main")).toBeFocused();
    await page.keyboard.press("?");
    await expect(page.getByRole("dialog", { name: "Skróty klawiszowe" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
