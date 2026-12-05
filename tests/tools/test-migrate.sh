#!/usr/bin/env bash
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/tools/test-migrate.sh
# Responsibility:   Runs tools/danaco-nexus-pulse-db migrate against a real PostgreSQL cluster in an isolated directory: fresh database, database without checksums, changed migration and new migration.
# Dependencies:     PostgreSQL programs (DANACO_NEXUS_PULSE_DB_PG_BIN_DIR), tools/danaco-nexus-pulse-db, databases/
# Author:           Danaco Official
# Version:          0.1.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl

# Test runnera migracji na prawdziwej bazie: klaster powstaje w katalogu roboczym w TMPDIR (gniazdo uniksowe, bez sieci), każdy
# przypadek ma osobną bazę, a po teście katalog roboczy i proces postgres znikają (zawartość TMPDIR taka sama jak przed testem;
# przy pustym TMPDIR zostaje pusty). Bez programów PostgreSQL albo jako root test kończy się kodem 0 z informacją o pominięciu.
# Użycie: [TMPDIR=<katalog>] bash tests/tools/test-migrate.sh
set -euo pipefail
umask 077

repo=$(cd "$(dirname "$0")/../.." && pwd)
pg_bin="${DANACO_NEXUS_PULSE_DB_PG_BIN_DIR:-/danaco-nexus/danaco-services/postgresql/usr/lib/postgresql/18/bin}"
pg_lib="${DANACO_NEXUS_PULSE_DB_PG_LIB_DIR:-/danaco-nexus/danaco-services/postgresql/usr/lib/x86_64-linux-gnu}"
if [ ! -x "$pg_bin/postgres" ] || [ ! -x "$pg_bin/psql" ]; then
  echo "pominięto: brak programów PostgreSQL w $pg_bin"
  exit 0
fi
if [ "$(id -u)" = 0 ]; then
  echo "pominięto: postgres odmawia pracy jako root"
  exit 0
fi
base="${TMPDIR:-/tmp}"
[ -d "$base" ] || { echo "TMPDIR nie jest katalogiem" >&2; exit 2; }
listing_before=$(ls -A "$base" | sort)

export LD_LIBRARY_PATH="$pg_lib"
work=$(mktemp -d "$base/pg.XXXX")
user=$(id -un)
failures=0
check() {
  local description=$1
  shift
  if "$@"; then echo "ok: $description"; else echo "BŁĄD: $description" >&2; failures=$((failures + 1)); fi
}

stop_cluster() { "$pg_bin/pg_ctl" -D "$work/data" -m immediate -w stop >/dev/null 2>&1 || true; }
cleanup() {
  stop_cluster
  rm -rf -- "$work"
}
trap cleanup EXIT

"$pg_bin/initdb" -D "$work/data" -U "$user" -A trust -E UTF8 --locale=C >/dev/null
"$pg_bin/pg_ctl" -D "$work/data" -o "-c listen_addresses= -c unix_socket_directories=$work -c fsync=off" -l "$work/pg.log" -w start >/dev/null

query() { "$pg_bin/psql" -h "$work" -U "$user" -X -q -At -d "$1" -c "$2"; }

# Katalog wydania w teście: kopia tools/ i databases/ z repozytorium (taki układ ma wydanie), osobna dla każdego przypadku.
make_release() { # make_release katalog
  mkdir -p "$1/tools" "$1/databases"
  cp -- "$repo/tools/danaco-nexus-pulse-db" "$1/tools/"
  cp -r -- "$repo/databases/migrations" "$1/databases/"
  cp -- "$repo/databases/migrations-checksums.tsv" "$1/databases/"
}
migrate() { # migrate katalog_wydania baza ; kod wyjścia w $status, wyjście w $output
  status=0
  output=$(env DANACO_NEXUS_PULSE_DB_RUN_AS=none DANACO_NEXUS_PULSE_DB_SOCKET_DIR="$work" DANACO_NEXUS_PULSE_DB_SUPERUSER="$user" \
    DANACO_NEXUS_PULSE_DB_PG_BIN_DIR="$pg_bin" DANACO_NEXUS_PULSE_DB_PG_LIB_DIR="$pg_lib" DANACO_NEXUS_PULSE_DB_NAME="$2" \
    bash "$1/tools/danaco-nexus-pulse-db" migrate staging --project-dir /nie/ma 2>&1) || status=$?
}
sum_of() { sha256sum -- "$1" | cut -d' ' -f1; }
manifest_sum() { awk -F'\t' -v n="$1" '$1 == n { print $2 }' "$2/databases/migrations-checksums.tsv"; }
sums_in_db() { query "$1" "select name || ' ' || coalesce(checksum, 'NULL') from schema_migrations order by name"; }

# --- 1. świeża baza ---
r1="$work/r1"; make_release "$r1"
migrate "$r1" fresh
check "świeża baza: kod 0" test "$status" -eq 0
check "świeża baza: zastosowano trzy migracje" test "$(grep -c 'migrate: zastosowano' <<<"$output")" -eq 3
check "świeża baza: sumy 001 i 002 uzupełnione z wykazu" test "$(grep -c 'migrate: uzupełniono sumę' <<<"$output")" -eq 2
for name in 001_initial_schema.sql 002_import_legacy_tables.sql 003_schema_migrations_checksum.sql; do
  check "świeża baza: suma $name w bazie = wykaz = plik" test "$(query fresh "select checksum from schema_migrations where name = '$name'")" = "$(manifest_sum "$name" "$r1")"
  check "świeża baza: suma $name zgodna z plikiem" test "$(manifest_sum "$name" "$r1")" = "$(sum_of "$r1/databases/migrations/$name")"
done
check "świeża baza: tabela kont istnieje" test "$(query fresh "select to_regclass('accounts') is not null")" = t
migrate "$r1" fresh
check "powtórne uruchomienie: kod 0 i brak zastosowań" bash -c '[ "$1" -eq 0 ] && ! grep -q "zastosowano\|uzupełniono" <<<"$2"' _ "$status" "$output"

# --- 2. baza z migracjami bez sum (stan sprzed kolumny checksum) ---
legacy="$work/legacy"; make_release "$legacy"
rm -- "$legacy/databases/migrations/003_schema_migrations_checksum.sql"
grep -v '^003_' "$legacy/databases/migrations-checksums.tsv" > "$legacy/m.tsv" && mv -- "$legacy/m.tsv" "$legacy/databases/migrations-checksums.tsv"
migrate "$legacy" legacydb
check "baza bez sum: stan wyjściowy bez kolumny checksum" test "$(query legacydb "select count(*) from information_schema.columns where table_name = 'schema_migrations' and column_name = 'checksum'")" = 0
check "baza bez sum: dwie migracje zastosowane" test "$(query legacydb 'select count(*) from schema_migrations')" = 2
# plik 001 zgodny z wykazem, ale inny niż wykaz po zmianie: błąd, nic się nie dzieje w bazie
cp -r -- "$r1" "$work/r1-bad-manifest"
printf -- '-- zmiana\n' >> "$work/r1-bad-manifest/databases/migrations/001_initial_schema.sql"
migrate "$work/r1-bad-manifest" legacydb
check "baza bez sum + plik różny od wykazu: kod 4" test "$status" -eq 4
check "baza bez sum + plik różny od wykazu: komunikat z nazwą i sumami" bash -c 'grep -q "plik 001_initial_schema.sql ma sumę" <<<"$1" && grep -q "wykaz databases/migrations-checksums.tsv" <<<"$1"' _ "$output"
check "baza bez sum + plik różny od wykazu: nic nie zastosowano" test "$(query legacydb 'select count(*) from schema_migrations')" = 2
# uzupełnienie z wykazu (pełne wydanie)
migrate "$r1" legacydb
check "baza bez sum: kod 0" test "$status" -eq 0
check "baza bez sum: zastosowano tylko 003" bash -c 'grep -c "migrate: zastosowano" <<<"$1" | grep -qx 1 && grep -q "zastosowano 003_schema_migrations_checksum.sql" <<<"$1"' _ "$output"
check "baza bez sum: uzupełniono sumy 001 i 002" test "$(grep -c 'migrate: uzupełniono sumę' <<<"$output")" -eq 2
check "baza bez sum: sumy w bazie równe wykazowi" test "$(sums_in_db legacydb)" = "$(sums_in_db fresh)"
check "baza bez sum: brak sum NULL" test "$(query legacydb 'select count(*) from schema_migrations where checksum is null')" = 0

# --- 3. zmieniona migracja ---
r2="$work/r2"; make_release "$r2"
printf -- '-- zmiana po zastosowaniu\n' >> "$r2/databases/migrations/002_import_legacy_tables.sql"
printf -- 'create table nie_powinna_powstac (id int);\n' > "$r2/databases/migrations/004_nowa.sql"
before=$(sums_in_db fresh)
migrate "$r2" fresh
changed_status=$status
changed_output=$output
check "zmieniona migracja: kod 3" test "$status" -eq 3
check "zmieniona migracja: nazwa migracji w komunikacie" grep -q 'zmieniona zastosowana migracja 002_import_legacy_tables.sql' <<<"$output"
check "zmieniona migracja: suma z bazy w komunikacie" grep -q "suma w bazie:  $(manifest_sum 002_import_legacy_tables.sql "$r1")" <<<"$output"
check "zmieniona migracja: suma pliku w komunikacie" grep -q "suma pliku:    $(sum_of "$r2/databases/migrations/002_import_legacy_tables.sql")" <<<"$output"
check "zmieniona migracja: polecenie naprawy w komunikacie" grep -q 'naprawa: przywróć plik do zastosowanej treści: git checkout origin/main -- databases/migrations/002_import_legacy_tables.sql' <<<"$output"
check "zmieniona migracja: baza bez zmian (004 niezastosowana)" test "$before" = "$(sums_in_db fresh)"
check "zmieniona migracja: tabela z 004 nie powstała" test "$(query fresh "select to_regclass('nie_powinna_powstac') is null")" = t
# zmiana zarówno pliku, jak i wykazu też jest wykrywana (suma z bazy)
r2b="$work/r2b"; make_release "$r2b"
printf -- '-- zmiana\n' >> "$r2b/databases/migrations/001_initial_schema.sql"
new_sum=$(sum_of "$r2b/databases/migrations/001_initial_schema.sql")
sed -i "s/^001_initial_schema.sql\t.*/001_initial_schema.sql\t$new_sum/" "$r2b/databases/migrations-checksums.tsv"
migrate "$r2b" fresh
check "zmieniony plik i wykaz: kod 3 (wykrywa suma z bazy)" test "$status" -eq 3

# --- 4. nowa migracja ---
r3="$work/r3"; make_release "$r3"
printf -- 'create table proba_nowej (id int primary key);\n' > "$r3/databases/migrations/004_proba_nowej.sql"
migrate "$r3" fresh
check "nowa migracja bez wiersza w wykazie: kod 4" test "$status" -eq 4
check "nowa migracja bez wiersza w wykazie: komunikat z gotowym wierszem" grep -q "migracja 004_proba_nowej.sql nie ma wiersza w databases/migrations-checksums.tsv; dopisz: 004_proba_nowej.sql<TAB>$(sum_of "$r3/databases/migrations/004_proba_nowej.sql")" <<<"$output"
check "nowa migracja bez wiersza: niezastosowana" test "$(query fresh "select to_regclass('proba_nowej') is null")" = t
printf '004_proba_nowej.sql\t%s\n' "$(sum_of "$r3/databases/migrations/004_proba_nowej.sql")" >> "$r3/databases/migrations-checksums.tsv"
migrate "$r3" fresh
check "nowa migracja z wierszem w wykazie: kod 0" test "$status" -eq 0
check "nowa migracja: zastosowano dokładnie jedną" bash -c 'grep -c "migrate: zastosowano" <<<"$1" | grep -qx 1 && grep -q "zastosowano 004_proba_nowej.sql" <<<"$1"' _ "$output"
check "nowa migracja: tabela powstała" test "$(query fresh "select to_regclass('proba_nowej') is not null")" = t
check "nowa migracja: suma zapisana w bazie" test "$(query fresh "select checksum from schema_migrations where name = '004_proba_nowej.sql'")" = "$(sum_of "$r3/databases/migrations/004_proba_nowej.sql")"
migrate "$r3" fresh
check "po nowej migracji powtórne uruchomienie: kod 0" test "$status" -eq 0
# wykaz bez pliku
rm -- "$r3/databases/migrations/004_proba_nowej.sql"
migrate "$r3" fresh
check "wiersz wykazu bez pliku: kod 4" test "$status" -eq 4
# brak wykazu
rm -- "$r3/databases/migrations-checksums.tsv"
migrate "$r3" fresh
check "brak wykazu: kod 4" test "$status" -eq 4

# --- 5. przejście ze starych nazw migracji (commit 9379399): kopie schematu i stary schemat z danymi ---
fixtures="$repo/tests/tools/fixtures"
loadsql() { "$pg_bin/psql" -h "$work" -U "$user" -X -q -v ON_ERROR_STOP=1 -d "$1" -f "$2" >/dev/null; }
createdb() { "$pg_bin/createdb" -h "$work" -U "$user" "$1"; }
dump_schema() { "$pg_bin/pg_dump" -h "$work" -U "$user" -d "$1" --schema-only --no-owner --no-privileges --no-comments | grep -v '^\\'; }
TABLES="accounts sessions conversations messages account_settings feedback audit_log daily_usage login_attempts"
counts() { # counts baza -> liczby wierszy tabel w jednym wierszu
  local table out=''
  for table in $TABLES; do out+="$table=$(query "$1" "select count(*) from $table") "; done
  printf '%s' "$out"
}
seed_english() { # dane fikcyjne w schemacie angielskim
  query "$1" "insert into accounts (id, email, name, password_hash) values ('11111111-1111-1111-1111-111111111111', 'fikcyjny@example.test', 'Fikcyjny', 'hash'); insert into conversations (id, account_id, title) values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Rozmowa'); insert into messages (id, conversation_id, role, content) values ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', 'user', 'tresc'); insert into audit_log (account_id, event) values ('11111111-1111-1111-1111-111111111111', 'login.ok')" >/dev/null
}

migrate "$r1" reference
check "baza odniesienia: kod 0" test "$status" -eq 0
# 5a. kopia schematu stagingu (pg_dump --schema-only) jest równa schematowi z migracji 001 i 002
migrate "$legacy" ref12
check "kopia schematu stagingu (bez kolumny checksum) = schemat z samych migracji 001 i 002" test "$(dump_schema ref12 | sed '/^\s*$/d')" = "$(grep -v '^\\' "$fixtures/staging-schema.sql" | sed '/^\s*$/d')"

# 5b. stan sprzed zmiany nazw: stare nazwy w schema_migrations na schemacie angielskim (hipoteza), dane muszą przetrwać bez zmian
createdb oldnames
loadsql oldnames "$fixtures/staging-schema.sql"
query oldnames "insert into schema_migrations (name) values ('0001_init.sql'), ('0002_app_features.sql'), ('0003_bez_plci.sql')" >/dev/null
seed_english oldnames
before_counts=$(counts oldnames)
migrate "$r1" oldnames
check "stare nazwy na schemacie angielskim: kod 0" test "$status" -eq 0
check "stare nazwy: zastosowano 001, 002 i 003" test "$(grep -c 'migrate: zastosowano' <<<"$output")" -eq 3
check "stare nazwy: liczby wierszy bez zmian" test "$before_counts" = "$(counts oldnames)"
check "stare nazwy: dane konta bez zmian" test "$(query oldnames "select email || '/' || name from accounts")" = 'fikcyjny@example.test/Fikcyjny'
check "stare nazwy: schemat równy schematowi ze świeżej bazy" test "$(dump_schema oldnames | sed '/^\s*$/d')" = "$(dump_schema reference | sed '/^\s*$/d')"
check "stare nazwy: sumy nowych migracji w bazie, stare nazwy bez sum" test "$(query oldnames "select count(*) from schema_migrations where checksum is not null")" = 3
check "stare nazwy: wpisy ze starymi nazwami pozostały bez zmian" test "$(query oldnames "select count(*) from schema_migrations where name like '000%' and checksum is null")" = 3
migrate "$r1" oldnames
check "stare nazwy: powtórne uruchomienie kod 0 bez zastosowań" bash -c '[ "$1" -eq 0 ] && ! grep -q zastosowano <<<"$2"' _ "$status" "$output"

# 5c. kopia aktualnego stanu stagingu i produkcji: 001 i 002 zapisane bez sum, schemat angielski z danymi
createdb livecopy
loadsql livecopy "$fixtures/staging-schema.sql"
query livecopy "insert into schema_migrations (name, applied_at) values ('001_initial_schema.sql', '2026-12-05 01:19:44+00'), ('002_import_legacy_tables.sql', '2026-12-05 01:19:44+00')" >/dev/null
seed_english livecopy
before_counts=$(counts livecopy)
migrate "$r1" livecopy
check "kopia stanu stagingu: kod 0" test "$status" -eq 0
check "kopia stanu stagingu: zastosowano tylko 003" bash -c 'grep -c "migrate: zastosowano" <<<"$1" | grep -qx 1 && grep -q "zastosowano 003_schema_migrations_checksum.sql" <<<"$1"' _ "$output"
check "kopia stanu stagingu: uzupełniono sumy 001 i 002 z wykazu" test "$(grep -c 'migrate: uzupełniono sumę' <<<"$output")" -eq 2
check "kopia stanu stagingu: dane bez zmian" test "$before_counts" = "$(counts livecopy)"
check "kopia stanu stagingu: sumy równe wykazowi" test "$(sums_in_db livecopy)" = "$(sums_in_db reference)"
check "kopia stanu stagingu: daty zastosowania bez zmian" test "$(query livecopy "select count(*) from schema_migrations where applied_at = '2026-12-05 01:19:44+00' and name like '00%'")" = 2

# 5d. prawdziwy stary stan: tabele o polskich nazwach, rejestr migracje ze starymi nazwami i dane
createdb legacyold
for n in 0001 0002 0003; do loadsql legacyold "$fixtures/legacy-migration-$n.sql"; done
query legacyold "create table migracje (nazwa text primary key, zastosowano timestamptz not null default now()); insert into migracje (nazwa) values ('0001_init.sql'), ('0002_app_features.sql'), ('0003_bez_plci.sql')" >/dev/null
query legacyold "insert into konta (id, email, nazwa, haslo_hash) values ('11111111-1111-1111-1111-111111111111', 'fikcyjny@example.test', 'Fikcyjny', 'hash'); insert into sesje (token, konto_id, wygasa) values ('tok', '11111111-1111-1111-1111-111111111111', now() + interval '1 day'); insert into rozmowy (id, konto_id, tytul, tryb) values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Rozmowa', 'glos'); insert into wiadomosci (id, rozmowa_id, rola, tresc, zrodla) values ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', 'uzytkownik', 'pytanie', null), ('44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222', 'asystent', 'odpowiedz', '[{\"tytul\": \"Zrodlo\", \"url\": \"https://example.test\"}]'::jsonb); insert into ustawienia_kont (konto_id, dane) values ('11111111-1111-1111-1111-111111111111', '{\"theme\": \"dark\"}'); insert into opinie (id, konto_id, ocena) values ('55555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', 1); insert into dziennik_zdarzen (konto_id, zdarzenie) values ('11111111-1111-1111-1111-111111111111', 'login.ok'), (null, 'login.failed'); insert into zuzycie_dzienne (konto_id, dzien, wiadomosci) values ('11111111-1111-1111-1111-111111111111', current_date, 2); insert into proby_logowania (klucz, udane) values ('klucz', true)" >/dev/null
migrate "$r1" legacyold
check "stary stan z danymi: kod 0" test "$status" -eq 0
check "stary stan: zastosowano 001, 002 i 003" test "$(grep -c 'migrate: zastosowano' <<<"$output")" -eq 3
check "stary stan: dane przeniesione (liczby wierszy)" test "$(counts legacyold)" = 'accounts=1 sessions=1 conversations=1 messages=2 account_settings=1 feedback=1 audit_log=2 daily_usage=1 login_attempts=1 '
check "stary stan: tabele polskie i rejestr migracje usunięte" test "$(query legacyold "select count(*) from information_schema.tables where table_schema = 'public' and table_name in ('konta','sesje','rozmowy','wiadomosci','ustawienia_kont','opinie','dziennik_zdarzen','zuzycie_dzienne','proby_logowania','migracje')")" = 0
check "stary stan: role wiadomości i tryb rozmowy przepisane" test "$(query legacyold "select string_agg(role, ',' order by role) from messages")/$(query legacyold 'select mode from conversations')" = 'assistant,user/voice'
check "stary stan: klucz tytul w źródłach zamieniony na title" test "$(query legacyold "select sources -> 0 ->> 'title' from messages where role = 'assistant'")" = Zrodlo
check "stary stan: rejestr schema_migrations ma trzy migracje z sumami z wykazu" test "$(sums_in_db legacyold)" = "$(sums_in_db reference)"
check "stary stan: schemat równy schematowi ze świeżej bazy" test "$(dump_schema legacyold | sed '/^\s*$/d')" = "$(dump_schema reference | sed '/^\s*$/d')"

echo "--- komunikat dla zmienionej migracji (kod $changed_status) ---"
echo "$changed_output" | sed 's/^/  /'
echo "--- koniec komunikatu ---"

cleanup
trap - EXIT
check "po teście zawartość TMPDIR jest taka sama jak przed testem (test niczego nie zostawił)" test "$listing_before" = "$(ls -A "$base" | sort)"
echo "wpisów w TMPDIR po teście: $(ls -A "$base" | wc -l)"
[ "$failures" -eq 0 ] && echo "WYNIK: wszystkie sprawdzenia przeszły" || { echo "WYNIK: błędów: $failures" >&2; exit 1; }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
