# tests — testy Nexus Ziko

## Cel
Testy produktu: jednostkowe (Vitest), e2e (Playwright: rozmowa głosowa i tekstowa drogą użytkownika), obciążeniowe
(k6: WebSocket toru głosowego) i dostępności (WCAG, Lighthouse). Uruchamiane raz przed commitem gotowej zmiany i raz
przed wydaniem do staging.

## Kto korzysta
Sesje rozwoju, potok CI (`.github/workflows/ci.yml`), wydanie do staging.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `unit/` | testy jednostkowe | konto projektu | tak |
| `e2e/` | testy end-to-end (Playwright) | konto projektu | tak |
| `load/` | testy obciążeniowe (k6) | konto projektu | tak |
| `wcag/` | audyty dostępności | konto projektu | tak |

## Sprzątanie
Wyniki (`coverage/`) poza repozytorium.
