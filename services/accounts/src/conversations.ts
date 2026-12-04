// services/accounts — rozmowy i wiadomości zalogowanego użytkownika: zapis, lista, wyszukiwanie, edycja, eksport.
import { randomUUID } from "node:crypto";
import { zapytaj } from "./db.js";
import type { ExportConversation } from "./exporters.js";
import {
  cleanMessageText,
  cleanSources,
  cleanTitle,
  likePattern,
  titleFromMessage,
  type MessageRole,
  type Page,
  type SourceInput,
} from "./validation.js";

export interface ConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  pinned: boolean;
  archived: boolean;
  messageCount: number;
  preview: string;
  mode: "text" | "voice";
}

export interface MessageRecord {
  id: string;
  role: MessageRole;
  text: string;
  sources: SourceInput[];
  createdAt: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: MessageRecord[];
}

interface ConversationRow {
  id: string;
  tytul: string;
  utworzono: string;
  zmieniono: string;
  przypieta: boolean;
  zarchiwizowana: boolean;
  liczba_wiadomosci: number;
  podglad: string;
  tryb: "tekst" | "glos";
}

const ISO = `"YYYY-MM-DD"T"HH24:MI:SS.MS"Z"`;
const CONVERSATION_COLUMNS = `r.id, r.tytul, r.przypieta, r.zarchiwizowana, r.liczba_wiadomosci, r.podglad, r.tryb,
  to_char(r.utworzono at time zone 'UTC', '${ISO}') as utworzono,
  to_char(r.zmieniono at time zone 'UTC', '${ISO}') as zmieniono`;

function toSummary(row: ConversationRow): ConversationSummary {
  return {
    id: row.id,
    title: row.tytul,
    createdAt: row.utworzono,
    updatedAt: row.zmieniono,
    pinned: row.przypieta,
    archived: row.zarchiwizowana,
    messageCount: row.liczba_wiadomosci,
    preview: row.podglad,
    mode: row.tryb === "glos" ? "voice" : "text",
  };
}

export interface CreateConversationInput {
  title?: string | undefined;
  mode?: "text" | "voice" | undefined;
}

export async function createConversation(
  accountId: string,
  input: CreateConversationInput = {},
): Promise<ConversationSummary> {
  const result = await zapytaj<ConversationRow>(
    `insert into rozmowy (id, konto_id, tytul, tryb)
     values ($1, $2, $3, $4)
     returning id, tytul, przypieta, zarchiwizowana, liczba_wiadomosci, podglad, tryb,
       to_char(utworzono at time zone 'UTC', '${ISO}') as utworzono,
       to_char(zmieniono at time zone 'UTC', '${ISO}') as zmieniono`,
    [randomUUID(), accountId, cleanTitle(input.title), input.mode === "voice" ? "glos" : "tekst"],
  );
  return toSummary(result.rows[0]!);
}

export interface ListOptions {
  search: string;
  archived: boolean;
  page: Page;
}

export interface ListResult {
  items: ConversationSummary[];
  total: number;
}

export async function listConversations(accountId: string, options: ListOptions): Promise<ListResult> {
  const params: unknown[] = [accountId, options.archived];
  let searchClause = "";
  if (options.search) {
    params.push(likePattern(options.search));
    searchClause = `and (r.tytul ilike $${params.length} escape '\\' or r.podglad ilike $${params.length} escape '\\'
      or exists (select 1 from wiadomosci w where w.rozmowa_id = r.id and w.tresc ilike $${params.length} escape '\\'))`;
  }
  const totalResult = await zapytaj<{ count: string }>(
    `select count(*) from rozmowy r where r.konto_id = $1 and r.zarchiwizowana = $2 ${searchClause}`,
    params,
  );
  params.push(options.page.limit, options.page.offset);
  const rows = await zapytaj<ConversationRow>(
    `select ${CONVERSATION_COLUMNS}
     from rozmowy r
     where r.konto_id = $1 and r.zarchiwizowana = $2 ${searchClause}
     order by r.przypieta desc, r.zmieniono desc
     limit $${params.length - 1} offset $${params.length}`,
    params,
  );
  return { items: rows.rows.map(toSummary), total: Number(totalResult.rows[0]?.count ?? 0) };
}

export async function getConversationSummary(accountId: string, id: string): Promise<ConversationSummary | null> {
  const result = await zapytaj<ConversationRow>(
    `select ${CONVERSATION_COLUMNS} from rozmowy r where r.id = $1 and r.konto_id = $2`,
    [id, accountId],
  );
  return result.rows[0] ? toSummary(result.rows[0]) : null;
}

interface MessageRow {
  id: string;
  rola: "uzytkownik" | "asystent";
  tresc: string;
  zrodla: SourceInput[] | null;
  utworzono: string;
}

function toMessage(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    role: row.rola === "uzytkownik" ? "user" : "assistant",
    text: row.tresc,
    sources: Array.isArray(row.zrodla) ? row.zrodla : [],
    createdAt: row.utworzono,
  };
}

export async function listMessages(conversationId: string, page?: Page): Promise<MessageRecord[]> {
  const params: unknown[] = [conversationId];
  let paging = "";
  if (page) {
    params.push(page.limit, page.offset);
    paging = `limit $2 offset $3`;
  }
  const result = await zapytaj<MessageRow>(
    `select id, rola, tresc, zrodla, to_char(utworzono at time zone 'UTC', '${ISO}') as utworzono
     from wiadomosci where rozmowa_id = $1 order by utworzono, id ${paging}`,
    params,
  );
  return result.rows.map(toMessage);
}

export async function getConversation(accountId: string, id: string): Promise<ConversationDetail | null> {
  const summary = await getConversationSummary(accountId, id);
  if (!summary) return null;
  return { ...summary, messages: await listMessages(id) };
}

export interface AddMessageInput {
  role: MessageRole;
  text: string;
  sources?: unknown;
}

export async function addMessage(
  accountId: string,
  conversationId: string,
  input: AddMessageInput,
): Promise<MessageRecord | null> {
  const text = cleanMessageText(input.text);
  if (!text) return null;
  const owner = await zapytaj<{ liczba_wiadomosci: number; tytul: string }>(
    "select liczba_wiadomosci, tytul from rozmowy where id = $1 and konto_id = $2",
    [conversationId, accountId],
  );
  const row = owner.rows[0];
  if (!row) return null;
  const sources = input.role === "assistant" ? cleanSources(input.sources) : [];
  const inserted = await zapytaj<MessageRow>(
    `insert into wiadomosci (id, rozmowa_id, rola, tresc, zrodla)
     values ($1, $2, $3, $4, $5)
     returning id, rola, tresc, zrodla, to_char(utworzono at time zone 'UTC', '${ISO}') as utworzono`,
    [
      randomUUID(),
      conversationId,
      input.role === "user" ? "uzytkownik" : "asystent",
      text,
      sources.length > 0 ? JSON.stringify(sources) : null,
    ],
  );
  const firstUserMessage = input.role === "user" && row.liczba_wiadomosci === 0 && row.tytul === "Nowa rozmowa";
  await zapytaj(
    `update rozmowy
     set liczba_wiadomosci = liczba_wiadomosci + 1,
         podglad = left($3, 200),
         zmieniono = now(),
         tytul = case when $4::boolean then $5 else tytul end
     where id = $1 and konto_id = $2`,
    [conversationId, accountId, text.replace(/\s+/g, " "), firstUserMessage, titleFromMessage(text)],
  );
  return toMessage(inserted.rows[0]!);
}

export async function renameConversation(accountId: string, id: string, title: string): Promise<boolean> {
  const result = await zapytaj("update rozmowy set tytul = $3, zmieniono = now() where id = $1 and konto_id = $2", [
    id,
    accountId,
    cleanTitle(title),
  ]);
  return (result.rowCount ?? 0) > 0;
}

export async function setPinned(accountId: string, id: string, pinned: boolean): Promise<boolean> {
  const result = await zapytaj("update rozmowy set przypieta = $3 where id = $1 and konto_id = $2", [
    id,
    accountId,
    pinned,
  ]);
  return (result.rowCount ?? 0) > 0;
}

export async function setArchived(accountId: string, id: string, archived: boolean): Promise<boolean> {
  const result = await zapytaj(
    "update rozmowy set zarchiwizowana = $3, przypieta = case when $3 then false else przypieta end where id = $1 and konto_id = $2",
    [id, accountId, archived],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function deleteConversation(accountId: string, id: string): Promise<boolean> {
  const result = await zapytaj("delete from rozmowy where id = $1 and konto_id = $2", [id, accountId]);
  return (result.rowCount ?? 0) > 0;
}

export async function deleteAllConversations(accountId: string): Promise<number> {
  const result = await zapytaj("delete from rozmowy where konto_id = $1", [accountId]);
  return result.rowCount ?? 0;
}

export interface MessageHit {
  conversationId: string;
  conversationTitle: string;
  messageId: string;
  role: MessageRole;
  text: string;
  createdAt: string;
}

export async function searchMessages(accountId: string, search: string, page: Page): Promise<MessageHit[]> {
  const result = await zapytaj<{
    rozmowa_id: string;
    tytul: string;
    id: string;
    rola: "uzytkownik" | "asystent";
    tresc: string;
    utworzono: string;
  }>(
    `select w.rozmowa_id, r.tytul, w.id, w.rola, left(w.tresc, 300) as tresc,
            to_char(w.utworzono at time zone 'UTC', '${ISO}') as utworzono
     from wiadomosci w join rozmowy r on r.id = w.rozmowa_id
     where r.konto_id = $1 and w.tresc ilike $2 escape '\\'
     order by w.utworzono desc
     limit $3 offset $4`,
    [accountId, likePattern(search), page.limit, page.offset],
  );
  return result.rows.map((row) => ({
    conversationId: row.rozmowa_id,
    conversationTitle: row.tytul,
    messageId: row.id,
    role: row.rola === "uzytkownik" ? "user" : "assistant",
    text: row.tresc,
    createdAt: row.utworzono,
  }));
}

export async function buildExport(accountId: string, id: string): Promise<ExportConversation | null> {
  const detail = await getConversation(accountId, id);
  if (!detail) return null;
  return {
    id: detail.id,
    title: detail.title,
    createdAt: detail.createdAt,
    updatedAt: detail.updatedAt,
    mode: detail.mode,
    messages: detail.messages.map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      sources: m.sources,
      createdAt: m.createdAt,
    })),
  };
}

export async function exportAllConversations(accountId: string): Promise<ExportConversation[]> {
  const list = await zapytaj<{ id: string }>("select id from rozmowy where konto_id = $1 order by utworzono", [
    accountId,
  ]);
  const result: ExportConversation[] = [];
  for (const row of list.rows) {
    const exported = await buildExport(accountId, row.id);
    if (exported) result.push(exported);
  }
  return result;
}
