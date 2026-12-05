<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/001-english-identifiers.md -->
<!-- Responsibility:   Decision record: names and identifiers are English, with the reasons and consequences for the contract. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# 001. Nazwy i identyfikatory po angielsku

Status: przyjęta decyzją Danaco Official.

## Kontekst

Repozytorium zawiera pliki, katalogi, identyfikatory kodu, klucze konfiguracji, nazwy tabel i kolumn oraz elementy kontraktu
publicznego (trasy HTTP, typy komunikatów WebSocket, kody błędów). Standard projektów Danaco wymaga nazw opisujących
funkcję w standardowym języku inżynierskim.

## Decyzja

1. Nazwy plików, katalogów, identyfikatorów kodu, kluczy konfiguracji, tras, pól JSON, typów komunikatów, kodów błędów,
   tabel, kolumn i wartości wyliczeniowych są po angielsku.
2. Komentarze, dokumentacja (README, `docs/`) oraz teksty widoczne dla użytkownika (interfejs, komunikaty, treści
   głosowe, plik tłumaczeń `pl.ts`) pozostają po polsku.
3. Zmiany nazw w kontrakcie publicznym wchodzą bez aliasów: serwer i klient w tym repozytorium zmieniają się razem w jednym
   wydaniu, a stare nazwy nie są obsługiwane.
4. Baza danych ma migrację bazową `001_initial_schema.sql` z docelowym schematem oraz migrację
   `002_import_legacy_tables.sql`, która jednorazowo przenosi dane z tabel o polskich nazwach; kolejne zmiany schematu to
   kolejne pliki `NNN_<description>.sql`.

## Skutki

- Klient i serwer muszą pochodzić z tego samego wydania; niezgodna wersja kontraktu jest odrzucana przy starcie sesji.
- Migracja `002_import_legacy_tables.sql` przenosi dane istniejących baz ze starych tabel do nowych przy pierwszym
  wdrożeniu i usuwa stare tabele; cofnięcie do wydania sprzed zmiany nazw przestaje działać, ponieważ to wydanie wymaga
  starych tabel.
- Nowe nazwy są sprawdzane przez `naming_guard.py` (reguły `identyfikator-po-polsku`, `interface-name-polish`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
