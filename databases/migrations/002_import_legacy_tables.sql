-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- https://github.com/DanacoOfficial | support@danaco-group.pl
--
-- Module:           databases/migrations/002_import_legacy_tables.sql
-- Responsibility:   Copies data from legacy tables with Polish names into the base schema, compares row counts and drops the old tables.
-- Dependencies:     none
-- Author:           Danaco Official
-- Version:          0.1.0, 2026-12-05
-- License:          see the LICENSE file or https://www.danaco-group.pl
-- Nexus Pulse — jednorazowy import danych z tabel o polskich nazwach (konta, sesje, rozmowy, wiadomosci, ustawienia_kont, opinie, dziennik_zdarzen, zuzycie_dzienne, proby_logowania) do schematu angielskiego.
-- Migracja nie robi nic, gdy tabela konta nie istnieje (baza założona od migracji 001). Po skopiowaniu danych i porównaniu liczby wierszy usuwa stare tabele oraz rejestr migracje.

do $$
declare
    expected bigint;
    actual bigint;
begin
    if to_regclass('public.konta') is null then
        return;
    end if;

    insert into accounts (id, email, name, password_hash, created_at, role, last_login_at, blocked)
        select id, email, nazwa, haslo_hash, utworzono, rola, ostatnie_logowanie, zablokowane from konta
        on conflict (id) do nothing;

    insert into sessions (token, account_id, expires_at, created_at, user_agent, ip, last_active_at)
        select token, konto_id, wygasa, utworzono, agent, ip, ostatnia_aktywnosc from sesje
        on conflict (token) do nothing;

    insert into conversations (id, account_id, title, created_at, updated_at, pinned, archived, message_count, preview, mode)
        select id, konto_id, tytul, utworzono, zmieniono, przypieta, zarchiwizowana, liczba_wiadomosci, podglad,
               case tryb when 'glos' then 'voice' else 'text' end
        from rozmowy
        on conflict (id) do nothing;

    insert into messages (id, conversation_id, role, content, sources, created_at)
        select id, rozmowa_id,
               case rola when 'asystent' then 'assistant' else 'user' end,
               tresc,
               case
                   when zrodla is null then null
                   when jsonb_typeof(zrodla) <> 'array' then zrodla
                   else (
                       select coalesce(jsonb_agg(
                           case when jsonb_typeof(element) = 'object' and element ? 'tytul'
                                then (element - 'tytul') || jsonb_build_object('title', element -> 'tytul')
                                else element end
                           order by position), '[]'::jsonb)
                       from jsonb_array_elements(zrodla) with ordinality as sources_list (element, position)
                   )
               end,
               utworzono
        from wiadomosci
        on conflict (id) do nothing;

    insert into account_settings (account_id, data, updated_at)
        select konto_id, dane, zmieniono from ustawienia_kont
        on conflict (account_id) do nothing;

    insert into feedback (id, account_id, conversation_id, message_id, rating, comment, created_at)
        select id, konto_id, rozmowa_id, wiadomosc_id, ocena, komentarz, utworzono from opinie
        on conflict (id) do nothing;

    insert into audit_log (id, account_id, event, details, ip, created_at)
        select id, konto_id, zdarzenie, szczegoly, ip, utworzono from dziennik_zdarzen
        on conflict (id) do nothing;

    insert into daily_usage (account_id, day, messages, voice_seconds, searches)
        select konto_id, dzien, wiadomosci, sekundy_glosu, wyszukiwania from zuzycie_dzienne
        on conflict (account_id, day) do nothing;

    insert into login_attempts (id, attempt_key, succeeded, created_at)
        select id, klucz, udane, utworzono from proby_logowania
        on conflict (id) do nothing;

    perform setval(pg_get_serial_sequence('audit_log', 'id'), greatest(coalesce((select max(id) from audit_log), 0), 1), (select count(*) > 0 from audit_log));
    perform setval(pg_get_serial_sequence('login_attempts', 'id'), greatest(coalesce((select max(id) from login_attempts), 0), 1), (select count(*) > 0 from login_attempts));

    select (select count(*) from konta) + (select count(*) from sesje) + (select count(*) from rozmowy)
         + (select count(*) from wiadomosci) + (select count(*) from ustawienia_kont) + (select count(*) from opinie)
         + (select count(*) from dziennik_zdarzen) + (select count(*) from zuzycie_dzienne) + (select count(*) from proby_logowania)
      into expected;
    select (select count(*) from accounts) + (select count(*) from sessions) + (select count(*) from conversations)
         + (select count(*) from messages) + (select count(*) from account_settings) + (select count(*) from feedback)
         + (select count(*) from audit_log) + (select count(*) from daily_usage) + (select count(*) from login_attempts)
      into actual;
    if actual <> expected then
        raise exception 'import legacy tables: copied % rows, expected %', actual, expected;
    end if;

    drop table opinie, zuzycie_dzienne, proby_logowania, dziennik_zdarzen, ustawienia_kont, wiadomosci, rozmowy, sesje, konta;
    drop table if exists migracje;
end
$$;

-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- Support: support@danaco-group.pl
