// services/accounts — dane konta w bazie: ustawienia, profil, hasło, sesje, dziennik zdarzeń, zużycie, opinie, statystyki administratora.
import { randomUUID } from "node:crypto";
import { sprawdzHaslo, zahaszuj } from "./auth.js";
import { zapytaj } from "./db.js";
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
  const result = await zapytaj<{
    id: string;
    email: string;
    nazwa: string;
    rola: AccountRole;
    utworzono: string;
    ostatnie_logowanie: string | null;
  }>(
    `select id, email, nazwa, rola,
            to_char(utworzono at time zone 'UTC', '${ISO}') as utworzono,
            to_char(ostatnie_logowanie at time zone 'UTC', '${ISO}') as ostatnie_logowanie
     from konta where id = $1`,
    [accountId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.nazwa,
    role: row.rola,
    createdAt: row.utworzono,
    lastLoginAt: row.ostatnie_logowanie,
  };
}

export async function updateName(accountId: string, name: string): Promise<string | null> {
  const clean = cleanName(name);
  if (!clean) return null;
  await zapytaj("update konta set nazwa = $2 where id = $1", [accountId, clean]);
  return clean;
}

export async function touchLogin(accountId: string): Promise<void> {
  await zapytaj("update konta set ostatnie_logowanie = now() where id = $1", [accountId]);
}

export type PasswordChangeResult =
  { ok: true } | { ok: false; error: "wrong_password" | "weak_password"; report?: PasswordReport };

export async function changePassword(
  accountId: string,
  current: string,
  next: string,
  keepToken?: string,
): Promise<PasswordChangeResult> {
  const row = await zapytaj<{ haslo_hash: string; email: string }>(
    "select haslo_hash, email from konta where id = $1",
    [accountId],
  );
  const account = row.rows[0];
  if (!account || !(await sprawdzHaslo(current, account.haslo_hash))) return { ok: false, error: "wrong_password" };
  const report = checkPassword(next, account.email);
  if (!report.ok) return { ok: false, error: "weak_password", report };
  await zapytaj("update konta set haslo_hash = $2 where id = $1", [accountId, await zahaszuj(next)]);
  // po zmianie hasła pozostałe sesje wygasają (bieżąca zostaje)
  await zapytaj("delete from sesje where konto_id = $1 and token <> coalesce($2, '')", [accountId, keepToken ?? null]);
  return { ok: true };
}

export async function deleteAccount(accountId: string, password: string): Promise<boolean> {
  const row = await zapytaj<{ haslo_hash: string }>("select haslo_hash from konta where id = $1", [accountId]);
  const account = row.rows[0];
  if (!account || !(await sprawdzHaslo(password, account.haslo_hash))) return false;
  await zapytaj("delete from konta where id = $1", [accountId]);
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
  const result = await zapytaj<{
    token: string;
    agent: string | null;
    ip: string | null;
    utworzono: string;
    ostatnia_aktywnosc: string;
    wygasa: string;
  }>(
    `select token, agent, ip,
            to_char(utworzono at time zone 'UTC', '${ISO}') as utworzono,
            to_char(ostatnia_aktywnosc at time zone 'UTC', '${ISO}') as ostatnia_aktywnosc,
            to_char(wygasa at time zone 'UTC', '${ISO}') as wygasa
     from sesje where konto_id = $1 and wygasa > now() order by ostatnia_aktywnosc desc`,
    [accountId],
  );
  return result.rows.map((row) => ({
    id: sessionPublicId(row.token),
    current: row.token === currentToken,
    userAgent: row.agent ?? "",
    ip: row.ip ?? "",
    createdAt: row.utworzono,
    lastActiveAt: row.ostatnia_aktywnosc,
    expiresAt: row.wygasa,
  }));
}

export async function revokeSession(
  accountId: string,
  publicId: string,
  currentToken: string | undefined,
): Promise<boolean> {
  if (currentToken && sessionPublicId(currentToken) === publicId) return false;
  const result = await zapytaj("delete from sesje where konto_id = $1 and left(token, 12) = $2", [accountId, publicId]);
  return (result.rowCount ?? 0) > 0;
}

export async function revokeOtherSessions(accountId: string, currentToken: string | undefined): Promise<number> {
  const result = await zapytaj("delete from sesje where konto_id = $1 and token <> coalesce($2, '')", [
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
  await zapytaj("update sesje set agent = left($2, 200), ip = $3, ostatnia_aktywnosc = now() where token = $1", [
    token,
    userAgent ?? "",
    ip ?? "",
  ]);
}

export async function loadSettings(accountId: string): Promise<UserSettings> {
  const result = await zapytaj<{ dane: unknown }>("select dane from ustawienia_kont where konto_id = $1", [accountId]);
  return normalizeSettings(result.rows[0]?.dane, DEFAULT_SETTINGS);
}

export async function saveSettings(
  accountId: string,
  patch: unknown,
): Promise<{ settings: UserSettings; changed: string[] }> {
  const before = await loadSettings(accountId);
  const after = applySettingsPatch(before, patch);
  await zapytaj(
    `insert into ustawienia_kont (konto_id, dane, zmieniono) values ($1, $2::jsonb, now())
     on conflict (konto_id) do update set dane = excluded.dane, zmieniono = now()`,
    [accountId, JSON.stringify(after)],
  );
  return { settings: after, changed: changedSettingKeys(before, after) };
}

export async function resetSettings(accountId: string): Promise<UserSettings> {
  await zapytaj("delete from ustawienia_kont where konto_id = $1", [accountId]);
  return DEFAULT_SETTINGS;
}

export async function logEvent(
  accountId: string | null,
  event: string,
  details: Record<string, unknown> = {},
  ip?: string,
): Promise<void> {
  try {
    await zapytaj("insert into dziennik_zdarzen (konto_id, zdarzenie, szczegoly, ip) values ($1, $2, $3::jsonb, $4)", [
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
  const result = await zapytaj<{
    id: string;
    zdarzenie: string;
    szczegoly: Record<string, unknown>;
    ip: string | null;
    utworzono: string;
  }>(
    `select id, zdarzenie, szczegoly, ip, to_char(utworzono at time zone 'UTC', '${ISO}') as utworzono
     from dziennik_zdarzen where konto_id = $1 order by utworzono desc, id desc limit $2 offset $3`,
    [accountId, page.limit, page.offset],
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    event: row.zdarzenie,
    details: row.szczegoly,
    ip: row.ip ?? "",
    createdAt: row.utworzono,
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
  await zapytaj(
    `insert into zuzycie_dzienne (konto_id, dzien, wiadomosci, sekundy_glosu, wyszukiwania)
     values ($1, (now() at time zone 'UTC')::date, $2, $3, $4)
     on conflict (konto_id, dzien) do update
       set wiadomosci = zuzycie_dzienne.wiadomosci + excluded.wiadomosci,
           sekundy_glosu = zuzycie_dzienne.sekundy_glosu + excluded.sekundy_glosu,
           wyszukiwania = zuzycie_dzienne.wyszukiwania + excluded.wyszukiwania`,
    [accountId, delta.messages ?? 0, delta.voiceSeconds ?? 0, delta.searches ?? 0],
  );
}

export async function usageForDays(accountId: string, days: number): Promise<UsageDay[]> {
  const result = await zapytaj<{ dzien: string; wiadomosci: number; sekundy_glosu: number; wyszukiwania: number }>(
    `select to_char(dzien, 'YYYY-MM-DD') as dzien, wiadomosci, sekundy_glosu, wyszukiwania
     from zuzycie_dzienne where konto_id = $1 and dzien > (now() at time zone 'UTC')::date - $2::int order by dzien`,
    [accountId, Math.min(365, Math.max(1, days))],
  );
  return result.rows.map((row) => ({
    day: row.dzien,
    messages: row.wiadomosci,
    voiceSeconds: row.sekundy_glosu,
    searches: row.wyszukiwania,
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
  const result = await zapytaj<{
    rozmowy: string;
    wiadomosci: string;
    zarchiwizowane: string;
    przypiete: string;
    pierwsza: string | null;
  }>(
    `select count(*) as rozmowy,
            coalesce(sum(liczba_wiadomosci), 0) as wiadomosci,
            count(*) filter (where zarchiwizowana) as zarchiwizowane,
            count(*) filter (where przypieta) as przypiete,
            to_char(min(utworzono) at time zone 'UTC', '${ISO}') as pierwsza
     from rozmowy where konto_id = $1`,
    [accountId],
  );
  const row = result.rows[0]!;
  return {
    conversations: Number(row.rozmowy),
    messages: Number(row.wiadomosci),
    archived: Number(row.zarchiwizowane),
    pinned: Number(row.przypiete),
    firstConversationAt: row.pierwsza,
  };
}

export async function addFeedback(
  accountId: string | null,
  input: { rating: -1 | 0 | 1; comment?: unknown; conversationId?: string | undefined; messageId?: string | undefined },
): Promise<string> {
  const id = randomUUID();
  await zapytaj(
    `insert into opinie (id, konto_id, rozmowa_id, wiadomosc_id, ocena, komentarz)
     values ($1, $2,
       (select id from rozmowy where id = $3 and ($2::uuid is null or konto_id = $2)),
       (select w.id from wiadomosci w join rozmowy r on r.id = w.rozmowa_id where w.id = $4 and ($2::uuid is null or r.konto_id = $2)),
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
  const result = await zapytaj<Record<string, string>>(
    `select
       (select count(*) from konta) as konta,
       (select count(*) from konta where utworzono > now() - interval '7 days') as konta7,
       (select count(*) from sesje where wygasa > now()) as sesje,
       (select count(*) from rozmowy) as rozmowy,
       (select count(*) from wiadomosci) as wiadomosci,
       (select count(*) from wiadomosci where utworzono > now() - interval '24 hours') as wiadomosci24,
       (select count(*) from opinie where ocena > 0) as pozytywne,
       (select count(*) from opinie where ocena < 0) as negatywne,
       (select count(*) from konta where zablokowane) as zablokowane`,
  );
  const row = result.rows[0]!;
  return {
    accounts: Number(row.konta),
    accountsLast7Days: Number(row.konta7),
    activeSessions: Number(row.sesje),
    conversations: Number(row.rozmowy),
    messages: Number(row.wiadomosci),
    messagesLast24Hours: Number(row.wiadomosci24),
    feedbackPositive: Number(row.pozytywne),
    feedbackNegative: Number(row.negatywne),
    blockedAccounts: Number(row.zablokowane),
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
  const total = await zapytaj<{ count: string }>(
    "select count(*) from konta where email ilike $1 escape '\\' or nazwa ilike $1 escape '\\'",
    [like],
  );
  const rows = await zapytaj<{
    id: string;
    email: string;
    nazwa: string;
    rola: AccountRole;
    zablokowane: boolean;
    utworzono: string;
    ostatnie_logowanie: string | null;
    rozmowy: string;
  }>(
    `select k.id, k.email, k.nazwa, k.rola, k.zablokowane,
            to_char(k.utworzono at time zone 'UTC', '${ISO}') as utworzono,
            to_char(k.ostatnie_logowanie at time zone 'UTC', '${ISO}') as ostatnie_logowanie,
            (select count(*) from rozmowy r where r.konto_id = k.id) as rozmowy
     from konta k where k.email ilike $1 escape '\\' or k.nazwa ilike $1 escape '\\'
     order by k.utworzono desc limit $2 offset $3`,
    [like, page.limit, page.offset],
  );
  return {
    total: Number(total.rows[0]?.count ?? 0),
    items: rows.rows.map((row) => ({
      id: row.id,
      email: row.email,
      name: row.nazwa,
      role: row.rola,
      blocked: row.zablokowane,
      createdAt: row.utworzono,
      lastLoginAt: row.ostatnie_logowanie,
      conversations: Number(row.rozmowy),
    })),
  };
}

export async function adminSetBlocked(accountId: string, blocked: boolean): Promise<boolean> {
  const result = await zapytaj("update konta set zablokowane = $2 where id = $1 and rola <> 'admin'", [
    accountId,
    blocked,
  ]);
  if (blocked) await zapytaj("delete from sesje where konto_id = $1", [accountId]);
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
  const result = await zapytaj<{
    id: string;
    ocena: number;
    komentarz: string;
    rozmowa_id: string | null;
    utworzono: string;
  }>(
    `select id, ocena, komentarz, rozmowa_id, to_char(utworzono at time zone 'UTC', '${ISO}') as utworzono
     from opinie order by utworzono desc limit $1 offset $2`,
    [page.limit, page.offset],
  );
  return result.rows.map((row) => ({
    id: row.id,
    rating: row.ocena,
    comment: row.komentarz,
    conversationId: row.rozmowa_id,
    createdAt: row.utworzono,
  }));
}

/** Czyszczenie przeterminowanych danych: wygasłe sesje, stare próby logowania i wpisy dziennika (po 180 dniach). */
export async function purgeExpired(): Promise<{ sessions: number; attempts: number; events: number }> {
  const sessions = await zapytaj("delete from sesje where wygasa < now()");
  const attempts = await zapytaj("delete from proby_logowania where utworzono < now() - interval '2 days'");
  const events = await zapytaj("delete from dziennik_zdarzen where utworzono < now() - interval '180 days'");
  return { sessions: sessions.rowCount ?? 0, attempts: attempts.rowCount ?? 0, events: events.rowCount ?? 0 };
}
