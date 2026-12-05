// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/exporters.ts
// Responsibility:   Converts a stored conversation to Markdown, plain text or JSON for download.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/accounts — eksport rozmowy do JSON, Markdown i zwykłego tekstu (czysta logika, testowana jednostkowo).

export interface ExportSource {
  title: string;
  url: string;
  snippet?: string;
}

export interface ExportMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  sources: ExportSource[];
  createdAt: string;
}

export interface ExportConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  mode: "text" | "voice";
  messages: ExportMessage[];
}

export type ExportFormat = "json" | "markdown" | "text";

export const EXPORT_FORMATS: readonly ExportFormat[] = ["json", "markdown", "text"];

const ROLE_LABEL: Record<ExportMessage["role"], string> = { user: "Ty", assistant: "Nexus" };

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
}

function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_{}[\]<>#])/g, "\\$1");
}

export function toMarkdown(conversation: ExportConversation): string {
  const lines: string[] = [
    `# ${escapeMarkdown(conversation.title)}`,
    "",
    `*Rozmowa z Nexus Pulse, ${formatDate(conversation.createdAt)}*`,
    "",
  ];
  for (const message of conversation.messages) {
    lines.push(`## ${ROLE_LABEL[message.role]} — ${formatDate(message.createdAt)}`, "", message.text.trim(), "");
    if (message.sources.length > 0) {
      lines.push("Źródła:", "");
      for (const source of message.sources)
        lines.push(`- [${escapeMarkdown(source.title || source.url)}](${source.url})`);
      lines.push("");
    }
  }
  return (
    lines
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trimEnd() + "\n"
  );
}

export function toPlainText(conversation: ExportConversation): string {
  const lines: string[] = [conversation.title, "=".repeat(Math.min(60, Math.max(3, conversation.title.length))), ""];
  for (const message of conversation.messages) {
    lines.push(`[${formatDate(message.createdAt)}] ${ROLE_LABEL[message.role]}:`, message.text.trim(), "");
    for (const source of message.sources) lines.push(`  źródło: ${source.title || source.url} <${source.url}>`);
    if (message.sources.length > 0) lines.push("");
  }
  return (
    lines
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trimEnd() + "\n"
  );
}

export function toJson(conversation: ExportConversation): string {
  return JSON.stringify({ format: "nexus-pulse-conversation", version: 1, ...conversation }, null, 2) + "\n";
}

export interface RenderedExport {
  body: string;
  contentType: string;
  extension: string;
}

export function renderExport(conversation: ExportConversation, format: ExportFormat): RenderedExport {
  switch (format) {
    case "markdown":
      return { body: toMarkdown(conversation), contentType: "text/markdown; charset=utf-8", extension: "md" };
    case "text":
      return { body: toPlainText(conversation), contentType: "text/plain; charset=utf-8", extension: "txt" };
    case "json":
      return { body: toJson(conversation), contentType: "application/json; charset=utf-8", extension: "json" };
  }
}

/** Bezpieczna nazwa pliku z tytułu rozmowy: małe litery, bez znaków specjalnych, polskie litery zamienione, do 60 znaków. */
export function exportFileName(title: string, extension: string): string {
  const map: Record<string, string> = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };
  const base = title
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (c) => map[c] ?? c)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "conversation"}.${extension}`;
}

export function isExportFormat(value: unknown): value is ExportFormat {
  return typeof value === "string" && (EXPORT_FORMATS as readonly string[]).includes(value);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
