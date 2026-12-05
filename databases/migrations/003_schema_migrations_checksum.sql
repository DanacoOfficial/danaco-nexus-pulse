-- Rejestr zastosowanych migracji zapisuje od teraz sumę SHA-256 treści pliku (tools/danaco-nexus-pulse-db migrate).
-- Kolumna jest pusta dla migracji zastosowanych przed tą zmianą; runner uzupełnia ją jednorazowo z wykazu
-- databases/migrations-checksums.tsv, a przy każdym uruchomieniu porównuje sumy zapisane w bazie z plikami.
alter table schema_migrations add column if not exists checksum text;
