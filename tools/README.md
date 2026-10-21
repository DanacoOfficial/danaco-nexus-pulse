# tools — narzędzia projektu Nexus Ziko

## Cel
Narzędzia pomocnicze projektu. `danaco-nexus-ziko-rollback-base` utrzymuje funkcję przywracania produkcji: niezmienną
kopię bazową (pierwsza produkcja) i rejestr punktów przywracania; wołany przez `deploy/steps/activate` na produkcji.

## Kto korzysta
`deploy/steps/activate`, sesje operacyjne.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `danaco-nexus-ziko-rollback-base` | utrzymanie kopii bazowej i punktów przywracania produkcji | konto projektu | tak |
| `danaco-nexus-ziko-db` | klaster PostgreSQL projektu na etapie: `init` (initdb jako `danaco-nexus-ziko-db`, tylko gniazdo) i `migrate` (rola, baza, migracje z `databases/postgresql/migrations` z rejestrem `migracje`); wołany z `deploy/steps/activate` | konto projektu | tak |

## Sprzątanie
Nic nie przyrasta.
