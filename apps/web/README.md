# apps/web — aplikacja webowa Nexus Ziko

## Cel
Interfejs produktu: pełnoekranowa animacja wejścia → animowana twarz 3D (React Three Fiber) rozmawiająca głosowo
w czasie rzeczywistym, tryb tekstowy, konta, panel ustawień. PWA z automatyczną aktualizacją (instalacja na telefonie).
Next.js (App Router). Konfiguracja i funkcje wyłącznie przez zmienne środowiskowe (feature flags; patrz `.env.example`
w korzeniu repozytorium). Zasób modelu twarzy 3D dołączany z budowy (`build/face-3d`), nie z repozytorium.

## Kto korzysta
Użytkownicy końcowi (przeglądarka, telefon jako PWA); backend `services/api` (WebSocket) i `services/accounts`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `package.json` | manifest aplikacji | konto projektu | tak |
| `README.md` | ten opis | konto projektu | tak |
| `src/` | kod aplikacji (strony, komponenty, logika; tworzony w fazie F2/F3) | konto projektu | tak |
| `public/` | zasoby statyczne (ikony PWA, manifest; `public/face/` z modelem 3D poza git) | konto projektu | tak |

## Sprzątanie
Wynik budowy (`.next/`) poza repozytorium (`.gitignore`); zasoby ciężkie 3D w `build/` projektu.
