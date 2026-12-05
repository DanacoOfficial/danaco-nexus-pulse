<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           CHANGELOG.md -->
<!-- Responsibility:   User-visible change history in Keep a Changelog format, grouped by Added, Changed and Removed under the unreleased section. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Historia zmian

Format według Keep a Changelog; wersje według Semantic Versioning. Wydania serwera i aplikacji webowej są identyfikowane
nazwą wydania (`<RRRRMMDD-GGMMSS>-<commit>`, `danaco-release status`).

## Niewydane

### Dodane

- Przepis wydań `deploy/release.conf` dla programu `danaco-release`: elementy `server` i `web`, staging
  (https://pulse.danaco-nexus.pl) i produkcja, promocja bez przebudowy, natychmiastowe cofnięcie (`deploy/README.md`).
- Budowa `deploy/steps/build-server` i `deploy/steps/build-web`; klaster PostgreSQL etapu i migracje schematu przy
  `preview` i `promote` elementu `server` (`deploy/steps/activate-server`).
- Pliki repozytorium: `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `LICENSE`, `.editorconfig`, `.gitattributes`.
- Szablony PR i zgłoszeń; hooki `pre-commit` i `pre-push`.
- Kontrola standardu projektu (warstwa 1): `tools/standard/check-project-standard.py`, konfiguracja
  `.github/project-standard.json` (profil `wieloskladnikowy`, tryb `report`), wyjątki `.github/standard-exceptions.tsv`,
  testy `tests/standard/test-standard.sh`; wywołanie w hakach `pre-commit` (`--staged`) i `pre-push` (`--full`).

### Zmienione

- Runner `tools/danaco-nexus-pulse-db migrate` zapisuje w `schema_migrations` sumę SHA-256 każdej migracji (kolumna `checksum`, migracja
  `003_schema_migrations_checksum.sql`) i przy każdym uruchomieniu porównuje ją z plikiem: zmieniona zastosowana migracja kończy się kodem 3 z nazwą,
  sumami i poleceniem naprawy. Migracje zastosowane wcześniej dostają sumę z wykazu `databases/migrations-checksums.tsv`; rozbieżność pliku z wykazem
  (kod 4) jest błędem. Test na prawdziwej bazie: `tests/tools/test-migrate.sh`.
- Migracje `databases/migrations/*` wróciły bajt w bajt do treści z `main` i są wyłączone z nagłówków (`header_exempt`, wyjątki `headers.required`
  i `host.paths` z uzasadnieniem). Wykaz `databases/migrations-checksums.tsv` i test `tests/integration/migrations.test.ts` pilnują, żeby zastosowanej
  migracji nie zmieniać, a nowa migracja miała wiersz w wykazie.
- Limity czasu i ponowień, rozmiary pul, buforów, stron i pól oraz wartości progowe są zmiennymi `DANACO_NEXUS_PULSE_*` z dotychczasowymi wartościami
  domyślnymi (usługi `api` i `accounts`, aplikacja web, biblioteka audio, narzędzia i testy e2e); wspólne z klientem wartości (limit tekstu, częstotliwość
  próbkowania) aplikacja web pobiera z `GET /api/config` (kontrakt 3.1.0). Pole Responsibility nagłówków opisuje zadanie pliku, dane i wynik.
- Kontrola standardu projektu w wersji 1.1.0 (`tools/standard`, `tests/standard`, `add-headers.py`, reguła `headers.required`): każdy plik źródłowy,
  skrypt, konfiguracja z komentarzami i dokument ma nagłówek i stopkę producenta. Kroki haków `pre-commit` i `pre-push` działają z
  `NODE_DISABLE_COMPILE_CACHE=1`, więc nie zostawiają `node-compile-cache` w katalogu tymczasowym.
- Zmienne środowiska: wszystkie mają schemat `DANACO_NEXUS_PULSE_<NAZWA>` (bez aliasów dla dawnych `NEXUS_PULSE_*`). Każdy składnik
  (`services/api`, `services/accounts`, `apps/web`, `packages/typescript`, `tools/*`, `deploy/steps`, `tests/e2e`) czyta środowisko w jednym
  module konfiguracji z typem, wartością domyślną albo statusem wymaganej i walidacją przy starcie (`EnvironmentReader` w
  `packages/typescript`); `.env.example` opisuje każdą zmienną. Adresy Google API, język STT i osobny język TTS, adres kontaktowy
  (domyślnie `support@danaco-group.pl`), adres i konto bazy, katalog sekretów i parametry DNS są zmiennymi. Domyślny sekret sesji
  i domyślny adres usługi kont zostały usunięte: ich brak zatrzymuje start usługi.
- Układ katalogów repozytorium według rozdziału 2.1 standardu projektów: migracje w `databases/migrations`, schematy
  kontraktu w `contracts/schemas`, testy jednostkowe w `tests/` każdego składnika, testy przekrojowe w
  `tests/{integration,e2e,security,performance}`, dokumentacja w `docs/{architecture,adr,runbooks}`, rekordy DNS w
  `tools/dns`; jednostki systemd i konfiguracja Caddy są prowadzone w repozytorium danaco-config, nie w `deploy/`.
- Nazwy plików, katalogów, identyfikatorów, kluczy, tras, typów komunikatów WebSocket, kodów błędów, tabel i kolumn są po
  angielsku (`docs/adr/001-english-identifiers.md`). Zmiany w kontrakcie publicznym wchodzą bez aliasów: kontrakt ma
  wersję 3.0.0, trasa `/konto` to `/account`, a `GET /api/health` zwraca `status`, `version` i `stage`.
- Schemat bazy to migracja bazowa `001_initial_schema.sql` z angielskimi nazwami; rejestr migracji to tabela
  `schema_migrations`. Migracja `002_import_legacy_tables.sql` kopiuje dane z tabel o polskich nazwach (jeśli istnieją),
  porównuje liczby wierszy i usuwa stare tabele razem z rejestrem `migracje`.
- Dane etapu (klaster PostgreSQL, konta usług) leżą w `data/<etap>/` katalogu projektu, logi w `logs/<etap>/`.
- Nazwa projektu na serwerze: `danaco-nexus-pulse` (katalog, grupa, konta, jednostki, sekrety).

### Usunięte

- Zasoby marki w aplikacji webowej (`apps/web/public/brand`, `apps/web/public/ikony`, manifest aplikacji), generator znaku
  i plansza znaku (`design/brand/znak`), księga marki oraz opisy katalogów `contracts`, `databases`, `docs`,
  `design/brand`, `packages/ui` i `tools/dns`; znak marki w interfejsie rysuje komponent `BrandMark`.
- Atrapy baz `databases/qdrant` i `databases/valkey` oraz katalogi `tests/load`, `tests/unit` i `tests/wcag`.
- Funkcja punktów przywracania produkcji (`tools/danaco-nexus-pulse-rollback-base`, retencja 90 dni): zastąpiona
  jednolitym cofnięciem `danaco-release rollback` i jedną retencją wydań dla wszystkich projektów.
- Dotychczasowy przepis wydań `danaco-managed-deploy` (`deploy/steps/{build,activate,check,preview}`) oraz kopie
  jednostek i konfiguracji Caddy w `deploy/`.
- Pusty katalog `design/` (`brand/`, `mockups/`): znak i makiety nie są prowadzone w repozytorium, a odwołania do księgi marki w komentarzach `packages/ui` usunięto.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
