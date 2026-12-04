# tests — testy Nexus Pulse

## Cel

Testy produktu: jednostkowe (Vitest), e2e (Playwright: rozmowa głosowa i tekstowa drogą użytkownika), obciążeniowe
(k6: WebSocket toru głosowego) i dostępności (WCAG, Lighthouse). Uruchamiane raz przed commitem gotowej zmiany i raz
przed wydaniem do staging.

## Kto korzysta

Sesje rozwoju, potok CI (`.github/workflows/pr-checks.yml`), wydanie do staging.

## Wykaz

| Plik/katalog | Rola                                                                                                                                                                                                                                                                                                                                                                                                        | Kto tworzy     | Trwały |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------ |
| `README.md`  | ten opis                                                                                                                                                                                                                                                                                                                                                                                                    | konto projektu | tak    |
| `unit/`      | testy jednostkowe                                                                                                                                                                                                                                                                                                                                                                                           | konto projektu | tak    |
| `e2e/`       | testy end-to-end (Playwright): `staging.spec.cjs` (strona, płeć, tryb tekstowy z odpowiedzią modelu, konto, PWA, API) i `app.spec.cjs` (strony informacyjne, ustawienia, konto, historia i eksport rozmów, dostępność) na adresie z `NEXUS_PULSE_E2E_URL`; uruchomienie: `NODE_PATH=/danaco-nexus/danaco-programs/kod/node/lib/node_modules TMPDIR=/tmp playwright test -c tests/e2e/playwright.config.cjs` | konto projektu | tak    |
| `load/`      | testy obciążeniowe (k6)                                                                                                                                                                                                                                                                                                                                                                                     | konto projektu | tak    |
| `wcag/`      | audyty dostępności                                                                                                                                                                                                                                                                                                                                                                                          | konto projektu | tak    |

## Sprzątanie

Wyniki (`coverage/`) poza repozytorium.
