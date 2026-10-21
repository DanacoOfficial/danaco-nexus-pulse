# deploy/dns — rekordy DNS Nexus Ziko

## Cel
Idempotentne ustawienie rekordów DNS etapu bieżącego w strefie OVH (`ziko.danaco-nexus.pl` → danaco-nexus) tym samym
sposobem co platforma Nexus (podpis API OVH, poświadczenia z `/etc/danaco/secrets/api/ovh.env`). Domeny produkcyjne
(`nexus-ziko.com`, `nexus-ziko.pl`) po rejestracji — osobne strefy, ten sam skrypt z `--strefa`.

## Kto korzysta
Sesja wdrożeniowa (konto z dostępem do `ovh.env`), administrator.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `ustaw-dns.py` | `--sprawdz` plan, bez opcji wykonanie; `--nazwa`, `--strefa`, `--ipv4`, `--ipv6`, `--ttl` | konto projektu | tak |

## Sprzątanie
Nic nie przyrasta.
