// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/src/recorder.ts
// Responsibility:   Saves a signed-in user's conversation to the accounts service over HTTP with the session cookie; failures never interrupt the conversation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/api — zapis rozmowy na koncie użytkownika przez usługę kont (HTTP z ciasteczkiem sesji z połączenia WebSocket).
import { config } from "./config.js";

export interface RecordedSource {
  title: string;
  url: string;
  snippet?: string | undefined;
}

export interface StoredMessage {
  role: "user" | "assistant";
  text: string;
}

export interface RecorderOptions {
  cookie: string | undefined;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/** Zapisuje wiadomości rozmowy; brak ciasteczka, wyłączony zapis albo błąd usługi kont nie przerywają rozmowy. */
export class ConversationRecorder {
  private readonly cookie: string | undefined;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private conversationId: string | null = null;
  private enabled = true;
  private creating: Promise<string | null> | null = null;

  constructor(options: RecorderOptions) {
    this.cookie = options.cookie;
    this.baseUrl = (options.baseUrl ?? config.accounts.url).replace(/\/$/, "");
    this.timeoutMs = options.timeoutMs ?? config.accounts.timeoutMs;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  get active(): boolean {
    return this.enabled && Boolean(this.cookie);
  }

  get currentId(): string | null {
    return this.conversationId;
  }

  setEnabled(value: boolean): void {
    this.enabled = value;
  }

  /** Nowa rozmowa: kolejna wiadomość utworzy świeży zapis na koncie. */
  reset(): void {
    this.conversationId = null;
    this.creating = null;
  }

  /** Wznawia zapis do istniejącej rozmowy (po sprawdzeniu, że należy do konta). Zwraca zapisane wiadomości do historii modelu. */
  async resume(conversationId: string, limit = config.accounts.resumeMessages): Promise<StoredMessage[] | null> {
    if (!this.active) return null;
    const response = await this.call("GET", `/api/auth/conversations/${conversationId}`);
    if (!response?.ok) return null;
    const data = (await response.json().catch(() => null)) as {
      conversation?: { messages?: { role: "user" | "assistant"; text: string }[] };
    } | null;
    const messages = data?.conversation?.messages ?? [];
    this.conversationId = conversationId;
    return messages.slice(-limit).map((m) => ({ role: m.role, text: m.text }));
  }

  /** Tworzy rozmowę przy pierwszej wiadomości (jednorazowo, równoległe wywołania czekają na ten sam wynik). */
  async ensure(mode: "text" | "voice"): Promise<string | null> {
    if (!this.active) return null;
    if (this.conversationId) return this.conversationId;
    this.creating ??= this.create(mode).finally(() => {
      this.creating = null;
    });
    return this.creating;
  }

  private async create(mode: "text" | "voice"): Promise<string | null> {
    const response = await this.call("POST", "/api/auth/conversations", { mode });
    if (!response?.ok) return null;
    const data = (await response.json().catch(() => null)) as { conversation?: { id?: string } } | null;
    this.conversationId = data?.conversation?.id ?? null;
    return this.conversationId;
  }

  async record(role: "user" | "assistant", text: string, sources?: RecordedSource[]): Promise<boolean> {
    if (!this.active || !this.conversationId || !text.trim()) return false;
    const response = await this.call("POST", `/api/auth/conversations/${this.conversationId}/messages`, {
      role,
      text,
      sources,
    });
    return Boolean(response?.ok);
  }

  private async call(method: "GET" | "POST", path: string, body?: unknown): Promise<Response | null> {
    const headers: Record<string, string> = { accept: "application/json" };
    if (this.cookie) headers.cookie = this.cookie;
    if (body !== undefined) headers["content-type"] = "application/json";
    try {
      const init: RequestInit = { method, headers, signal: AbortSignal.timeout(this.timeoutMs) };
      if (body !== undefined) init.body = JSON.stringify(body);
      return await this.fetchImpl(`${this.baseUrl}${path}`, init);
    } catch {
      return null;
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
