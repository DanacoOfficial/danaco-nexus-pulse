# Nexus Pulse

Głosowy asystent AI, którego interfejsem jest żywa animacja reagująca na głos (rdzeń „nagrywania” i pierścienie fali),
rozmawiający z użytkownikiem głosowo w czasie rzeczywistym — z dostępem do internetu i trybem tekstowym. Repozytorium w układzie monorepo (konwencja Vercel:
pnpm workspaces + Turborepo).

## Myśl przewodnia

„Nexus powiedz mi…" · „Hej Nexus" — szybki dostęp do żywego asystenta, którego zapytasz dosłownie o wszystko.
Pytaj o co chcesz, nie ma tematów tabu.

## Układ monorepo

| Katalog               | Zawartość                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `apps/web`            | Aplikacja webowa (Next.js, App Router): interfejs, wizualizator głosu, tryb głosowy i tekstowy, konta, PWA z auto-aktualizacją |
| `services/api`        | Backend czasu rzeczywistego (Fastify + WebSocket): tor głosowy STT→model→TTS, narzędzia (web-search), orkiestracja sesji       |
| `services/accounts`   | Konta i logowanie (wydzielalny moduł; docelowo własna jednostka `danaco-nexus-pulse-auth`)                                     |
| `packages/typescript` | Wspólne typy, konfiguracja (odczyt zmiennych środowiskowych), klient bramy modelu                                              |
| `packages/ui`         | Komponenty interfejsu (system projektowy, tokeny)                                                                              |
| `packages/voice`      | Klient audio przeglądarki: nagrywanie, VAD, analiza poziomu i widma głosu                                                      |
| `packages/viz`        | Wizualizator głosu (WebGL): rdzeń „nagrywania”, pierścienie fali, stany rozmowy                                                |
| `contracts`           | Kontrakt komunikatów WebSocket i API — jedno źródło prawdy typów klient↔serwer                                                 |
| `databases`           | Schemat i migracje PostgreSQL, konfiguracja Valkey i Qdrant                                                                    |
| `deploy`              | Przepis wydania (`release.conf`, `steps/`, `systemd/`) dla `danaco-managed-deploy --project`                                   |
| `tests`               | Testy jednostkowe, e2e, obciążeniowe, dostępności (WCAG)                                                                       |
| `tools`               | Narzędzia projektu (m.in. `danaco-nexus-pulse-rollback-base`)                                                                  |
| `docs`                | Dokumentacja: architektura, decyzje (ADR), API, marka, runbooki                                                                |

## Zasady

- **Zero kodu sztywnego.** Każda funkcja, dostawca i zakres sterowany zmiennymi środowiskowymi/systemowymi
  (feature flags) — patrz `.env.example`. Sekrety wyłącznie przez pliki wskazane zmiennymi `*_FILE`.
- **Jedno źródło prawdy typów** w `contracts`.
- Praca po polsku (kod: nazwy techniczne w oryginale, komentarze i dokumentacja po polsku), commity po polsku.

## Praca lokalna

```bash
pnpm install
pnpm dev        # uruchomienie aplikacji i usług w trybie deweloperskim
pnpm build      # budowa wszystkich pakietów
pnpm test       # testy
```

## Wydania

Wydania robi `danaco-managed-deploy --project` według przepisu `deploy/` (staging → podgląd → produkcja). Wydania
produkcyjne są punktami przywracania: niezmienna kopia bazowa + łańcuch wersjonowanych punktów (delta), retencja
do 90 dni. Szczegóły: `deploy/README.md` i `environments/README.md` katalogu projektu na serwerze.
