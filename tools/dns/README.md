<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->

# tools/dns — rekordy DNS Nexus Pulse

## Cel

Idempotentne ustawienie rekordów DNS etapu bieżącego w strefie OVH (`pulse.danaco-nexus.pl` → danaco-nexus) tym samym
sposobem co platforma Nexus (podpis API OVH, poświadczenia z `/etc/danaco/secrets/api/ovh.env`). Domeny produkcyjne
(`nexus-pulse.com`, `nexus-pulse.pl`) po rejestracji — osobne strefy, ten sam skrypt z `--strefa`.

## Kto korzysta

Sesja wdrożeniowa (konto z dostępem do `ovh.env`), administrator.

## Wykaz

| Plik/katalog   | Rola                                                                                      | Kto tworzy     | Trwały |
| -------------- | ----------------------------------------------------------------------------------------- | -------------- | ------ |
| `README.md`    | ten opis                                                                                  | konto projektu | tak    |
| `ustaw-dns.py` | `--sprawdz` plan, bez opcji wykonanie; `--nazwa`, `--strefa`, `--ipv4`, `--ipv6`, `--ttl` | konto projektu | tak    |

## Sprzątanie

Nic nie przyrasta.
