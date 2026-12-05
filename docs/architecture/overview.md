<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/overview.md -->
<!-- Responsibility:   Architecture overview: components, data flow between web, API, accounts and database, and external services. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Architektura Nexus Pulse

## Składniki

| Składnik          | Katalog                | Rola                                                                                                | Port staging / produkcja |
| ----------------- | ---------------------- | --------------------------------------------------------------------------------------------------- | ------------------------ |
| aplikacja webowa  | `apps/web`             | interfejs użytkownika (Next.js, tryb standalone): wizualizator głosu, rozmowa, konto, historia      | 9082 / 9072              |
| usługa `api`      | `services/api`         | HTTP (`/api/health`, `/api/contract`, `/api/config`) oraz WebSocket `/ws` toru rozmowy              | 9080 / 9070              |
| usługa `accounts` | `services/accounts`    | konta, sesje, rozmowy, ustawienia, opinie, zużycie, dziennik zdarzeń, administracja (`/api/auth/*`) | 9081 / 9071              |
| kontrakt          | `contracts`            | typy komunikatów WebSocket, kody błędów i odpowiedzi HTTP wspólne dla klienta i serwera             | brak                     |
| `packages/core`   | `packages/typescript`  | odczyt zmiennych środowiska i wersji wydania                                                        | brak                     |
| `packages/ui`     | `packages/ui`          | tokeny wyglądu (kolory, typografia, odstępy, stany światła)                                         | brak                     |
| `packages/viz`    | `packages/viz`         | wizualizator głosu (WebGL) sterowany stanem asystenta                                               | brak                     |
| `packages/voice`  | `packages/voice`       | nagrywanie mikrofonu (PCM 16-bit mono) i odtwarzanie fragmentów mowy                                | brak                     |
| baza danych       | `databases/migrations` | PostgreSQL 18, osobny klaster na etap; dostęp przez gniazdo uniksowe                                | brak                     |

Reguły zależności: aplikacja i usługi importują wyłącznie pakiety i kontrakt; kontrakt nie ma zależności; aplikacja nie
importuje usług.

## Przepływ rozmowy głosowej

1. Klient otwiera WebSocket `/ws` i wysyła `session.start` z trybem rozmowy (`voice` albo `text`), językiem i ustawieniami.
2. Serwer odpowiada `session.ready` z wersją kontraktu; klient odrzuca niezgodną wersję główną.
3. Klient wysyła fragmenty mikrofonu jako `voice.fragment` (audio zakodowane w base64) i kończy turę komunikatem
   `voice.end`.
4. Usługa `api` rozpoznaje mowę (Google Speech-to-Text), wysyła `transcript` i przekazuje tekst do modelu przez bramę API
   Danaco (`DANACO_NEXUS_PULSE_API_GATEWAY_URL`).
5. Odpowiedź modelu płynie strumieniem komunikatów `answer.fragment`; po jej zakończeniu serwer wysyła `answer.end` z
   listą źródeł internetowych (wyszukiwanie Google Custom Search, gdy włączone).
6. Synteza mowy (Google Text-to-Speech) powstaje zdanie po zdaniu; każde zdanie wraca do klienta jako `voice.fragment`
   serwera. Klient odtwarza fragmenty po kolei i po zakończeniu wysyła `voice.played`, po czym stan asystenta wraca do
   `idle`.
7. Stan asystenta (`idle`, `listening`, `thinking`, `speaking`) steruje animacją wizualizatora.
8. Dla zalogowanego użytkownika usługa `api` zapisuje rozmowę przez usługę `accounts` i wysyła `conversation.saved`.

Tryb tekstowy pomija kroki rozpoznawania i syntezy mowy: klient wysyła `text.message`, a odpowiedź wraca jako
`answer.fragment` i `answer.end`.

## Dane

Schemat bazy `nexus_pulse` tworzy migracja `databases/migrations/001_initial_schema.sql`:

| Tabela             | Zawartość                                                        |
| ------------------ | ---------------------------------------------------------------- |
| `accounts`         | konta: adres e-mail, nazwa, skrót hasła, rola, blokada           |
| `sessions`         | sesje logowania: token, wygaśnięcie, agent użytkownika, adres IP |
| `conversations`    | rozmowy konta: tytuł, tryb, przypięcie, archiwizacja, podgląd    |
| `messages`         | wiadomości rozmowy: rola (`user`, `assistant`), treść, źródła    |
| `account_settings` | ustawienia konta w formacie JSON                                 |
| `feedback`         | oceny odpowiedzi (od -1 do 1) z komentarzem                      |
| `audit_log`        | dziennik zdarzeń konta                                           |
| `daily_usage`      | dzienne zużycie: wiadomości, sekundy głosu, wyszukiwania         |
| `login_attempts`   | próby logowania do ograniczania nadużyć                          |

## Bezpieczeństwo

- Sesja użytkownika to ciasteczko `nexus_pulse_session` (`httpOnly`, `sameSite=lax`, `secure` na produkcji).
- Usługa `accounts` ogranicza liczbę prób logowania, rejestracji, zapisów i sprawdzeń hasła oknem przesuwnym oraz
  odpowiada nagłówkami `cache-control: no-store`, `x-content-type-options: nosniff` i `referrer-policy: same-origin`.
- Hasła są przechowywane jako skrót scrypt z solą; sprawdzenie siły hasła odrzuca hasła zbyt krótkie, pospolite i
  zawierające adres e-mail.
- Sekrety (hasło bazy, sekret sesji, klucz Google, token bramy modelu) trafiają do usług jako pliki wskazane zmiennymi
  `*_FILE` z katalogu `/etc/danaco/secrets/danaco-nexus-pulse/<stage>/`; kod ich nie zawiera.
- Klaster PostgreSQL nie nasłuchuje w sieci; dostęp przez gniazdo uniksowe z prawami grupy projektu.

## Wdrożenie

Wydania, etapy i polecenia opisuje `deploy/README.md`; procedury operacyjne leżą w `docs/runbooks/`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
