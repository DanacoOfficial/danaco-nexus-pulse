# services/api — backend czasu rzeczywistego Nexus Pulse

## Cel

Fastify + WebSocket: tor głosowy (STT→brama modelu→TTS), narzędzia (wyszukiwanie w internecie), orkiestracja sesji rozmowy, przeciwciśnienie i wznowienie. Konfiguracja wyłącznie przez zmienne środowiskowe.

## Kto korzysta

Aplikacja `apps/web` (WebSocket), brama modelu Danaco, Google STT/TTS, usługa `accounts`.

## Wykaz

| Plik/katalog                      | Rola                                                                                               | Kto tworzy     | Trwały |
| --------------------------------- | -------------------------------------------------------------------------------------------------- | -------------- | ------ |
| `package.json`                    | manifest pakietu                                                                                   | konto projektu | tak    |
| `README.md`                       | ten opis                                                                                           | konto projektu | tak    |
| `src/server.ts`, `src/session.ts` | serwer HTTP/WebSocket i maszyna stanów sesji rozmowy                                               | konto projektu | tak    |
| `src/recorder.ts`                 | zapis rozmów do usługi kont (adres `DANACO_NEXUS_PULSE_ACCOUNTS_URL`, przekazane ciasteczko sesji) | konto projektu | tak    |
| `src/config.ts`                   | konfiguracja ze zmiennych środowiskowych                                                           | konto projektu | tak    |

## Sprzątanie

Wynik budowy poza repozytorium (`.gitignore`).
