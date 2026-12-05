// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/account-store.ts
// Responsibility:   Database access for account data: profile, password change, sessions, audit events, usage, feedback and administrator statistics.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// services/accounts — dane konta w bazie: ustawienia, profil, hasło, sesje, dziennik zdarzeń, zużycie, opinie, statystyki administratora.
import { config } from "./config.js";
import { randomUUID } from "node:crypto";
import { hash, verifyPassword } from "./auth.js";
import { ask } from "./db.js";
import {
  DEFAULT_SETTINGS,
  applySettingsPatch,
  changedSettingKeys,
  normalizeSettings,
  type UserSettings,
} from "./settings.js";
import { checkPassword, type PasswordReport } from "./security.js";
import { cleanComment, cleanName, type Page } from "./validation.js";

const ISO = `"YYYY-MM-DD"T"HH24:MI:SS.MS"Z"`;

export type AccountRole = "user" | "admin";

export interface Profile {
  id: string;
  email: string;
  name: string;
  role: AccountRole;
  createdAt: string;
  lastLoginAt: string | null;
}

export async function getProfile(accountId: string): Promise<Profile | null> {
  const result = await ask<{
    id: string;
    email: string;
    name: string;
    role: AccountRole;
    created_at: string;
    last_login_at: string | null;
  }>(
    `select id, email, name, role,
            to_char(created_at at time zone 'UTC', '${ISO}') as created_at,
            to_char(last_login_at at time zone 'UTC', '${ISO}') as last_login_at
     from accounts where id = $1`,
    [accountId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}

export async function updateName(accountId: string, name: string): Promise<string | null> {
  const clean = cleanName(name);
  if (!clean) return null;
  await ask("update accounts set name = $2 where id = $1", [accountId, clean]);
  return clean;
}

export async function touchLogin(accountId: string): Promise<void> {
  await ask("update accounts set last_login_at = now() where id = $1", [accountId]);
}

export type PasswordChangeResult =
  { ok: true } | { ok: false; error: "wrong_password" | "weak_password"; report?: PasswordReport };

export async function changePassword(
  accountId: string,
  current: string,
  next: string,
  keepToken?: string,
): Promise<PasswordChangeResult> {
  const row = await ask<{ password_hash: string; email: string }>(
    "select password_hash, email from accounts where id = $1",
    [accountId],
  );
  const account = row.rows[0];
  if (!account || !(await verifyPassword(current, account.password_hash)))
    return { ok: false, error: "wrong_password" };
  const report = checkPassword(next, account.email);
  if (!report.ok) return { ok: false, error: "weak_password", report };
  await ask("update accounts set password_hash = $2 where id = $1", [accountId, await hash(next)]);
  // po zmianie hasła pozostałe sesje wygasają (bieżąca zostaje)
  await ask("delete from sessions where account_id = $1 and token <> coalesce($2, '')", [accountId, keepToken ?? null]);
  return { ok: true };
}

export async function deleteAccount(accountId: string, password: string): Promise<boolean> {
  const row = await ask<{ password_hash: string }>("select password_hash from accounts where id = $1", [accountId]);
  const account = row.rows[0];
  if (!account || !(await verifyPassword(password, account.password_hash))) return false;
  await ask("delete from accounts where id = $1", [accountId]);
  return true;
}

export interface SessionInfo {
  id: string;
  current: boolean;
  userAgent: string;
  ip: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
}

/** Identyfikator sesji pokazywany klientowi: skrót tokenu (pełny token nigdy nie opuszcza serwera). */
export function sessionPublicId(token: string): string {
  return token.slice(0, 12);
}

export async function listSessions(accountId: string, currentToken: string | undefined): Promise<SessionInfo[]> {
  const result = await ask<{
    token: string;
    agent: string | null;
    ip: string | null;
    created_at: string;
    last_active_at: string;
    expires_at: string;
  }>(
    `select token, user_agent, ip,
            to_char(created_at at time zone 'UTC', '${ISO}') as created_at,
            to_char(last_active_at at time zone 'UTC', '${ISO}') as last_active_at,
            to_char(expires_at at time zone 'UTC', '${ISO}') as expires_at
     from sessions where account_id = $1 and expires_at > now() order by last_active_at desc`,
    [accountId],
  );
  return result.rows.map((row) => ({
    id: sessionPublicId(row.token),
    current: row.token === currentToken,
    userAgent: row.agent ?? "",
    ip: row.ip ?? "",
    createdAt: row.created_at,
    lastActiveAt: row.last_active_at,
    expiresAt: row.expires_at,
  }));
}

export async function revokeSession(
  accountId: string,
  publicId: string,
  currentToken: string | undefined,
): Promise<boolean> {
  if (currentToken && sessionPublicId(currentToken) === publicId) return false;
  const result = await ask("delete from sessions where account_id = $1 and left(token, 12) = $2", [
    accountId,
    publicId,
  ]);
  return (result.rowCount ?? 0) > 0;
}

export async function revokeOtherSessions(accountId: string, currentToken: string | undefined): Promise<number> {
  const result = await ask("delete from sessions where account_id = $1 and token <> coalesce($2, '')", [
    accountId,
    currentToken ?? null,
  ]);
  return result.rowCount ?? 0;
}

export async function annotateSession(
  token: string,
  userAgent: string | undefined,
  ip: string | undefined,
): Promise<void> {
  await ask("update sessions set user_agent = left($2, 200), ip = $3, last_active_at = now() where token = $1", [
    token,
    userAgent ?? "",
    ip ?? "",
  ]);
}

export async function loadSettings(accountId: string): Promise<UserSettings> {
  const result = await ask<{ data: unknown }>("select data from account_settings where account_id = $1", [accountId]);
  return normalizeSettings(result.rows[0]?.data, DEFAULT_SETTINGS);
}

export async function saveSettings(
  accountId: string,
  patch: unknown,
): Promise<{ settings: UserSettings; changed: string[] }> {
  const before = await loadSettings(accountId);
  const after = applySettingsPatch(before, patch);
  await ask(
    `insert into account_settings (account_id, data, updated_at) values ($1, $2::jsonb, now())
     on conflict (account_id) do update set data = excluded.data, updated_at = now()`,
    [accountId, JSON.stringify(after)],
  );
  return { settings: after, changed: changedSettingKeys(before, after) };
}

export async function resetSettings(accountId: string): Promise<UserSettings> {
  await ask("delete from account_settings where account_id = $1", [accountId]);
  return DEFAULT_SETTINGS;
}

export async function logEvent(
  accountId: string | null,
  event: string,
  details: Record<string, unknown> = {},
  ip?: string,
): Promise<void> {
  try {
    await ask("insert into audit_log (account_id, event, details, ip) values ($1, $2, $3::jsonb, $4)", [
      accountId,
      event,
      JSON.stringify(details),
      ip ?? null,
    ]);
  } catch {
    // dziennik nie może przerywać obsługi żądania
  }
}

export interface EventRecord {
  id: number;
  event: string;
  details: Record<string, unknown>;
  ip: string;
  createdAt: string;
}

export async function listEvents(accountId: string, page: Page): Promise<EventRecord[]> {
  const result = await ask<{
    id: string;
    event: string;
    details: Record<string, unknown>;
    ip: string | null;
    created_at: string;
  }>(
    `select id, event, details, ip, to_char(created_at at time zone 'UTC', '${ISO}') as created_at
     from audit_log where account_id = $1 order by created_at desc, id desc limit $2 offset $3`,
    [accountId, page.limit, page.offset],
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    event: row.event,
    details: row.details,
    ip: row.ip ?? "",
    createdAt: row.created_at,
  }));
}

export interface UsageDay {
  day: string;
  messages: number;
  voiceSeconds: number;
  searches: number;
}

export async function addUsage(
  accountId: string,
  delta: { messages?: number; voiceSeconds?: number; searches?: number },
): Promise<void> {
  await ask(
    `insert into daily_usage (account_id, day, messages, voice_seconds, searches)
     values ($1, (now() at time zone 'UTC')::date, $2, $3, $4)
     on conflict (account_id, day) do update
       set messages = daily_usage.messages + excluded.messages,
           voice_seconds = daily_usage.voice_seconds + excluded.voice_seconds,
           searches = daily_usage.searches + excluded.searches`,
    [accountId, delta.messages ?? 0, delta.voiceSeconds ?? 0, delta.searches ?? 0],
  );
}

export async function usageForDays(accountId: string, days: number): Promise<UsageDay[]> {
  const result = await ask<{ day: string; messages: number; voice_seconds: number; searches: number }>(
    `select to_char(day, 'YYYY-MM-DD') as day, messages, voice_seconds, searches
     from daily_usage where account_id = $1 and day > (now() at time zone 'UTC')::date - $2::int order by day`,
    [accountId, Math.min(config.limits.usageMaxDays, Math.max(1, days))],
  );
  return result.rows.map((row) => ({
    day: row.day,
    messages: row.messages,
    voiceSeconds: row.voice_seconds,
    searches: row.searches,
  }));
}

export interface AccountOverview {
  conversations: number;
  messages: number;
  archived: number;
  pinned: number;
  firstConversationAt: string | null;
}

export async function accountOverview(accountId: string): Promise<AccountOverview> {
  const result = await ask<{
    conversations: string;
    messages: string;
    archived: string;
    pinned: string;
    first: string | null;
  }>(
    `select count(*) as conversations,
            coalesce(sum(message_count), 0) as messages,
            count(*) filter (where archived) as archived,
            count(*) filter (where pinned) as pinned,
            to_char(min(created_at) at time zone 'UTC', '${ISO}') as first
     from conversations where account_id = $1`,
    [accountId],
  );
  const row = result.rows[0]!;
  return {
    conversations: Number(row.conversations),
    messages: Number(row.messages),
    archived: Number(row.archived),
    pinned: Number(row.pinned),
    firstConversationAt: row.first,
  };
}

export async function addFeedback(
  accountId: string | null,
  input: { rating: -1 | 0 | 1; comment?: unknown; conversationId?: string | undefined; messageId?: string | undefined },
): Promise<string> {
  const id = randomUUID();
  await ask(
    `insert into feedback (id, account_id, conversation_id, message_id, rating, comment)
     values ($1, $2,
       (select id from conversations where id = $3 and ($2::uuid is null or account_id = $2)),
       (select w.id from messages w join conversations r on r.id = w.conversation_id where w.id = $4 and ($2::uuid is null or r.account_id = $2)),
       $5, $6)`,
    [id, accountId, input.conversationId ?? null, input.messageId ?? null, input.rating, cleanComment(input.comment)],
  );
  return id;
}

export interface AdminOverview {
  accounts: number;
  accountsLast7Days: number;
  activeSessions: number;
  conversations: number;
  messages: number;
  messagesLast24Hours: number;
  feedbackPositive: number;
  feedbackNegative: number;
  blockedAccounts: number;
}

export async function adminOverview(): Promise<AdminOverview> {
  const result = await ask<Record<string, string>>(
    `select
       (select count(*) from accounts) as accounts,
       (select count(*) from accounts where created_at > now() - interval '7 days') as accounts7,
       (select count(*) from sessions where expires_at > now()) as sessions,
       (select count(*) from conversations) as conversations,
       (select count(*) from messages) as messages,
       (select count(*) from messages where created_at > now() - interval '24 hours') as messages24,
       (select count(*) from feedback where rating > 0) as positive,
       (select count(*) from feedback where rating < 0) as negative,
       (select count(*) from accounts where blocked) as blocked`,
  );
  const row = result.rows[0]!;
  return {
    accounts: Number(row.accounts),
    accountsLast7Days: Number(row.accounts7),
    activeSessions: Number(row.sessions),
    conversations: Number(row.conversations),
    messages: Number(row.messages),
    messagesLast24Hours: Number(row.messages24),
    feedbackPositive: Number(row.positive),
    feedbackNegative: Number(row.negative),
    blockedAccounts: Number(row.blocked),
  };
}

export interface AdminAccountRow {
  id: string;
  email: string;
  name: string;
  role: AccountRole;
  blocked: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  conversations: number;
}

export async function adminListAccounts(
  page: Page,
  search: string,
): Promise<{ items: AdminAccountRow[]; total: number }> {
  const like = `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const total = await ask<{ count: string }>(
    "select count(*) from accounts where email ilike $1 escape '\\' or name ilike $1 escape '\\'",
    [like],
  );
  const rows = await ask<{
    id: string;
    email: string;
    name: string;
    role: AccountRole;
    blocked: boolean;
    created_at: string;
    last_login_at: string | null;
    conversations: string;
  }>(
    `select k.id, k.email, k.name, k.role, k.blocked,
            to_char(k.created_at at time zone 'UTC', '${ISO}') as created_at,
            to_char(k.last_login_at at time zone 'UTC', '${ISO}') as last_login_at,
            (select count(*) from conversations r where r.account_id = k.id) as conversations
     from accounts k where k.email ilike $1 escape '\\' or k.name ilike $1 escape '\\'
     order by k.created_at desc limit $2 offset $3`,
    [like, page.limit, page.offset],
  );
  return {
    total: Number(total.rows[0]?.count ?? 0),
    items: rows.rows.map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      blocked: row.blocked,
      createdAt: row.created_at,
      lastLoginAt: row.last_login_at,
      conversations: Number(row.conversations),
    })),
  };
}

export async function adminSetBlocked(accountId: string, blocked: boolean): Promise<boolean> {
  const result = await ask("update accounts set blocked = $2 where id = $1 and role <> 'admin'", [accountId, blocked]);
  if (blocked) await ask("delete from sessions where account_id = $1", [accountId]);
  return (result.rowCount ?? 0) > 0;
}

export interface AdminFeedbackRow {
  id: string;
  rating: number;
  comment: string;
  conversationId: string | null;
  createdAt: string;
}

export async function adminListFeedback(page: Page): Promise<AdminFeedbackRow[]> {
  const result = await ask<{
    id: string;
    rating: number;
    comment: string;
    conversation_id: string | null;
    created_at: string;
  }>(
    `select id, rating, comment, conversation_id, to_char(created_at at time zone 'UTC', '${ISO}') as created_at
     from feedback order by created_at desc limit $1 offset $2`,
    [page.limit, page.offset],
  );
  return result.rows.map((row) => ({
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    conversationId: row.conversation_id,
    createdAt: row.created_at,
  }));
}

/** Czyszczenie przeterminowanych danych: wygasłe sesje, stare próby logowania i wpisy dziennika (po 180 dniach). */
export async function purgeExpired(): Promise<{ sessions: number; attempts: number; events: number }> {
  const sessions = await ask("delete from sessions where expires_at < now()");
  const attempts = await ask("delete from login_attempts where created_at < now() - interval '2 days'");
  const events = await ask("delete from audit_log where created_at < now() - interval '180 days'");
  return { sessions: sessions.rowCount ?? 0, attempts: attempts.rowCount ?? 0, events: events.rowCount ?? 0 };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
