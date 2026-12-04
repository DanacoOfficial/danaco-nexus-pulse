# deploy — przepis wydania projektu danaco-nexus-pulse

## Cel

Przepis, według którego `danaco-managed-deploy --project` (program `danaco-code-cli-config/deploy/danaco-project-release`)
robi wydanie: commit → `build/releases/` → `environments/staging/releases/<data>-<wersja>/` →
`environments/staging/current` → kontrola → podgląd dla Danaco Official → `environments/production/current` →
kontrola, z powrotem do poprzedniego wydania przy błędzie. Program czyta przepis z wydawanego commita. Jednostki
aplikacji mają źródło w `deploy/systemd/` i są instalowane przez krok `activate` jako pochodne z nagłówkiem
„wygenerowane z …".

Funkcja przywracania produkcji: krok `activate` na produkcji woła `tools/danaco-nexus-pulse-rollback-base register`,
który ustanawia niezmienną kopię bazową (`environments/rollback/bazowa` → pierwsze wydanie) i prowadzi rejestr
punktów przywracania. Każde wydanie produkcyjne w oknie 90 dni jest punktem przywracania (`--release <data>-<wersja>`);
retencja i ochrona bazy: `danaco-releases-retention.timer` + zmienne `DANACO_CODE_CLI_PROJECT_RELEASES_*`.

## Kto korzysta

`danaco-managed-deploy --project` (uruchamiany przez `sudo` z konta Danaco Official albo `danaco-agent`),
Danaco Official (podgląd `…/previews/danaco-nexus-pulse/index.html`).

## Kolejność kroków

| Krok                 | Plik             | Wynik / warunek                                                                                                                                                                                                      |
| -------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. wersja            | —                | `<data UTC>-<skrót commita 8>`                                                                                                                                                                                       |
| 2. budowa            | `steps/build`    | `pnpm install && pnpm build`; do wydania wynik budowy aplikacji i usług + migracje                                                                                                                                   |
| 3. przełączenie      | —                | `environments/<etap>/current → releases/<wydanie>`; produkcja dostaje kopię staging z twardymi dowiązaniami                                                                                                          |
| 4. aktywacja         | `steps/activate` | jednostki z `systemd/`, `daemon-reload`; najpierw baza (`tools/danaco-nexus-pulse-db init`, restart klastra, `migrate`), potem restart usług aplikacji; na produkcji utrzymanie kopii bazowej i punktów przywracania |
| 5. kontrola          | `steps/check`    | HTTP 2xx–3xx + wersja z `/api/health`; inaczej powrót do poprzedniego wydania                                                                                                                                        |
| 6. podgląd (staging) | `steps/preview`  | `index.html` + `screenshot.png` strony staging                                                                                                                                                                       |
| 7. rejestr           | —                | wiersz w `environments/rollback/releases.tsv`                                                                                                                                                                        |
| 8. sprzątanie        | —                | starsze wydania (poza chronionymi) do kosza                                                                                                                                                                          |

## Wykaz

| Plik/katalog     | Rola                                                                                                                 | Kto tworzy     | Trwały |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- | -------------- | ------ |
| `README.md`      | ten opis                                                                                                             | konto projektu | tak    |
| `release.conf`   | parametry wydania `KLUCZ=wartość`: `STAGES`, `HEALTH_URL_<etap>`, `SITE_URL_<etap>`, `UNITS_<etap>`, `KEEP_RELEASES` | konto projektu | tak    |
| `steps/build`    | budowa wydania (pnpm build, kopiowanie wyniku)                                                                       | konto projektu | nie    |
| `steps/activate` | instalacja jednostek, restart, utrzymanie kopii bazowej i punktów przywracania                                       | konto projektu | nie    |
| `steps/check`    | kontrola etapu (wersja, strona)                                                                                      | konto projektu | nie    |
| `steps/preview`  | zrzut strony staging do podglądu                                                                                     | konto projektu | nie    |
| `systemd/`       | źródła jednostek aplikacji (`danaco-nexus-pulse-*[-staging].service`)                                                | konto projektu | tak    |

## Sprzątanie

Nic nie przyrasta; wydania i rejestr leżą poza repozytorium (`environments/` projektu). Kroki dostają katalog wydania
w `DANACO_RELEASE_DIR`.
