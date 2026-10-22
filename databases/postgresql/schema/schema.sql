-- Nexus Ziko — schemat PostgreSQL (konta, sesje, rozmowy, wiadomości).
-- Dane leżą w environments/<etap>/databases/postgresql projektu; tu tylko definicje. Migracje: ../migrations.

create table if not exists konta (
    id         uuid primary key,
    email      text not null unique,
    nazwa      text not null,
    haslo_hash text not null,
    utworzono  timestamptz not null default now()
);

create table if not exists sesje (
    token     text primary key,
    konto_id  uuid not null references konta (id) on delete cascade,
    wygasa    timestamptz not null,
    utworzono timestamptz not null default now()
);
create index if not exists sesje_konto_idx on sesje (konto_id);
create index if not exists sesje_wygasa_idx on sesje (wygasa);

create table if not exists rozmowy (
    id         uuid primary key,
    konto_id   uuid references konta (id) on delete cascade,
    tytul      text not null default 'Nowa rozmowa',
    utworzono  timestamptz not null default now(),
    zmieniono  timestamptz not null default now()
);
create index if not exists rozmowy_konto_idx on rozmowy (konto_id, zmieniono desc);

create table if not exists wiadomosci (
    id         uuid primary key,
    rozmowa_id uuid not null references rozmowy (id) on delete cascade,
    rola       text not null check (rola in ('uzytkownik', 'asystent')),
    tresc      text not null,
    zrodla     jsonb,
    utworzono  timestamptz not null default now()
);
create index if not exists wiadomosci_rozmowa_idx on wiadomosci (rozmowa_id, utworzono);

-- Stan po migracji 0002_app_features.sql.
alter table konta add column if not exists rola text not null default 'user' check (rola in ('user', 'admin'));
alter table konta add column if not exists ostatnie_logowanie timestamptz;
alter table konta add column if not exists zablokowane boolean not null default false;

alter table sesje add column if not exists agent text;
alter table sesje add column if not exists ip text;
alter table sesje add column if not exists ostatnia_aktywnosc timestamptz not null default now();

alter table rozmowy add column if not exists przypieta boolean not null default false;
alter table rozmowy add column if not exists zarchiwizowana boolean not null default false;
alter table rozmowy add column if not exists liczba_wiadomosci integer not null default 0;
alter table rozmowy add column if not exists podglad text not null default '';
alter table rozmowy add column if not exists plec text check (plec in ('m', 'k'));
alter table rozmowy add column if not exists tryb text not null default 'tekst' check (tryb in ('tekst', 'glos'));
create index if not exists rozmowy_przypieta_idx on rozmowy (konto_id, przypieta desc, zmieniono desc);

create table if not exists ustawienia_kont (
    konto_id   uuid primary key references konta (id) on delete cascade,
    dane       jsonb not null default '{}'::jsonb,
    zmieniono  timestamptz not null default now()
);

create table if not exists opinie (
    id          uuid primary key,
    konto_id    uuid references konta (id) on delete set null,
    rozmowa_id  uuid references rozmowy (id) on delete set null,
    wiadomosc_id uuid references wiadomosci (id) on delete set null,
    ocena       smallint not null check (ocena between -1 and 1),
    komentarz   text not null default '',
    utworzono   timestamptz not null default now()
);
create index if not exists opinie_utworzono_idx on opinie (utworzono desc);

create table if not exists dziennik_zdarzen (
    id         bigserial primary key,
    konto_id   uuid references konta (id) on delete set null,
    zdarzenie  text not null,
    szczegoly  jsonb not null default '{}'::jsonb,
    ip         text,
    utworzono  timestamptz not null default now()
);
create index if not exists dziennik_konto_idx on dziennik_zdarzen (konto_id, utworzono desc);
create index if not exists dziennik_zdarzenie_idx on dziennik_zdarzen (zdarzenie, utworzono desc);

create table if not exists zuzycie_dzienne (
    konto_id    uuid not null references konta (id) on delete cascade,
    dzien       date not null,
    wiadomosci  integer not null default 0,
    sekundy_glosu integer not null default 0,
    wyszukiwania integer not null default 0,
    primary key (konto_id, dzien)
);

create table if not exists proby_logowania (
    id        bigserial primary key,
    klucz     text not null,
    udane     boolean not null,
    utworzono timestamptz not null default now()
);
create index if not exists proby_logowania_idx on proby_logowania (klucz, utworzono desc);
