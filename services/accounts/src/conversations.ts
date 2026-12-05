// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/conversations.ts
// Responsibility:   Database access for conversations and messages: create, list, search, append, rename, delete and export data.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/accounts — rozmowy i wiadomości zalogowanego użytkownika: zapis, lista, wyszukiwanie, edycja, eksport.
import { config } from "./config.js";
import { randomUUID } from "node:crypto";
import { ask } from "./db.js";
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
  title: string;
  created_at: string;
  updated_at: string;
  pinned: boolean;
  archived: boolean;
  message_count: number;
  preview: string;
  mode: "text" | "voice";
}

const ISO = `"YYYY-MM-DD"T"HH24:MI:SS.MS"Z"`;
const CONVERSATION_COLUMNS = `r.id, r.tytul, r.przypieta, r.zarchiwizowana, r.liczba_wiadomosci, r.podglad, r.tryb,
  to_char(r.utworzono at time zone 'UTC', '${ISO}') as utworzono,
  to_char(r.zmieniono at time zone 'UTC', '${ISO}') as zmieniono`;

function toSummary(row: ConversationRow): ConversationSummary {
  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    pinned: row.pinned,
    archived: row.archived,
    messageCount: row.message_count,
    preview: row.preview,
    mode: row.mode === "voice" ? "voice" : "text",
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
  const result = await ask<ConversationRow>(
    `insert into conversations (id, account_id, title, mode)
     values ($1, $2, $3, $4)
     returning id, title, pinned, archived, message_count, preview, mode,
       to_char(created_at at time zone 'UTC', '${ISO}') as created_at,
       to_char(updated_at at time zone 'UTC', '${ISO}') as updated_at`,
    [randomUUID(), accountId, cleanTitle(input.title), input.mode === "voice" ? "voice" : "text"],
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
    searchClause = `and (r.title ilike $${params.length} escape '\\' or r.preview ilike $${params.length} escape '\\'
      or exists (select 1 from messages w where w.conversation_id = r.id and w.content ilike $${params.length} escape '\\'))`;
  }
  const totalResult = await ask<{ count: string }>(
    `select count(*) from conversations r where r.account_id = $1 and r.archived = $2 ${searchClause}`,
    params,
  );
  params.push(options.page.limit, options.page.offset);
  const rows = await ask<ConversationRow>(
    `select ${CONVERSATION_COLUMNS}
     from conversations r
     where r.account_id = $1 and r.archived = $2 ${searchClause}
     order by r.pinned desc, r.updated_at desc
     limit $${params.length - 1} offset $${params.length}`,
    params,
  );
  return { items: rows.rows.map(toSummary), total: Number(totalResult.rows[0]?.count ?? 0) };
}

export async function getConversationSummary(accountId: string, id: string): Promise<ConversationSummary | null> {
  const result = await ask<ConversationRow>(
    `select ${CONVERSATION_COLUMNS} from conversations r where r.id = $1 and r.account_id = $2`,
    [id, accountId],
  );
  return result.rows[0] ? toSummary(result.rows[0]) : null;
}

interface MessageRow {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: SourceInput[] | null;
  created_at: string;
}

function toMessage(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    role: row.role === "user" ? "user" : "assistant",
    text: row.content,
    sources: Array.isArray(row.sources) ? row.sources : [],
    createdAt: row.created_at,
  };
}

export async function listMessages(conversationId: string, page?: Page): Promise<MessageRecord[]> {
  const params: unknown[] = [conversationId];
  let paging = "";
  if (page) {
    params.push(page.limit, page.offset);
    paging = `limit $2 offset $3`;
  }
  const result = await ask<MessageRow>(
    `select id, role, content, sources, to_char(created_at at time zone 'UTC', '${ISO}') as created_at
     from messages where conversation_id = $1 order by created_at, id ${paging}`,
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
  const owner = await ask<{ message_count: number; title: string }>(
    "select message_count, title from conversations where id = $1 and account_id = $2",
    [conversationId, accountId],
  );
  const row = owner.rows[0];
  if (!row) return null;
  const sources = input.role === "assistant" ? cleanSources(input.sources) : [];
  const inserted = await ask<MessageRow>(
    `insert into messages (id, conversation_id, role, content, sources)
     values ($1, $2, $3, $4, $5)
     returning id, role, content, sources, to_char(created_at at time zone 'UTC', '${ISO}') as created_at`,
    [
      randomUUID(),
      conversationId,
      input.role === "user" ? "user" : "assistant",
      text,
      sources.length > 0 ? JSON.stringify(sources) : null,
    ],
  );
  const firstUserMessage = input.role === "user" && row.message_count === 0 && row.title === "Nowa rozmowa";
  await ask(
    `update conversations
     set message_count = message_count + 1,
         preview = left($3, $6::int),
         updated_at = now(),
         title = case when $4::boolean then $5 else title end
     where id = $1 and account_id = $2`,
    [
      conversationId,
      accountId,
      text.replace(/\s+/g, " "),
      firstUserMessage,
      titleFromMessage(text),
      config.limits.previewLength,
    ],
  );
  return toMessage(inserted.rows[0]!);
}

export async function renameConversation(accountId: string, id: string, title: string): Promise<boolean> {
  const result = await ask(
    "update conversations set title = $3, updated_at = now() where id = $1 and account_id = $2",
    [id, accountId, cleanTitle(title)],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function setPinned(accountId: string, id: string, pinned: boolean): Promise<boolean> {
  const result = await ask("update conversations set pinned = $3 where id = $1 and account_id = $2", [
    id,
    accountId,
    pinned,
  ]);
  return (result.rowCount ?? 0) > 0;
}

export async function setArchived(accountId: string, id: string, archived: boolean): Promise<boolean> {
  const result = await ask(
    "update conversations set archived = $3, pinned = case when $3 then false else pinned end where id = $1 and account_id = $2",
    [id, accountId, archived],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function deleteConversation(accountId: string, id: string): Promise<boolean> {
  const result = await ask("delete from conversations where id = $1 and account_id = $2", [id, accountId]);
  return (result.rowCount ?? 0) > 0;
}

export async function deleteAllConversations(accountId: string): Promise<number> {
  const result = await ask("delete from conversations where account_id = $1", [accountId]);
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
  const result = await ask<{
    conversation_id: string;
    title: string;
    id: string;
    role: "user" | "assistant";
    content: string;
    created_at: string;
  }>(
    `select w.conversation_id, r.title, w.id, w.role, left(w.content, $5::int) as content,
            to_char(w.created_at at time zone 'UTC', '${ISO}') as created_at
     from messages w join conversations r on r.id = w.conversation_id
     where r.account_id = $1 and w.content ilike $2 escape '\\'
     order by w.created_at desc
     limit $3 offset $4`,
    [accountId, likePattern(search), page.limit, page.offset, config.limits.searchExcerptLength],
  );
  return result.rows.map((row) => ({
    conversationId: row.conversation_id,
    conversationTitle: row.title,
    messageId: row.id,
    role: row.role === "user" ? "user" : "assistant",
    text: row.content,
    createdAt: row.created_at,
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
  const list = await ask<{ id: string }>("select id from conversations where account_id = $1 order by created_at", [
    accountId,
  ]);
  const result: ExportConversation[] = [];
  for (const row of list.rows) {
    const exported = await buildExport(accountId, row.id);
    if (exported) result.push(exported);
  }
  return result;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
