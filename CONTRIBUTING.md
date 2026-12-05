<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           CONTRIBUTING.md -->
<!-- Responsibility:   Branch, commit, hook, review and release rules for contributors; read before opening a pull request. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Zasady pracy w repozytorium

## Gałęzie i zmiany

- `main` jest gałęzią chronioną; zmiany trafiają przez pull request i kolejkę scaleń.
- Gałąź robocza powstaje jako drzewo robocze w `/danaco-nexus/danaco-projects/danaco-nexus-pulse/worktrees/<gałąź>`.
- Komunikaty commitów według Conventional Commits: `<typ>(<zakres>): <opis>` (typy `feat`, `fix`, `docs`,
  `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`).
- Nazwa gałęzi: `<typ>/<opis>`, typ jak w commitach.
- Po scaleniu gałąź i drzewo robocze są usuwane; na GitHubie zostaje `main` i gałęzie otwartych PR.
- Hooki: `git config core.hooksPath .githooks`. Hak `pre-commit` sprawdza białe znaki, format (prettier),
  analizę statyczną (ruff, shellcheck), kontrolę standardu projektu (`--staged`) i gitleaks; hak `pre-push` uruchamia gitleaks,
  kontrolę standardu projektu (`--full`), `pnpm format:check`, `pnpm lint`, `pnpm typecheck` i `pnpm test`.
- Scalanie wyłącznie przez kolejkę scalania: `gh pr merge <numer> --merge`.

## Kontrole przed pull requestem

```sh
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
gitleaks git --redact --no-banner .
```

Hak `pre-push` uruchamia te kontrole oraz `python3 -I tools/standard/check-project-standard.py --full`; repozytorium nie ma przepływów GitHub Actions.

## Wydania

Kod trafia na serwer wyłącznie wydaniem z commita wypchniętego na GitHub (`deploy/README.md`):
`danaco-release build`, następnie `preview` (staging), następnie `promote` (produkcja). Zmiany wprost w katalogach
`releases/` i `environments/` projektu nie są dozwolone.

## Zmiany w historii

Każda zmiana widoczna dla użytkowników trafia do `CHANGELOG.md` w sekcji `Niewydane`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
