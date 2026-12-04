<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->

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
- Kontrola PR i kolejki scalania `.github/workflows/pr-checks.yml`: analiza statyczna, testy, zależności, gitleaks,
  budowa elementów; szablony PR i zgłoszeń; hooki `pre-commit` i `pre-push`.

### Zmienione

- Układ katalogów repozytorium według standardu projektów: dokumentacja marki w `design/brand`, architektura w
  `docs/architecture`, rekordy DNS w `tools/dns`; jednostki systemd i konfiguracja Caddy są prowadzone w repozytorium
  danaco-config, nie w `deploy/`.
- Dane etapu (klaster PostgreSQL, konta usług) leżą w `data/<etap>/` katalogu projektu, logi w `logs/<etap>/`.
- Nazwa projektu na serwerze: `danaco-nexus-pulse` (katalog, grupa, konta, jednostki, sekrety).

### Usunięte

- Funkcja punktów przywracania produkcji (`tools/danaco-nexus-pulse-rollback-base`, retencja 90 dni): zastąpiona
  jednolitym cofnięciem `danaco-release rollback` i jedną retencją wydań dla wszystkich projektów.
- Dotychczasowy przepis wydań `danaco-managed-deploy` (`deploy/steps/{build,activate,check,preview}`) oraz kopie
  jednostek i konfiguracji Caddy w `deploy/`.
