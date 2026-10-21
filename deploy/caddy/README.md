# deploy/caddy — witryna Caddy Nexus Ziko (propozycja)

## Cel
Źródło propozycji pliku witryny `danaco-nexus-ziko.caddy` dla reverse proxy serwera (`danaco-caddy.service`).
Wdrożenie wymaga wpisu w `danaco-config` (`services/caddy/nexus/witryny/`), `caddy validate` i przeładowania
w oknie bez ruchu (Regulamin 17.3) — robi to Danaco Official albo sesja z decyzją; plik tutaj jest wzorem.

## Kto korzysta
Danaco Official przy wystawieniu `ziko.danaco-nexus.pl` (staging) i domen produkcyjnych.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `danaco-nexus-ziko.caddy` | witryna: staging `ziko.danaco-nexus.pl`, produkcja `nexus-ziko.com`, przekierowania `.pl`/`www` | konto projektu | tak |

## Sprzątanie
Nic nie przyrasta.
