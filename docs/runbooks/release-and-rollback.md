<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/release-and-rollback.md -->
<!-- Responsibility:   Runbook for building, previewing, promoting and rolling back a release with the exact commands. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Procedura: wydanie, promocja i cofnięcie

Wszystkie polecenia wykonuje się na serwerze danaco-nexus w katalogu `/danaco-nexus/danaco-projects/danaco-nexus-pulse`.
Elementy wydania to `server` (usługi `api` i `accounts` z migracjami bazy) oraz `web` (aplikacja webowa).

## Wydanie na staging

1. Sprawdź, że zmiana jest scalona do `main` na GitHubie: `git -C repository log --oneline -1 origin/main`.
2. Zbuduj wydanie elementu: `sudo danaco-release build server` i `sudo danaco-release build web`. Program buduje commit
   `origin/main` w katalogu tymczasowym i zapisuje niezmienne wydanie w `releases/<element>/<RRRRMMDD-GGMMSS>-<commit>/`.
3. Uruchom wydanie na staging: `sudo danaco-release preview server` i `sudo danaco-release preview web`. Dla elementu
   `server` program uruchamia `deploy/steps/activate-server` (klaster PostgreSQL etapu, migracje), restartuje jednostki
   `danaco-nexus-pulse-api-staging`, `danaco-nexus-pulse-auth-staging` i sprawdza `http://127.0.0.1:9080/api/health`.
   Dla elementu `web` restartuje `danaco-nexus-pulse-web-staging` i sprawdza `http://127.0.0.1:9082/`.
4. Sprawdź wynik: `danaco-release status` pokazuje wydanie wskazywane przez etap, a
   `curl https://pulse.danaco-nexus.pl/api/health` zwraca `{"status":"ok","version":"<commit>","stage":"staging"}`.
5. Uruchom testy e2e na stagingu (opis w `tests/README.md`).

Nieudana kontrola stanu po `preview` przywraca poprzednie wydanie etapu.

## Promocja na produkcję

1. Upewnij się, że testy e2e na stagingu przeszły dla tego samego wydania.
2. `sudo danaco-release promote server` i `sudo danaco-release promote web` wskazują na produkcji to samo wydanie, które
   działa na stagingu. Promocja nie przebudowuje kodu; dla `server` stosuje migracje bazy produkcyjnej przed restartem.
3. Sprawdź `danaco-release status` i `/api/health` produkcji (`http://127.0.0.1:9070/api/health`).

## Cofnięcie

`sudo danaco-release rollback server` (albo `web`) przestawia wskaźnik produkcji na wydanie `previous` i restartuje
jednostki bez uruchamiania aktywacji. Cofnięcie jest natychmiastowe, więc każda migracja musi być zgodna wstecz z
poprzednim wydaniem: usunięcie kolumny albo zmiana jej typu wymaga dwóch wydań (najpierw kod bez użycia kolumny, potem
migracja).

## Retencja

`danaco-release` zostawia 3 najnowsze wydania elementu oraz najnowsze starsze niż 7 dni; wydania wskazywane przez `current`
i `previous` zostają zawsze. Ręcznie: `sudo danaco-release prune <element>`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
