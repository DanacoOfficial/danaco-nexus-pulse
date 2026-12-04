# apps/web — aplikacja webowa Nexus Pulse

## Cel

Interfejs produktu: pełnoekranowa animacja wejścia → wizualizator głosu (WebGL) reagujący na mikrofon i mowę asystenta
w czasie rzeczywistym, tryb tekstowy, konta, panel ustawień. PWA z automatyczną aktualizacją (instalacja na telefonie).
Next.js (App Router). Konfiguracja i funkcje wyłącznie przez zmienne środowiskowe (feature flags; patrz `.env.example`
w korzeniu repozytorium). Brak ciężkich zasobów poza repozytorium: animacja jest liczona w shaderze.

## Kto korzysta

Użytkownicy końcowi (przeglądarka, telefon jako PWA); backend `services/api` (WebSocket) i `services/accounts`.

## Wykaz

| Plik/katalog      | Rola                                                                                                                                          | Kto tworzy     | Trwały |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------ |
| `package.json`    | manifest aplikacji                                                                                                                            | konto projektu | tak    |
| `README.md`       | ten opis                                                                                                                                      | konto projektu | tak    |
| `app/`            | strony: rozmowa, historia (`conversations`), ustawienia, konto, pomoc, prywatność, regulamin, o aplikacji, administracja, offline, 404 i błąd | konto projektu | tak    |
| `src/components/` | powłoka aplikacji, formularze konta, panele, Markdown, onboarding, elementy interfejsu                                                        | konto projektu | tak    |
| `src/state/`      | konteksty: język, konto, powiadomienia, ustawienia                                                                                            | konto projektu | tak    |
| `src/lib/`        | klient API, i18n PL/EN, formatowanie, Markdown, skróty klawiszowe, testy (Vitest)                                                             | konto projektu | tak    |
| `tests/e2e/`      | testy Playwright                                                                                                                              | konto projektu | tak    |
| `public/`         | zasoby statyczne (ikony PWA, manifest, znak marki)                                                                                            | konto projektu | tak    |

## Sprzątanie

Wynik budowy (`.next/`) poza repozytorium (`.gitignore`); zasoby ciężkie 3D w `build/` projektu.
