#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/tools/test-tools.sh
# Responsibility:   Runs the tool tests: set-dns.py unit tests and failing-start checks of the database tool and activate-server.
# Dependencies:     none
# Author:           Danaco Official
# Version:          0.1.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# Testy konfiguracji narzędzi projektu: set-dns.py (unittest), tools/danaco-nexus-pulse-db i deploy/steps/activate-server
# (błędna konfiguracja kończy start kodem 2 z komunikatem). Testy niczego nie zapisują poza katalogiem roboczym procesu.
set -euo pipefail

cd "$(dirname "$0")/../.."
PYTHONDONTWRITEBYTECODE=1 python3 -I -B -m unittest discover -s tests/tools -p 'test_*.py'

failures=0
expect_failure() {
  local description="$1" pattern="$2"
  shift 2
  local output status=0
  output=$("$@" 2>&1) || status=$?
  if [ "$status" -ne 2 ] || ! grep -q -- "$pattern" <<<"$output"; then
    echo "BŁĄD: $description (kod $status): $output" >&2
    failures=$((failures + 1))
  else
    echo "ok: $description"
  fi
}

expect_failure "baza: błędne wartości" "DANACO_NEXUS_PULSE_DB_USER: wartość" \
  env DANACO_NEXUS_PULSE_DB_USER=Zly DANACO_NEXUS_PULSE_DB_RUN_AS=x bash tools/danaco-nexus-pulse-db migrate staging --project-dir /nie/ma
expect_failure "baza: nieczytelny plik hasła" "DANACO_NEXUS_PULSE_DB_PASSWORD_FILE: plik" \
  env DANACO_NEXUS_PULSE_DB_PASSWORD_FILE=/nie/ma/pliku bash tools/danaco-nexus-pulse-db migrate staging --project-dir /nie/ma
expect_failure "baza: niedozwolony etap" "jest niedozwolony" \
  bash tools/danaco-nexus-pulse-db migrate test --project-dir /nie/ma
expect_failure "activate-server: niedozwolony etap" "jest niedozwolony" \
  env DANACO_PROJECT_DIR=/nie/ma bash deploy/steps/activate-server test /nie/ma
expect_failure "activate-server: katalog sekretów nie jest bezwzględny" "nie jest ścieżką bezwzględną" \
  env DANACO_PROJECT_DIR=/nie/ma DANACO_NEXUS_PULSE_SECRETS_DIR=wzgledny bash deploy/steps/activate-server staging /nie/ma
expect_failure "activate-server: limit czasu startu bazy" "nie jest liczbą całkowitą od 1 do 600" \
  env DANACO_PROJECT_DIR=/nie/ma DANACO_NEXUS_PULSE_DB_START_TIMEOUT_S=0 bash deploy/steps/activate-server staging /nie/ma

# test na prawdziwej bazie PostgreSQL w katalogu tymczasowym (pomijany bez programów PostgreSQL albo jako root)
bash tests/tools/test-migrate.sh

[ "$failures" -eq 0 ]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
