<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           SECURITY.md -->
<!-- Responsibility:   Vulnerability reporting policy: where to report, what to include and how reports are handled. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Zasady bezpieczeństwa

## Zgłaszanie podatności

Podejrzenie podatności zgłasza się e-mailem na support@danaco-group.pl z tematem zaczynającym się od
`[security] danaco-nexus-pulse`, nie w publicznym zgłoszeniu, pull requeście ani dyskusji.

Zgłoszenie zawiera, w miarę możliwości:

- wersję, commit albo nazwę wydania, którego dotyczy;
- składnik (aplikacja webowa, usługa `api`, usługa `accounts`, baza);
- opis problemu i jego skutków;
- kroki odtworzenia albo dowód koncepcji;
- znane sposoby ograniczenia skutków.

## Zakres

- usługi `services/api` (WebSocket, tor głosowy) i `services/accounts` (konta, sesje, uwierzytelnianie);
- aplikacja webowa `apps/web` i jej service worker;
- schemat i migracje bazy (`databases/`);
- konfiguracja ciągłej integracji tego repozytorium.

## Obsługa zgłoszenia

Potwierdzenie odbioru w ciągu 3 dni roboczych. Poprawka trafia do nowego wydania przez staging
(https://pulse.danaco-nexus.pl) i produkcję; zgłaszający dostaje informację o wydaniu z poprawką.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
