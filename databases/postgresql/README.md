# databases/postgresql — PostgreSQL (konta, rozmowy)

## Cel
Definicje bazy PostgreSQL 18 dla Nexus Ziko (schemat, migracje, dane startowe). Klaster jest własnością projektu:
dane w `environments/<etap>/databases/postgresql/data`, gniazdo `/run/danaco-nexus-ziko-<etap>` (bez TCP; `RuntimeDirectory` jednostki, ścieżka w projekcie przekracza limit długości nazwy gniazda), jednostka
`danaco-nexus-ziko-postgres[-staging].service`; `init` i `migrate` wykonuje `tools/danaco-nexus-ziko-db`
z kroku `deploy/steps/activate` (zastosowane migracje w tabeli `migracje`).

## Kto korzysta
`services/api`, `services/accounts` (rola `danaco_nexus_ziko`, baza `nexus_ziko`), `tools/danaco-nexus-ziko-db`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `schema/schema.sql` | pełny schemat (obraz stanu po wszystkich migracjach) | konto projektu | tak |
| `migrations/NNNN_*.sql` | migracje stosowane w kolejności nazw, każda raz, w jednej transakcji | konto projektu | tak |
| `seeds/` | dane startowe (bez danych osobowych) | konto projektu | tak |

## Sprzątanie
Nic nie przyrasta.
