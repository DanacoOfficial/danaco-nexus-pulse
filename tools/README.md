<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/README.md -->
<!-- Responsibility:   Describes the project tools: database tool, DNS tool, usage and cleanup rules. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# tools — narzędzia projektu Nexus Pulse

## Cel

Narzędzia pomocnicze projektu. `danaco-nexus-pulse-db` zakłada klaster PostgreSQL etapu i stosuje migracje schematu;
woła go `deploy/steps/activate-server` przy każdym wydaniu elementu `server`. `dns/` ustawia rekordy DNS projektu. Oba narzędzia czytają wyłącznie zmienne `DANACO_NEXUS_PULSE_DB_*` i `DANACO_NEXUS_PULSE_DNS_*` (opis w `.env.example`); błędna konfiguracja kończy start kodem 2 z listą problemów.

## Kto korzysta

`deploy/steps/activate-server`, sesje operacyjne.

## Wykaz

| Plik/katalog            | Rola                                                                                                                                                                                   | Kto tworzy     | Trwały |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------ |
| `README.md`             | ten opis                                                                                                                                                                               | konto projektu | tak    |
| `danaco-nexus-pulse-db` | `init STAGE --project-dir DIR` (initdb klastra w `data/<stage>/server/databases/postgresql`, root) i `migrate STAGE --project-dir DIR` (rola, baza, migracje z `databases/migrations`) | konto projektu | tak    |
| `dns/`                  | rekordy DNS w strefie OVH (`set-dns.py`)                                                                                                                                               | konto projektu | tak    |

## Sprzątanie

Nic nie przyrasta.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
