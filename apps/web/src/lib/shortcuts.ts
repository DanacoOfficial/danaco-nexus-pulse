// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/lib/shortcuts.ts
// Responsibility:   Keyboard shortcut definitions and matcher for single keys and two-key sequences within the configured time window.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { webConfig } from "./config";
import type { MessageKey } from "./i18n/core";

export interface ShortcutDefinition {
  id: string;
  keys: string;
  label: MessageKey;
}

export const SHORTCUTS: readonly ShortcutDefinition[] = [
  { id: "focus-input", keys: "/", label: "shortcut.focusInput" },
  { id: "toggle-mic", keys: "Space", label: "shortcut.toggleMic" },
  { id: "new-conversation", keys: "N", label: "shortcut.newConversation" },
  { id: "open-history", keys: "G H", label: "shortcut.openHistory" },
  { id: "open-settings", keys: "G S", label: "shortcut.openSettings" },
  { id: "show-help", keys: "?", label: "shortcut.showHelp" },
  { id: "escape", keys: "Esc", label: "shortcut.escape" },
];

export interface KeyEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey?: boolean;
  target?: { tagName?: string; isContentEditable?: boolean } | null;
}

/** Zdarzenia z pól edycji i z klawiszami modyfikującymi nie uruchamiają skrótów jednoklawiszowych. */
export function isTypingTarget(target: KeyEventLike["target"]): boolean {
  if (!target) return false;
  const tag = (target.tagName ?? "").toUpperCase();
  return target.isContentEditable === true || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export type ShortcutId = ShortcutDefinition["id"];

/** Maszyna stanu sekwencji „G + litera” z limitem czasu między klawiszami. */
export class ShortcutMatcher {
  private pendingG: number | null = null;

  constructor(
    private readonly now: () => number = Date.now,
    private readonly sequenceMs = webConfig.ui.shortcutSequenceMs,
  ) {}

  match(event: KeyEventLike): ShortcutId | null {
    if (event.key === "Escape") return "escape";
    if (event.ctrlKey || event.metaKey || event.altKey) return null;
    if (isTypingTarget(event.target)) return null;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const current = this.now();
    if (this.pendingG !== null && current - this.pendingG <= this.sequenceMs) {
      this.pendingG = null;
      if (key === "h") return "open-history";
      if (key === "s") return "open-settings";
    }
    this.pendingG = null;
    switch (key) {
      case "g":
        this.pendingG = current;
        return null;
      case "/":
        return "focus-input";
      case " ":
        return "toggle-mic";
      case "n":
        return "new-conversation";
      case "?":
        return "show-help";
      default:
        return null;
    }
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
