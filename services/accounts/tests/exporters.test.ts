// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/tests/exporters.test.ts
// Responsibility:   Tests conversation export to Markdown, text and JSON.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { describe, expect, it } from "vitest";
import {
  exportFileName,
  isExportFormat,
  renderExport,
  toMarkdown,
  toPlainText,
  type ExportConversation,
} from "../src/exporters.js";

const conversation: ExportConversation = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Pogoda w Łodzi",
  createdAt: "2026-10-22T10:00:00.000Z",
  updatedAt: "2026-10-22T10:05:00.000Z",
  mode: "text",
  messages: [
    { id: "m1", role: "user", text: "Jaka jest pogoda?", sources: [], createdAt: "2026-10-22T10:00:00.000Z" },
    {
      id: "m2",
      role: "assistant",
      text: "Dziś 12 stopni, pochmurno.",
      sources: [{ title: "IMGW", url: "https://imgw.pl/pogoda" }],
      createdAt: "2026-10-22T10:00:05.000Z",
    },
  ],
};

describe("toMarkdown", () => {
  it("renders title, roles, dates and sources", () => {
    const text = toMarkdown(conversation);
    expect(text).toContain("# Pogoda w Łodzi");
    expect(text).toContain("## Ty — 2026-10-22 10:00 UTC");
    expect(text).toContain("## Nexus — 2026-10-22 10:00 UTC");
    expect(text).toContain("- [IMGW](https://imgw.pl/pogoda)");
    expect(text.endsWith("\n")).toBe(true);
    expect(text).not.toMatch(/\n{3,}/);
  });

  it("escapes markdown control characters in the title", () => {
    const text = toMarkdown({ ...conversation, title: "# <b>*hack*</b>" });
    expect(text.split("\n")[0]).toBe("# \\# \\<b\\>\\*hack\\*\\</b\\>");
  });
});

describe("toPlainText", () => {
  it("renders a readable transcript with sources", () => {
    const text = toPlainText(conversation);
    expect(text).toContain("Pogoda w Łodzi");
    expect(text).toContain("[2026-10-22 10:00 UTC] Ty:");
    expect(text).toContain("źródło: IMGW <https://imgw.pl/pogoda>");
  });
});

describe("renderExport", () => {
  it("returns content types and extensions for each format", () => {
    expect(renderExport(conversation, "markdown")).toMatchObject({
      extension: "md",
      contentType: "text/markdown; charset=utf-8",
    });
    expect(renderExport(conversation, "text")).toMatchObject({ extension: "txt" });
    const json = renderExport(conversation, "json");
    expect(json.extension).toBe("json");
    expect(JSON.parse(json.body)).toMatchObject({
      format: "nexus-pulse-conversation",
      version: 1,
      title: "Pogoda w Łodzi",
    });
  });
});

describe("exportFileName", () => {
  it("transliterates Polish letters and removes special characters", () => {
    expect(exportFileName("Zażółć gęślą jaźń!", "md")).toBe("zazolc-gesla-jazn.md");
  });

  it("falls back to a default name", () => {
    expect(exportFileName("???", "txt")).toBe("conversation.txt");
  });

  it("limits the length of the base name", () => {
    expect(exportFileName("a".repeat(200), "json").length).toBeLessThanOrEqual(65);
  });
});

describe("isExportFormat", () => {
  it("accepts only known formats", () => {
    expect(isExportFormat("json")).toBe(true);
    expect(isExportFormat("pdf")).toBe(false);
    expect(isExportFormat(undefined)).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
