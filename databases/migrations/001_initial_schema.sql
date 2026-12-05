-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- https://github.com/DanacoOfficial | support@danaco-group.pl
--
-- Module:           databases/migrations/001_initial_schema.sql
-- Responsibility:   Base PostgreSQL schema: accounts, sessions, conversations, messages, settings, feedback, audit log, usage and login attempts.
-- Dependencies:     none
-- Author:           Danaco Official
-- Version:          0.1.0, 2026-12-05
-- License:          see the LICENSE file or https://www.danaco-group.pl
-- Nexus Pulse — schemat bazowy PostgreSQL: konta, sesje, rozmowy, wiadomości, ustawienia, opinie, dziennik zdarzeń, zużycie i próby logowania.
-- Migracja idempotentna (if not exists); stosowana przez tools/danaco-nexus-pulse-db migrate przy aktywacji wydania.

create table if not exists accounts (
    id            uuid primary key,
    email         text not null unique,
    name          text not null,
    password_hash text not null,
    created_at    timestamptz not null default now(),
    role          text not null default 'user' check (role in ('user', 'admin')),
    last_login_at timestamptz,
    blocked       boolean not null default false
);

create table if not exists sessions (
    token          text primary key,
    account_id     uuid not null references accounts (id) on delete cascade,
    expires_at     timestamptz not null,
    created_at     timestamptz not null default now(),
    user_agent     text,
    ip             text,
    last_active_at timestamptz not null default now()
);
create index if not exists sessions_account_idx on sessions (account_id);
create index if not exists sessions_expires_idx on sessions (expires_at);

create table if not exists conversations (
    id            uuid primary key,
    account_id    uuid references accounts (id) on delete cascade,
    title         text not null default 'Nowa rozmowa',
    created_at    timestamptz not null default now(),
    updated_at    timestamptz not null default now(),
    pinned        boolean not null default false,
    archived      boolean not null default false,
    message_count integer not null default 0,
    preview       text not null default '',
    mode          text not null default 'text' check (mode in ('text', 'voice'))
);
create index if not exists conversations_account_idx on conversations (account_id, updated_at desc);
create index if not exists conversations_pinned_idx on conversations (account_id, pinned desc, updated_at desc);

create table if not exists messages (
    id              uuid primary key,
    conversation_id uuid not null references conversations (id) on delete cascade,
    role            text not null check (role in ('user', 'assistant')),
    content         text not null,
    sources         jsonb,
    created_at      timestamptz not null default now()
);
create index if not exists messages_conversation_idx on messages (conversation_id, created_at);

create table if not exists account_settings (
    account_id uuid primary key references accounts (id) on delete cascade,
    data       jsonb not null default '{}'::jsonb,
    updated_at timestamptz not null default now()
);

create table if not exists feedback (
    id              uuid primary key,
    account_id      uuid references accounts (id) on delete set null,
    conversation_id uuid references conversations (id) on delete set null,
    message_id      uuid references messages (id) on delete set null,
    rating          smallint not null check (rating between -1 and 1),
    comment         text not null default '',
    created_at      timestamptz not null default now()
);
create index if not exists feedback_created_idx on feedback (created_at desc);

create table if not exists audit_log (
    id         bigserial primary key,
    account_id uuid references accounts (id) on delete set null,
    event      text not null,
    details    jsonb not null default '{}'::jsonb,
    ip         text,
    created_at timestamptz not null default now()
);
create index if not exists audit_log_account_idx on audit_log (account_id, created_at desc);
create index if not exists audit_log_event_idx on audit_log (event, created_at desc);

create table if not exists daily_usage (
    account_id    uuid not null references accounts (id) on delete cascade,
    day           date not null,
    messages      integer not null default 0,
    voice_seconds integer not null default 0,
    searches      integer not null default 0,
    primary key (account_id, day)
);

create table if not exists login_attempts (
    id          bigserial primary key,
    attempt_key text not null,
    succeeded   boolean not null,
    created_at  timestamptz not null default now()
);
create index if not exists login_attempts_key_idx on login_attempts (attempt_key, created_at desc);

-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- Support: support@danaco-group.pl
