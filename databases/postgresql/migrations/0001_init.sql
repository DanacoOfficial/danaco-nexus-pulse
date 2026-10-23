-- Nexus Pulse — schemat PostgreSQL (konta, sesje, rozmowy, wiadomości).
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
