# deploy/steps — kroki przepisu wydania projektu danaco-nexus-pulse

## Cel

Kroki, które `danaco-managed-deploy --project` woła w kolejności opisanej w `deploy/README.md`. Kroki dostają zmienne
`DANACO_PROJECT`, `DANACO_PROJECT_DIR`, `DANACO_STAGE`, `DANACO_RELEASE`, `DANACO_COMMIT`, `DANACO_RELEASE_DIR`;
kod 0 = powodzenie. `build`, `check`, `preview` działają z konta wywołującego (`SUDO_USER`); `activate` jako root.

## Kto korzysta

`danaco-managed-deploy --project` (program `danaco-project-release`), uruchamiany przez `sudo`.

## Wykaz

| Plik/katalog | Rola                                                                                     | Kto tworzy     | Trwały |
| ------------ | ---------------------------------------------------------------------------------------- | -------------- | ------ |
| `README.md`  | ten opis                                                                                 | konto projektu | tak    |
| `build`      | `build ŹRÓDŁO WYJŚCIE` — budowa wydania (pnpm)                                           | konto projektu | nie    |
| `activate`   | `activate ETAP KATALOG_WYDANIA` — jednostki, restart, kopia bazowa i punkty przywracania | konto projektu | nie    |
| `check`      | `check ETAP KATALOG_WYDANIA` — kontrola drogą użytkownika                                | konto projektu | nie    |
| `preview`    | `preview ETAP KATALOG_PODGLĄDU` — zrzut strony staging                                   | konto projektu | nie    |

## Sprzątanie

Nic nie przyrasta.
