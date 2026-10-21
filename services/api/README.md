# services/api — backend czasu rzeczywistego Nexus Ziko

## Cel
Fastify + WebSocket: tor głosowy (STT→brama modelu→TTS), narzędzia (wyszukiwanie w internecie), orkiestracja sesji rozmowy, przeciwciśnienie i wznowienie. Konfiguracja wyłącznie przez zmienne środowiskowe.

## Kto korzysta
Aplikacja `apps/web` (WebSocket), brama modelu Danaco, Google STT/TTS, PostgreSQL/Valkey.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `package.json` | manifest pakietu | konto projektu | tak |
| `README.md` | ten opis | konto projektu | tak |
| `src/` | kod pakietu (tworzony w fazie F2/F3) | konto projektu | tak |

## Sprzątanie
Wynik budowy poza repozytorium (`.gitignore`).
