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

## Sprzątanie
Nic nie przyrasta.
