// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/lib/api.ts
// Responsibility:   Typed HTTP client for the accounts API: requests, error mapping, default settings and all endpoint helpers; returns parsed data or ApiError.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { webConfig } from "./config";

export const API_BASE = webConfig.publicAccountsUrl;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly details: Record<string, unknown> = {},
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(code);
    this.name = "ApiError";
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }
}

export interface UserSettings {
  language: "pl" | "en";
  theme: "dark" | "light" | "system";
  speechRate: "slow" | "normal" | "fast";
  defaultMode: "voice" | "text";
  webSearch: boolean;
  saveHistory: boolean;
  introAnimation: boolean;
  reducedMotion: boolean;
  largeText: boolean;
  highContrast: boolean;
  autoPlayVoice: boolean;
  showSources: boolean;
  showTranscript: boolean;
  keyboardShortcuts: boolean;
  silenceMs: number;
  customInstruction: string;
  onboardingDone: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  language: "pl",
  theme: "dark",
  speechRate: "normal",
  defaultMode: "voice",
  webSearch: true,
  saveHistory: true,
  introAnimation: true,
  reducedMotion: false,
  largeText: false,
  highContrast: false,
  autoPlayVoice: true,
  showSources: true,
  showTranscript: true,
  keyboardShortcuts: true,
  silenceMs: webConfig.silence.defaultMs,
  customInstruction: "",
  onboardingDone: false,
};

export interface Profile {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  createdAt: string;
  lastLoginAt: string | null;
}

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

export interface MessageSource {
  title: string;
  url: string;
  snippet?: string;
}

export interface StoredMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  sources: MessageSource[];
  createdAt: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: StoredMessage[];
}

export interface MessageHit {
  conversationId: string;
  conversationTitle: string;
  messageId: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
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

export interface ActivityEvent {
  id: number;
  event: string;
  details: Record<string, unknown>;
  ip: string;
  createdAt: string;
}

export interface UsageDay {
  day: string;
  messages: number;
  voiceSeconds: number;
  searches: number;
}

export interface AccountOverview {
  conversations: number;
  messages: number;
  archived: number;
  pinned: number;
  firstConversationAt: string | null;
}

export interface PasswordReport {
  ok: boolean;
  score: number;
  problems: string[];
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

export interface AdminAccountRow {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  blocked: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  conversations: number;
}

export interface AdminFeedbackRow {
  id: string;
  rating: number;
  comment: string;
  conversationId: string | null;
  createdAt: string;
}

type Query = Record<string, string | number | boolean | undefined>;

function buildQuery(query?: Query): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

export async function request<T>(
  method: string,
  path: string,
  options: { body?: unknown; query?: Query; signal?: AbortSignal } = {},
): Promise<T> {
  const init: RequestInit = { method, credentials: "include", headers: { accept: "application/json" } };
  if (options.signal) init.signal = options.signal;
  if (options.body !== undefined) {
    init.body = JSON.stringify(options.body);
    (init.headers as Record<string, string>)["content-type"] = "application/json";
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}${buildQuery(options.query)}`, init);
  } catch (error) {
    if ((error as { name?: string }).name === "AbortError") throw error;
    throw new ApiError(0, "network_error");
  }
  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }
  if (!response.ok) {
    const retry = response.headers.get("retry-after");
    throw new ApiError(
      response.status,
      typeof data.error === "string" ? data.error : "unknown_error",
      data,
      retry ? Number(retry) || null : null,
    );
  }
  return data as T;
}

export const api = {
  me: (signal?: AbortSignal) =>
    request<{ user: Profile; settings: UserSettings }>("GET", "/api/auth/me", signal ? { signal } : {}),
  login: (email: string, password: string) =>
    request<{ user: { id: string } }>("POST", "/api/auth/login", { body: { email, password: password } }),
  register: (email: string, name: string, password: string) =>
    request<{ user: { id: string } }>("POST", "/api/auth/register", {
      body: { email, name: name, password: password },
    }),
  logout: () => request<{ ok: true }>("POST", "/api/auth/logout"),
  checkPassword: (password: string, email: string) =>
    request<PasswordReport>("POST", "/api/auth/password/check", { body: { password, email } }),
  updateName: (name: string) => request<{ name: string }>("PATCH", "/api/auth/profile", { body: { name } }),
  changePassword: (current: string, next: string) =>
    request<{ ok: true }>("POST", "/api/auth/password", { body: { current, next } }),
  deleteAccount: (password: string) => request<{ ok: true }>("DELETE", "/api/auth/account", { body: { password } }),
  saveSettings: (patch: Partial<UserSettings>) =>
    request<{ settings: UserSettings; changed: string[] }>("PATCH", "/api/auth/settings", { body: patch }),
  resetSettings: () => request<{ settings: UserSettings }>("POST", "/api/auth/settings/reset"),
  sessions: () => request<{ sessions: SessionInfo[] }>("GET", "/api/auth/sessions"),
  revokeSession: (id: string) => request<{ ok: true }>("DELETE", `/api/auth/sessions/${id}`),
  revokeOtherSessions: () => request<{ revoked: number }>("POST", "/api/auth/sessions/revoke-others"),
  activity: (query?: Query) =>
    request<{ events: ActivityEvent[] }>("GET", "/api/auth/activity", query ? { query } : {}),
  usage: (days = webConfig.limits.usageDays) =>
    request<{ days: UsageDay[]; overview: AccountOverview }>("GET", "/api/auth/usage", { query: { days } }),
  sendFeedback: (input: { rating: -1 | 0 | 1; comment?: string; conversationId?: string; messageId?: string }) =>
    request<{ id: string }>("POST", "/api/auth/feedback", { body: input }),
  listConversations: (query: { q?: string; archived?: boolean; limit?: number; offset?: number }) =>
    request<{ items: ConversationSummary[]; total: number }>("GET", "/api/auth/conversations", { query }),
  createConversation: (input: { title?: string; mode?: "text" | "voice" }) =>
    request<{ conversation: ConversationSummary }>("POST", "/api/auth/conversations", { body: input }),
  getConversation: (id: string, signal?: AbortSignal) =>
    request<{ conversation: ConversationDetail }>("GET", `/api/auth/conversations/${id}`, signal ? { signal } : {}),
  updateConversation: (id: string, patch: { title?: string; pinned?: boolean; archived?: boolean }) =>
    request<{ conversation: ConversationSummary }>("PATCH", `/api/auth/conversations/${id}`, { body: patch }),
  deleteConversation: (id: string) => request<{ ok: true }>("DELETE", `/api/auth/conversations/${id}`),
  deleteAllConversations: () =>
    request<{ removed: number }>("DELETE", "/api/auth/conversations", { query: { confirm: "yes" } }),
  searchMessages: (q: string, limit = webConfig.ui.listPageSize) =>
    request<{ hits: MessageHit[] }>("GET", "/api/auth/search", { query: { q, limit } }),
  exportUrl: (id: string, format: "json" | "markdown" | "text") =>
    `${API_BASE}/api/auth/conversations/${id}/export?format=${format}`,
  exportAllUrl: () => `${API_BASE}/api/auth/export`,
  adminOverview: () => request<{ overview: AdminOverview }>("GET", "/api/auth/admin/overview"),
  adminAccounts: (query: { q?: string; limit?: number; offset?: number }) =>
    request<{ items: AdminAccountRow[]; total: number }>("GET", "/api/auth/admin/accounts", { query }),
  adminSetBlocked: (id: string, blocked: boolean) =>
    request<{ ok: true }>("POST", `/api/auth/admin/accounts/${id}/${blocked ? "block" : "unblock"}`),
  adminFeedback: (query: { limit?: number; offset?: number }) =>
    request<{ items: AdminFeedbackRow[] }>("GET", "/api/auth/admin/feedback", { query }),
  adminPurge: () =>
    request<{ removed: { sessions: number; attempts: number; events: number } }>("POST", "/api/auth/admin/purge"),
};

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
