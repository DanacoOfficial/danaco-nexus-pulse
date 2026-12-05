<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/web/README.md -->
<!-- Responsibility:   Describes the web application component: purpose, directory map, run commands and cleanup rules. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# apps/web — aplikacja webowa Nexus Pulse

## Cel

Interfejs produktu: pełnoekranowa animacja wejścia i wizualizator głosu (WebGL) reagujący na mikrofon i mowę asystenta
w czasie rzeczywistym, tryb tekstowy, konta, panel ustawień. Service worker (Serwist) obsługuje stronę offline i aktualizację.
Next.js (App Router). Konfiguracja i funkcje wyłącznie przez zmienne środowiskowe (feature flags; patrz `.env.example`
w korzeniu repozytorium). Brak ciężkich zasobów poza repozytorium: animacja jest liczona w shaderze.

## Kto korzysta

Użytkownicy końcowi (przeglądarka na komputerze i telefonie); backend `services/api` (WebSocket) i `services/accounts`.

## Wykaz

| Plik/katalog      | Rola                                                                                                                                          | Kto tworzy     | Trwały |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------ |
| `package.json`    | manifest aplikacji                                                                                                                            | konto projektu | tak    |
| `README.md`       | ten opis                                                                                                                                      | konto projektu | tak    |
| `app/`            | strony: rozmowa, historia (`conversations`), ustawienia, konto, pomoc, prywatność, regulamin, o aplikacji, administracja, offline, 404 i błąd | konto projektu | tak    |
| `src/components/` | powłoka aplikacji, formularze konta, panele, Markdown, onboarding, elementy interfejsu                                                        | konto projektu | tak    |
| `src/state/`      | konteksty: język, konto, powiadomienia, ustawienia                                                                                            | konto projektu | tak    |
| `src/lib/`        | klient API, i18n PL/EN, formatowanie, Markdown, skróty klawiszowe                                                                             | konto projektu | tak    |
| `tests/`          | testy jednostkowe (Vitest); testy e2e (Playwright) leżą w `tests/e2e/` korzenia repozytorium                                                  | konto projektu | tak    |
| `public/`         | zasoby statyczne; plik `sw.js` powstaje przy budowie                                                                                          | konto projektu | nie    |

## Sprzątanie

Wynik budowy (`.next/`) poza repozytorium (`.gitignore`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
