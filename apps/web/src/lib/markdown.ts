// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/lib/markdown.ts
// Responsibility:   Parses Markdown text into block and inline nodes and checks link safety; input is assistant text, output is a node tree.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "code"; text: string }
  | { type: "link"; href: string; children: Inline[] }
  | { type: "break" };

export type Block =
  | { type: "paragraph"; children: Inline[] }
  | { type: "heading"; level: 1 | 2 | 3; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "code"; language: string; text: string }
  | { type: "quote"; children: Inline[] };

const SAFE_URL = /^https?:\/\/[^\s<>"']+$/i;

export function isSafeUrl(url: string): boolean {
  return SAFE_URL.test(url.trim());
}

interface Match {
  index: number;
  length: number;
  node: Inline;
}

function findNext(text: string): Match | null {
  const candidates: Match[] = [];
  const code = /`([^`\n]+)`/.exec(text);
  if (code) candidates.push({ index: code.index, length: code[0].length, node: { type: "code", text: code[1] ?? "" } });
  const link = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/.exec(text);
  if (link && isSafeUrl(link[2] ?? "")) {
    candidates.push({
      index: link.index,
      length: link[0].length,
      node: { type: "link", href: link[2] ?? "", children: parseInline(link[1] ?? "") },
    });
  }
  const strong = /\*\*([^*\n]+?)\*\*/.exec(text);
  if (strong)
    candidates.push({
      index: strong.index,
      length: strong[0].length,
      node: { type: "strong", children: parseInline(strong[1] ?? "") },
    });
  const em = /(?<![*\w])\*([^*\n]+?)\*(?![*\w])|(?<![_\w])_([^_\n]+?)_(?![_\w])/.exec(text);
  if (em)
    candidates.push({
      index: em.index,
      length: em[0].length,
      node: { type: "em", children: parseInline(em[1] ?? em[2] ?? "") },
    });
  const bare = /https?:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?]/.exec(text);
  if (bare && isSafeUrl(bare[0]))
    candidates.push({
      index: bare.index,
      length: bare[0].length,
      node: { type: "link", href: bare[0], children: [{ type: "text", text: bare[0] }] },
    });
  if (candidates.length === 0) return null;
  return candidates.reduce((best, current) =>
    current.index < best.index || (current.index === best.index && current.length > best.length) ? current : best,
  );
}

export function parseInline(text: string): Inline[] {
  const result: Inline[] = [];
  let rest = text;
  while (rest.length > 0) {
    const match = findNext(rest);
    if (!match) {
      result.push({ type: "text", text: rest });
      break;
    }
    if (match.index > 0) result.push({ type: "text", text: rest.slice(0, match.index) });
    result.push(match.node);
    rest = rest.slice(match.index + match.length);
  }
  return result;
}

function inlineWithBreaks(lines: string[]): Inline[] {
  const result: Inline[] = [];
  lines.forEach((line, index) => {
    if (index > 0) result.push({ type: "break" });
    result.push(...parseInline(line));
  });
  return result;
}

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*\d{1,3}[.)]\s+(.*)$/;
const HEADING = /^(#{1,3})\s+(.*)$/;
const FENCE = /^```\s*([\w+-]*)\s*$/;
const QUOTE = /^>\s?(.*)$/;

/** Prosty, bezpieczny parser markdownu odpowiedzi asystenta obsługuje akapity, nagłówki, listy, cytaty, bloki kodu, wyróżnienia i linki http(s). */
export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = (): void => {
    if (paragraph.length > 0) blocks.push({ type: "paragraph", children: inlineWithBreaks(paragraph) });
    paragraph = [];
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    const fence = FENCE.exec(line);
    if (fence) {
      flush();
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !FENCE.test(lines[i] ?? "")) {
        code.push(lines[i] ?? "");
        i += 1;
      }
      blocks.push({ type: "code", language: fence[1] ?? "", text: code.join("\n") });
      continue;
    }
    if (line.trim() === "") {
      flush();
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      blocks.push({
        type: "heading",
        level: (heading[1]?.length ?? 1) as 1 | 2 | 3,
        children: parseInline(heading[2] ?? ""),
      });
      continue;
    }
    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    if (bullet || numbered) {
      flush();
      const ordered = Boolean(numbered);
      const items: Inline[][] = [];
      let j = i;
      while (j < lines.length) {
        const current = lines[j] ?? "";
        const match = ordered ? NUMBERED.exec(current) : BULLET.exec(current);
        if (!match) break;
        items.push(parseInline(match[1] ?? ""));
        j += 1;
      }
      blocks.push({ type: "list", ordered, items });
      i = j - 1;
      continue;
    }
    const quote = QUOTE.exec(line);
    if (quote) {
      flush();
      blocks.push({ type: "quote", children: parseInline(quote[1] ?? "") });
      continue;
    }
    paragraph.push(line);
  }
  flush();
  return blocks;
}

/** Zwraca tekst bez znaczników (do podglądów, kopiowania i czytania na głos). */
export function stripMarkdown(source: string): string {
  return source
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(^|\s)[*_]([^*_\n]+)[*_]/g, "$1$2")
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
