<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->

# tools — narzędzia projektu Nexus Pulse

## Cel

Narzędzia pomocnicze projektu. `danaco-nexus-pulse-db` zakłada klaster PostgreSQL etapu i stosuje migracje schematu;
woła go `deploy/steps/activate-server` przy każdym wydaniu elementu `server`. `dns/` ustawia rekordy DNS projektu.

## Kto korzysta

`deploy/steps/activate-server`, sesje operacyjne.

## Wykaz

| Plik/katalog            | Rola                                                                                                                                                                                           | Kto tworzy     | Trwały |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------ |
| `README.md`             | ten opis                                                                                                                                                                                       | konto projektu | tak    |
| `danaco-nexus-pulse-db` | `init ETAP --project-dir DIR` (initdb klastra w `data/<etap>/server/databases/postgresql`, root) i `migrate ETAP --project-dir DIR` (rola, baza, migracje z `databases/postgresql/migrations`) | konto projektu | tak    |
| `dns/`                  | rekordy DNS w strefie OVH (`ustaw-dns.py`)                                                                                                                                                     | konto projektu | tak    |

## Sprzątanie

Nic nie przyrasta.
