# deploy/systemd — źródła jednostek aplikacji danaco-nexus-ziko

## Cel
Źródła jednostek systemd usług projektu. Krok `deploy/steps/activate` instaluje je jako pochodne w
`/etc/danaco/system/` z nagłówkiem „wygenerowane z …", podstawiając `@PROJECT_DIR@` (katalog projektu) i `@STAGE@`
(etap). Jednostki wskazują kod przez `environments/<etap>/current`, więc ich treść nie zależy od wydania.

## Kto korzysta
`deploy/steps/activate` (instalacja i restart), administrator przy przeglądzie.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `danaco-nexus-ziko-api.service` | backend API/WebSocket (produkcja) | konto projektu | tak |
| `danaco-nexus-ziko-api-staging.service` | backend API/WebSocket (staging) | konto projektu | tak |
| `danaco-nexus-ziko-auth.service` | konta i logowanie (produkcja) | konto projektu | tak |
| `danaco-nexus-ziko-auth-staging.service` | konta i logowanie (staging) | konto projektu | tak |
| `danaco-nexus-ziko-web.service` | aplikacja webowa Next.js standalone (produkcja) | konto projektu | tak |
| `danaco-nexus-ziko-web-staging.service` | aplikacja webowa Next.js standalone (staging) | konto projektu | tak |
| `danaco-nexus-ziko-postgres.service` | klaster PostgreSQL 18 projektu, tylko gniazdo `/run/danaco-nexus-ziko-production` (produkcja; `RuntimeDirectory` jednostki) | konto projektu | tak |
| `danaco-nexus-ziko-postgres-staging.service` | klaster PostgreSQL 18 projektu (staging); `init` i migracje robi `tools/danaco-nexus-ziko-db` z `activate` | konto projektu | tak |

Konta systemowe (zakłada administrator w danaco-config): `danaco-nexus-ziko-api`, `danaco-nexus-ziko-auth`,
`danaco-nexus-ziko-web`, `danaco-nexus-ziko-db` — wszystkie w grupie `danaco-nexus-ziko` (gniazdo bazy 0770).

## Sprzątanie
Nic nie przyrasta.
