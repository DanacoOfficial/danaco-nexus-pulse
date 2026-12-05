<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           README.md -->
<!-- Responsibility:   Project overview: purpose, architecture, setup, tests and release commands for Nexus Pulse. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

> **About.** Danaco Nexus Pulse: voice AI assistant with a live voice-reactive animation, real-time voice and text conversations, internet access. Part of [Danaco Official](https://github.com/DanacoOfficial), owned by Danaco Holding Group sp. z o.o. The documentation below is written in Polish.

# Nexus Pulse

Głosowy asystent AI, którego interfejsem jest żywa animacja reagująca na głos (rdzeń „nagrywania” i pierścienie fali),
rozmawiający z użytkownikiem głosowo w czasie rzeczywistym — z dostępem do internetu i trybem tekstowym. Repozytorium w układzie monorepo (konwencja Vercel:
pnpm workspaces + Turborepo).

„Nexus powiedz mi…” · „Hej Nexus” — szybki dostęp do żywego asystenta, którego zapytasz dosłownie o wszystko.

## Metryka dokumentu

| Pole         | Wartość                                                                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Dokument     | README repozytorium `danaco-nexus-pulse`                                                                                      |
| Właściciel   | Danaco Official                                                                                                               |
| Zakres       | aplikacja webowa (Next.js), usługi `api` (WebSocket, tor głosowy) i `accounts` (konta), kontrakt, schemat bazy, przepis wydań |
| Repozytorium | GitHub `DanacoOfficial/danaco-nexus-pulse` (prywatne), gałąź `main`                                                           |

Lokalizacja na serwerze danaco-nexus: `/danaco-nexus/danaco-projects/danaco-nexus-pulse/repository`.

## Układ

```
apps/web                    aplikacja webowa (Next.js, App Router): interfejs, wizualizator głosu, tryb głosowy i tekstowy, konta
services/api                backend czasu rzeczywistego (Fastify + WebSocket): tor głosowy (rozpoznawanie mowy, model, synteza mowy), sesje
services/accounts           konta i logowanie (osobna jednostka danaco-nexus-pulse-auth)
packages/{typescript,ui,voice,viz}  typy i konfiguracja, komponenty i tokeny, klient audio, wizualizator WebGL
contracts/                  kontrakt komunikatów WebSocket i API (jedno źródło typów klient ↔ serwer)
databases/migrations        migracje schematu PostgreSQL (NNN_<description>.sql)
deploy/                     przepis wydań danaco-release (release.conf, steps/build-server, steps/build-web, steps/activate-server)
tests/{integration,e2e,security,performance}  testy przekrojowe; testy jednostkowe leżą w tests/ każdego składnika
tools/                      danaco-nexus-pulse-db (klaster i migracje bazy etapu), dns/ (rekordy DNS)
docs/{architecture,adr,runbooks}
```

## Szybki start

```bash
git config core.hooksPath .githooks     # pre-commit: białe znaki, format, shellcheck, gitleaks; pre-push: gitleaks + lint, typy, testy
pnpm install
pnpm dev                                # aplikacja i usługi w trybie deweloperskim
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test
pnpm build                              # budowa wszystkich pakietów
```

## Zasady

- Zero kodu sztywnego: każda funkcja, dostawca i zakres są sterowane zmiennymi środowiskowymi (feature flags), wzór w `.env.example`. Sekrety wyłącznie przez pliki wskazane zmiennymi `*_FILE`.
- Jedno źródło prawdy typów w `contracts`.
- Interfejs i dokumentacja po polsku, identyfikatory kodu po angielsku, commity zgodne z Conventional Commits.
- Sekretów nie ma w repozytorium; hooki `pre-commit` i `pre-push` uruchamiają gitleaks.

## Testy

Obowiązkowe dla każdej zmiany (hak `pre-push`):

- `python3 -I tools/standard/check-project-standard.py --full`: kontrola standardu projektu (warstwa 1; opis w `tools/standard/README.md`);
- `pnpm format:check`, `pnpm lint`, `pnpm typecheck`: format, analiza statyczna i typy;
- `pnpm test`: testy jednostkowe (Vitest) wszystkich składników oraz testy przekrojowe `tests/integration` i `tests/security`;
- gitleaks na historii (hak `pre-push`); budowę elementów `server` i `web` wykonuje `danaco-release build`.

Testy wydajnościowe (`pnpm test:performance`) i e2e (Playwright, wymagają działającego środowiska) opisuje `tests/README.md`.

## Wydania

Wydania prowadzi `danaco-release` według przepisu `deploy/release.conf` (elementy `server` i `web`; staging, następnie produkcja,
cofnięcie przestawia wskaźnik). Opis, polecenia i układ danych etapów: `deploy/README.md`. Zmiany widoczne dla
użytkowników są w `CHANGELOG.md`.

## Współpraca i bezpieczeństwo

Zasady zmian i przeglądu: `CONTRIBUTING.md`. Zgłaszanie podatności: `SECURITY.md`. Licencja: `LICENSE`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
