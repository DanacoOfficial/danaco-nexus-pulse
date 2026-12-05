<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tests/README.md -->
<!-- Responsibility:   Describes the cross-cutting tests: layers, commands and cleanup rules. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# tests — testy przekrojowe Nexus Pulse

## Cel

Testy obejmujące więcej niż jeden składnik. Testy jednostkowe leżą w katalogu `tests/` każdego składnika
(`apps/web`, `services/api`, `services/accounts`, `packages/*`, `contracts`) i uruchamia je `pnpm test` razem z testami
z tego katalogu. Testy przekrojowe uruchamia się raz przed commitem gotowej zmiany i raz przed wydaniem na staging.

## Kto korzysta

Sesje rozwoju, haki `pre-commit` i `pre-push`, wydanie na staging.

## Wykaz

| Plik/katalog                     | Rola                                                                                                                                                                                                                                                    | Polecenie                                                                                                                          | Kto tworzy     | Trwały |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------ |
| `README.md`                      | ten opis                                                                                                                                                                                                                                                | brak                                                                                                                               | konto projektu | tak    |
| `integration/`                   | aplikacja kont uruchamiana w pamięci (`app.inject`) bez bazy danych: zdrowie, ocena hasła, walidacja żądań rejestracji i logowania                                                                                                                      | `pnpm run test:integration`                                                                                                        | konto projektu | tak    |
| `security/`                      | każda trasa chroniona zwraca 401 bez sesji, nagłówki bezpieczeństwa, limit rozmiaru żądania, ograniczanie liczby żądań, brak szczegółów implementacji w odpowiedzi 404                                                                                  | `pnpm run test:integration`                                                                                                        | konto projektu | tak    |
| `performance/`                   | przepustowość API kont w pamięci (3000 żądań, granica 15 s); granice wykrywają regresję rzędu wielkości                                                                                                                                                 | `pnpm run test:performance`                                                                                                        | konto projektu | tak    |
| `e2e/`                           | testy Playwright na działającym środowisku: `staging.spec.cjs` (strona startowa, tryb tekstowy, konto, kontrakt API) i `app.spec.cjs` (strony informacyjne, ustawienia, konto, historia, eksport, dostępność) na adresie z `DANACO_NEXUS_PULSE_E2E_URL` | `NODE_PATH=/danaco-nexus/danaco-programs/kod/node/lib/node_modules TMPDIR=/tmp playwright test -c tests/e2e/playwright.config.cjs` | konto projektu | tak    |
| `tools/`                         | testy konfiguracji narzędzi: `test_set_dns.py` (unittest) i `test-tools.sh` (błędna konfiguracja `tools/danaco-nexus-pulse-db` i `deploy/steps/activate-server` kończy start kodem 2)                                                                   | `pnpm run test:tools`                                                                                                              | konto projektu | tak    |
| `fixtures/`                      | pliki sekretów na potrzeby testów konfiguracji (wartości testowe, nie sekrety)                                                                                                                                                                          | brak                                                                                                                               | konto projektu | tak    |
| `standard/`                      | testy kontroli standardu projektu (warstwa 1): `test_check_project_standard.py` i skrypt `test-standard.sh`                                                                                                                                             | `bash tests/standard/test-standard.sh`                                                                                             | konto projektu | tak    |
| `integration/migrations.test.ts` | sumy kontrolne zastosowanych migracji `databases/migrations/*.sql` zgodne z wykazem `databases/migrations-checksums.tsv`: zmiana migracji albo nowa migracja bez wiersza w wykazie oblewa test                                                          | `pnpm run test:integration`                                                                                                        | konto projektu | tak    |
| `vitest.config.mts`              | konfiguracja Vitest testów przekrojowych (korzeń `tests/`, pliki `*.test.ts` i `*.perf.ts`)                                                                                                                                                             | brak                                                                                                                               | konto projektu | tak    |
| `tsconfig.json`                  | typy testów przekrojowych                                                                                                                                                                                                                               | `pnpm run typecheck:tests`                                                                                                         | konto projektu | tak    |

## Sprzątanie

Wyniki (`coverage/`, `playwright-report/`, `test-results/`) poza repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
