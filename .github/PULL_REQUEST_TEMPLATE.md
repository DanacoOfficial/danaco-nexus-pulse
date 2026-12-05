<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           .github/PULL_REQUEST_TEMPLATE.md -->
<!-- Responsibility:   Pull request description template: change summary, checks run and release notes the author fills in. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

## Zmiana

<!-- Opis zmiany: co i dlaczego zostało zmienione, w jednym akapicie. -->

## Zakres

- [ ] kod (`apps/`, `services/`, `packages/`)
- [ ] kontrakt (`contracts/`)
- [ ] migracje bazy (`databases/`)
- [ ] przepis wydań (`deploy/`)
- [ ] dokumentacja (`docs/`, `README.md`, `CHANGELOG.md`)

## Wynik kontroli

- [ ] `pnpm format:check`, `pnpm lint`, `pnpm typecheck` — zielone
- [ ] `pnpm test` — zielony
- [ ] gitleaks bez trafień
- [ ] wpis w `CHANGELOG.md` w sekcji `Niewydane` dla zmiany widocznej dla użytkowników

<!-- Kroki wymagające urządzeń albo infrastruktury i ich wynik: -->

## Migracje bazy

<!-- Migracja jest zgodna ze starą i nową wersją kodu (aktywacja nie jest uruchamiana przy cofnięciu). Migracja nieodwracalna wymaga procedury w docs/runbooks/ i decyzji Danaco Official. -->

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
