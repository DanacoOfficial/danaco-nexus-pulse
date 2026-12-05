<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           services/accounts/README.md -->
<!-- Responsibility:   Describes the accounts service: purpose, routes, files and cleanup rules. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# services/accounts — konta, historia i ustawienia Nexus Pulse

## Cel

Rejestracja, logowanie, sesje, profil, ustawienia kont, historia rozmów z wyszukiwaniem i eksportem, opinie, zużycie, dziennik zdarzeń i administracja. Wydzielalny moduł (jednostka danaco-nexus-pulse-auth). Interfejs REST pod `/api/auth/*`; ciasteczko sesji `nexus_pulse_sesja`; hasła hashowane scrypt; ograniczanie prób logowania w tabeli `proby_logowania`.

## Kto korzysta

Aplikacja `apps/web`, `services/api` (zapis rozmów przez HTTP z przekazanym ciasteczkiem), PostgreSQL.

## Wykaz

| Plik/katalog                                                                                            | Rola                                                                                                         | Kto tworzy     | Trwały |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------- | ------ |
| `package.json`                                                                                          | manifest pakietu                                                                                             | konto projektu | tak    |
| `README.md`                                                                                             | ten opis                                                                                                     | konto projektu | tak    |
| `src/app.ts`, `src/server.ts`, `src/config.ts`                                                          | budowa aplikacji Fastify, uruchomienie, konfiguracja ze zmiennych                                            | konto projektu | tak    |
| `src/routes-account.ts`                                                                                 | rejestracja, logowanie, profil, hasło, ustawienia, sesje, aktywność, zużycie, opinie                         | konto projektu | tak    |
| `src/routes-conversations.ts`                                                                           | lista, szczegóły, zmiana, usuwanie, wiadomości, wyszukiwanie, eksport rozmów                                 | konto projektu | tak    |
| `src/routes-admin.ts`                                                                                   | przegląd, konta, blokady, opinie, czyszczenie (rola `admin`, zmienna `DANACO_NEXUS_PULSE_ADMIN_EMAILS`)      | konto projektu | tak    |
| `src/account-store.ts`, `src/conversations.ts`                                                          | dostęp do bazy                                                                                               | konto projektu | tak    |
| `src/settings.ts`, `src/security.ts`, `src/validation.ts`, `src/exporters.ts`, `src/request-context.ts` | ustawienia i ich walidacja, hasła i limity, walidacja wejścia, eksport JSON/Markdown/tekst, kontekst żądania | konto projektu | tak    |
| `src/*.test.ts`                                                                                         | testy jednostkowe (Vitest)                                                                                   | konto projektu | tak    |

## Sprzątanie

Wynik budowy poza repozytorium (`.gitignore`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
