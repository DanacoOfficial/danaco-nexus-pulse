<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           deploy/README.md -->
<!-- Responsibility:   Describes the release recipe: elements, stages, commands and data layout used by danaco-release. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# deploy — przepis wydań Danaco Nexus Pulse

## Cel

Opis, jak z commita tego repozytorium powstaje wydanie i jak trafia na staging i produkcję. Wydania prowadzi
wspólny program serwera `danaco-release` (danaco-config: `danaco-server-config/bin/nexus/sbin/danaco-release`,
na serwerze `/usr/local/sbin/danaco-release`). Każde wydanie jest niezmienne, etapy tylko wskazują wydanie,
promocja na produkcję nie przebudowuje kodu, a cofnięcie przestawia wskaźnik.

## Elementy

| Element  | Zawartość wydania                                                                                                             | Jak powstaje                                                                                                                     | Staging                                                                                                               | Produkcja                                                                                             |
| -------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `server` | `services/api`, `services/accounts` (`pnpm deploy --prod`), `databases`, `contracts`, `tools`, `deploy/steps/activate-server` | `deploy/steps/build-server`; przed restartem etapu klaster PostgreSQL etapu i migracje schematu (`deploy/steps/activate-server`) | `danaco-nexus-pulse-api-staging.service` (127.0.0.1:9080), `danaco-nexus-pulse-auth-staging.service` (127.0.0.1:9081) | `danaco-nexus-pulse-api.service` (127.0.0.1:9070), `danaco-nexus-pulse-auth.service` (127.0.0.1:9071) |
| `web`    | aplikacja Next.js w trybie standalone (`apps/web/apps/web/server.js`)                                                         | `deploy/steps/build-web`                                                                                                         | `danaco-nexus-pulse-web-staging.service` (127.0.0.1:9082), https://pulse.danaco-nexus.pl                              | `danaco-nexus-pulse-web.service` (127.0.0.1:9072)                                                     |

Klastry PostgreSQL etapów (`danaco-nexus-pulse-postgres-staging.service`, `danaco-nexus-pulse-postgres.service`)
są stałymi jednostkami: `activate-server` zakłada klaster przy pierwszym wydaniu, uruchamia jednostkę i stosuje
migracje, ale nie restartuje bazy przy kolejnych wydaniach.

## Skrypty kroków

| Plik                           | Wywołanie                    | Rola                                                          |
| ------------------------------ | ---------------------------- | ------------------------------------------------------------- |
| `deploy/steps/build-server`    | `<skrypt> ŹRÓDŁO WYJŚCIE`    | budowa elementu `server`                                      |
| `deploy/steps/build-web`       | `<skrypt> ŹRÓDŁO WYJŚCIE`    | budowa elementu `web`                                         |
| `deploy/steps/activate-server` | `<skrypt> STAGE RELEASE_DIR` | klaster PostgreSQL etapu i migracje przed restartem jednostek |

## Dane i logi etapu

Dane etapu leżą poza wydaniem, w katalogu projektu `/danaco-nexus/danaco-projects/danaco-nexus-pulse`:

| Ścieżka                                   | Zawartość                                                              |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| `data/<etap>/server`                      | dom kont usług api i auth oraz dane (pliki `0600`)                     |
| `data/<etap>/server/databases/postgresql` | klaster PostgreSQL 18 etapu (gniazdo `/run/danaco-nexus-pulse-<etap>`) |
| `data/<etap>/web`                         | dom konta aplikacji webowej                                            |
| `logs/<etap>/server`, `logs/<etap>/web`   | logi plikowe usług                                                     |
| `logs/deployments.tsv`                    | historia operacji `danaco-release`                                     |

Sekrety etapu leżą poza projektem, w `/etc/danaco/secrets/danaco-nexus-pulse/<etap>/`.

## Baza danych i migracje

Migracje leżą w `databases/migrations/` jako pliki `NNN_<description>.sql` (numer trzycyfrowy, opis po angielsku,
SQL idempotentny) i są stosowane w kolejności numerów przez `tools/danaco-nexus-pulse-db migrate STAGE --project-dir DIR`.
Rejestr zastosowanych migracji to tabela `schema_migrations` (`name`, `applied_at`, `checksum`) w bazie `nexus_pulse`; `checksum` to SHA-256 treści pliku zapisany przy zastosowaniu (kolumnę dodaje migracja `003_schema_migrations_checksum.sql`). Przy każdym `migrate` runner porównuje sumy z bazy z plikami: zmieniona zastosowana migracja kończy się kodem 3 (komunikat podaje nazwę, sumę z bazy, sumę pliku i polecenie naprawy), a plik różny od wykazu `databases/migrations-checksums.tsv`, nowa migracja bez wiersza w wykazie albo brak wykazu kończą się kodem 4. Migracje zastosowane przed kolumną `checksum` dostają sumę z wykazu, nie z bieżącego pliku. Rola aplikacyjna to
`danaco_nexus_pulse`, dostęp wyłącznie przez gniazdo uniksowe klastra etapu (grupa projektu). Nowa migracja to nowy plik z
kolejnym numerem; zastosowanego pliku nie zmienia się. Migracja musi być zgodna wstecz z poprzednim wydaniem, bo
`danaco-release rollback` przestawia wskaźnik bez uruchamiania aktywacji. Polecenie `init STAGE --project-dir DIR` zakłada
klaster etapu (wymaga root) i jest wywoływane z `deploy/steps/activate-server` przed pierwszą migracją.

## Polecenia

Na danaco-nexus, w katalogu `/danaco-nexus/danaco-projects/danaco-nexus-pulse`:

```sh
sudo danaco-release build server             # wydanie z origin/main (albo --ref <commit|tag>)
sudo danaco-release build web
sudo danaco-release preview server           # najnowsze wydanie na staging, restart, kontrola /api/health
sudo danaco-release preview web
sudo danaco-release promote server           # to samo wydanie na produkcję; poprzednie zostaje jako previous
sudo danaco-release promote web
sudo danaco-release rollback server          # produkcja wraca do previous (natychmiast)
danaco-release status                        # wskaźniki etapów i commity wydań
```

## Plik release.conf

| Klucz                     | Znaczenie                                                                                                                                                                                           |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PROJECT_GROUP`           | grupa plików wydań (odczyt dla kont usług)                                                                                                                                                          |
| `ELEMENTS`                | elementy projektu                                                                                                                                                                                   |
| `PATHS_<element>`         | ścieżki commita kopiowane do wydania, gdy element nie ma skryptu budowy                                                                                                                             |
| `BUILD_<element>`         | skrypt budowy: `<skrypt> ŹRÓDŁO WYJŚCIE`, uruchamiany z konta wydającego, nie z roota; zmienne `DANACO_PROJECT`, `DANACO_ELEMENT`, `DANACO_COMMIT`                                                  |
| `ACTIVATE_<element>`      | skrypt aktywacji przed restartem (`<skrypt> STAGE RELEASE_DIR` , root, z katalogu wydania); przy `preview` i `promote`, nie przy cofnięciu — migracje muszą być zgodne wstecz z poprzednim wydaniem |
| `READERS_<element>`       | konta z odczytem wydania przez ACL                                                                                                                                                                  |
| `UNITS_<element>_<etap>`  | jednostki systemd restartowane po zmianie wskaźnika etapu                                                                                                                                           |
| `HEALTH_<element>_<etap>` | adres kontroli; odpowiedź 2xx w ciągu 60 s, połączenie z lokalnym serwerem                                                                                                                          |

Przepis jest czytany z wydawanego commita i kopiowany do wydania (`.release/release.conf`), więc promocja i
cofnięcie używają przepisu tego wydania, a nie bieżącego stanu repozytorium.

## Retencja

Jedna dla wszystkich projektów (standard katalogów danaco-config, rozdz. 8), bez klucza w przepisie; `danaco-release`
stosuje ją samoczynnie po `build` i `promote`, ręcznie `sudo danaco-release prune <element> [--dry-run]`. Zostają
3 najnowsze wydania elementu; gdy żadne z nich nie jest starsze niż 7 dni, zostaje też najnowsze wydanie starsze niż
7 dni; wydania wskazywane przez `current` i `previous` zostają zawsze; reszta idzie do kosza serwera.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
