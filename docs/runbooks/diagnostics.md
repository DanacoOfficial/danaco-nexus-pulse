<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/runbooks/diagnostics.md -->
<!-- Responsibility:   Runbook for diagnosing units, database and secrets with the commands to run and what each result means. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Procedura: diagnostyka usług, bazy i sekretów

## Jednostki systemd

| Etap      | Jednostki                                                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| staging   | `danaco-nexus-pulse-postgres-staging`, `danaco-nexus-pulse-api-staging`, `danaco-nexus-pulse-auth-staging`, `danaco-nexus-pulse-web-staging` |
| produkcja | `danaco-nexus-pulse-postgres`, `danaco-nexus-pulse-api`, `danaco-nexus-pulse-auth`, `danaco-nexus-pulse-web`                                 |

Stan: `systemctl is-active <jednostka>`. Dziennik: `journalctl -u <jednostka> --since -30min --no-pager`. Jednostka `api`
działa jako konto `danaco-nexus-pulse-agent`, `auth` (usługa `accounts`) jako `danaco-nexus-pulse-auth`, `web` jako
`danaco-nexus-pulse-web`, klaster PostgreSQL jako `danaco-nexus-pulse-db`.

## Kontrola stanu

- API: `curl http://127.0.0.1:9080/api/health` (staging), `:9070` (produkcja).
- Konta: `curl http://127.0.0.1:9081/api/health` (staging), `:9071` (produkcja).
- Aplikacja: `curl -I http://127.0.0.1:9082/` (staging), `:9072` (produkcja).
- Domena stagingu: `curl https://pulse.danaco-nexus.pl/api/health`.

Odpowiedź zdrowia zawiera pola `status`, `version` (commit wydania) i `stage`.

## Baza danych

Klaster etapu leży w `data/<stage>/server/databases/postgresql`, gniazdo w `/run/danaco-nexus-pulse-<stage>`. Połączenie
diagnostyczne (jako konto klastra):

```sh
sudo env LD_LIBRARY_PATH=/danaco-nexus/danaco-services/postgresql/usr/lib/x86_64-linux-gnu \
  runuser -u danaco-nexus-pulse-db -- \
  /danaco-nexus/danaco-services/postgresql/usr/lib/postgresql/18/bin/psql \
  -h /run/danaco-nexus-pulse-staging -d nexus_pulse
```

Zastosowane migracje i ich sumy: `select name, applied_at, checksum from schema_migrations order by name;`. Kod 3 runnera oznacza zmienioną zastosowaną migrację (przywróć plik poleceniem z komunikatu), kod 4 plik różny od wykazu `databases/migrations-checksums.tsv` albo brak jego wiersza. Ponowne zastosowanie oczekujących
migracji: `sudo tools/danaco-nexus-pulse-db migrate <stage> --project-dir /danaco-nexus/danaco-projects/danaco-nexus-pulse`
z katalogu wydania (`releases/server/<wydanie>`), po załadowaniu `service.env` etapu.

## Sekrety etapu

Pliki w `/etc/danaco/secrets/danaco-nexus-pulse/<stage>/` (właściciel root, grupa `danaco-nexus-pulse`, prawa 0640):
`service.env`, `accounts.env`, `web.env`, `session-secret`, `prompt-system.txt`. Zmiana pliku `session-secret`, `service.env`
albo `accounts.env` wymaga restartu jednostek `api` i `auth` etapu; treść `prompt-system.txt` jest czytana przy każdej
sesji rozmowy bez restartu. Zmiana `session-secret` unieważnia podpisane ciasteczka, więc użytkownicy logują się ponownie.

## Typowe objawy

| Objaw                                                 | Sprawdzenie                                                                                                |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `502` z `https://pulse.danaco-nexus.pl`               | `systemctl is-active danaco-nexus-pulse-web-staging`; dziennik jednostki; port 9082 w `ss -ltnp`           |
| rozmowa głosowa kończy się błędem `voice_unavailable` | klucz Google (`DANACO_NEXUS_PULSE_GOOGLE_KEY_FILE` w `service.env`) i dziennik jednostki `api`             |
| błąd `model_unavailable`                              | adres bramy `DANACO_NEXUS_PULSE_API_GATEWAY_URL`, poświadczenie jednostki `api` (dziennik, `ExecStartPre`) |
| logowanie zwraca `500`                                | gniazdo bazy `/run/danaco-nexus-pulse-<stage>/.s.PGSQL.5432` i stan jednostki `postgres` etapu             |
| `migrate: brak gniazda`                               | jednostka `danaco-nexus-pulse-postgres[-staging]` nie działa; `systemctl start` i ponów aktywację          |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
