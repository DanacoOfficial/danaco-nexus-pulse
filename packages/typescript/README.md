# packages/typescript (@nexus-pulse/core) — wspólna konfiguracja

## Cel

Odczyt zmiennych środowiskowych, flag funkcji i sekretów z plików (`*_FILE`), wersja i etap. Jeden punkt zasady „zero kodu sztywnego”.

## Kto korzysta

Wszystkie usługi i aplikacja w monorepo.

## Wykaz

| Plik/katalog   | Rola                                 | Kto tworzy     | Trwały |
| -------------- | ------------------------------------ | -------------- | ------ |
| `package.json` | manifest pakietu                     | konto projektu | tak    |
| `README.md`    | ten opis                             | konto projektu | tak    |
| `src/`         | kod pakietu (tworzony w fazie F2/F3) | konto projektu | tak    |

## Sprzątanie

Wynik budowy poza repozytorium (`.gitignore`).
