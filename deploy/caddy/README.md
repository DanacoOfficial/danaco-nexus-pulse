# deploy/caddy — witryna Caddy Nexus Pulse (propozycja)

## Cel

Źródło propozycji pliku witryny `danaco-nexus-pulse.caddy` dla reverse proxy serwera (`danaco-caddy.service`).
Wdrożenie wymaga wpisu w `danaco-config` (`services/caddy/nexus/witryny/`), `caddy validate` i przeładowania
w oknie bez ruchu (Regulamin 17.3) — robi to Danaco Official albo sesja z decyzją; plik tutaj jest wzorem.

## Kto korzysta

Danaco Official przy wystawieniu `pulse.danaco-nexus.pl` (staging) i domen produkcyjnych.

## Wykaz

| Plik/katalog               | Rola                                                                                              | Kto tworzy     | Trwały |
| -------------------------- | ------------------------------------------------------------------------------------------------- | -------------- | ------ |
| `README.md`                | ten opis                                                                                          | konto projektu | tak    |
| `danaco-nexus-pulse.caddy` | witryna: staging `pulse.danaco-nexus.pl`, produkcja `nexus-pulse.com`, przekierowania `.pl`/`www` | konto projektu | tak    |

## Sprzątanie

Nic nie przyrasta.
