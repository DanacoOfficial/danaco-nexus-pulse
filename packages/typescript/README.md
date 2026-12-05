# packages/typescript (@nexus-pulse/core) — wspólna konfiguracja

## Cel

Odczyt zmiennych środowiskowych `DANACO_NEXUS_PULSE_*` przez `EnvironmentReader`: typ (tekst, liczba całkowita i dziesiętna, flaga, lista, adres URL, ścieżka, plik z sekretem `*_FILE`), wartość domyślna albo status wymaganej, walidacja i jeden wyjątek `ConfigurationError` ze wszystkimi problemami (fail fast). Moduł konfiguracji każdego składnika opisuje swoje zmienne przez ten czytnik; `process.env` nie występuje nigdzie indziej. Wspólne: etap, wersja, flagi funkcji usług.

## Kto korzysta

Wszystkie usługi i aplikacja w monorepo.

## Wykaz

| Plik/katalog           | Rola                                                                                                                                               | Kto tworzy     | Trwały |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------ |
| `package.json`         | manifest pakietu                                                                                                                                   | konto projektu | tak    |
| `README.md`            | ten opis                                                                                                                                           | konto projektu | tak    |
| `src/environment.ts`   | `EnvironmentReader`, `ConfigurationError`, `readConfiguration` (bez `node:fs`, używany także przez aplikację web: `@nexus-pulse/core/environment`) | konto projektu | tak    |
| `src/server.ts`        | odczyt plików z sekretami dla usług Node (`readServiceConfiguration`)                                                                              | konto projektu | tak    |
| `src/configuration.ts` | zmienne wspólne: etap (`staging`, `production`), wersja, flagi funkcji usług                                                                       | konto projektu | tak    |
| `src/index.ts`         | punkt wejścia pakietu                                                                                                                              | konto projektu | tak    |
| `tests/`               | testy czytnika i zmiennych wspólnych; `tests/fixtures/secret.txt` to plik sekretu na potrzeby testów                                               | konto projektu | tak    |

## Sprzątanie

Wynik budowy poza repozytorium (`.gitignore`).
