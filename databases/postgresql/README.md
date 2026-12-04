<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->

# databases/postgresql — PostgreSQL (konta, rozmowy)

## Cel

Definicje bazy PostgreSQL 18 dla Nexus Pulse (schemat, migracje, dane startowe). Klaster jest własnością projektu:
dane w `data/<etap>/server/databases/postgresql/data`, gniazdo `/run/danaco-nexus-pulse-<etap>` (bez TCP; `RuntimeDirectory` jednostki, ścieżka w projekcie przekracza limit długości nazwy gniazda), jednostka
`danaco-nexus-pulse-postgres[-staging].service`; `init` i `migrate` wykonuje `tools/danaco-nexus-pulse-db`
z kroku `deploy/steps/activate-server` (zastosowane migracje w tabeli `migracje`).

## Kto korzysta

`services/api`, `services/accounts` (rola `danaco_nexus_pulse`, baza `nexus_pulse`), `tools/danaco-nexus-pulse-db`.

## Wykaz

| Plik/katalog            | Rola                                                                 | Kto tworzy     | Trwały |
| ----------------------- | -------------------------------------------------------------------- | -------------- | ------ |
| `README.md`             | ten opis                                                             | konto projektu | tak    |
| `schema/schema.sql`     | pełny schemat (obraz stanu po wszystkich migracjach)                 | konto projektu | tak    |
| `migrations/NNNN_*.sql` | migracje stosowane w kolejności nazw, każda raz, w jednej transakcji | konto projektu | tak    |
| `seeds/`                | dane startowe (bez danych osobowych)                                 | konto projektu | tak    |

## Sprzątanie

Nic nie przyrasta.
