// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/components/app-shell.tsx
// Responsibility:   Page frame with navigation, user menu, keyboard shortcut dialog and brand header for all pages except the conversation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import type * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ShortcutMatcher, SHORTCUTS } from "@/lib/shortcuts";
import { useAuth } from "@/state/auth";
import { useI18n } from "@/state/i18n";
import { BrandMark } from "./brand-mark";
import { Avatar, Kbd, Menu, MenuItem, Modal } from "./ui";

interface NavItem {
  href: string;
  label: "nav.home" | "nav.conversations" | "nav.settings" | "nav.help";
}

const NAV: readonly NavItem[] = [
  { href: "/", label: "nav.home" },
  { href: "/conversations", label: "nav.conversations" },
  { href: "/settings", label: "nav.settings" },
  { href: "/help", label: "nav.help" },
];

export function Brand(): React.JSX.Element {
  return (
    <a className="nz-brand" href="/" aria-label="Nexus Pulse">
      <BrandMark size={26} />
      <span>
        nexus <b>pulse</b>
      </span>
    </a>
  );
}

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }): React.JSX.Element {
  const { t } = useI18n();
  return (
    <Modal open={open} title={t("help.shortcuts.title")} onClose={onClose}>
      <dl className="nz-shortcuts">
        {SHORTCUTS.map((shortcut) => (
          <div key={shortcut.id}>
            <dt>
              {shortcut.keys.split(" ").map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </dt>
            <dd>{t(shortcut.label)}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}

/** Globalne skróty klawiszowe poza ekranem głównym (ekran główny obsługuje własne, związane z mikrofonem). */
export function useGlobalShortcuts(options: { onHelp: () => void; enabled: boolean }): void {
  const router = useRouter();
  const matcher = useMemo(() => new ShortcutMatcher(), []);
  useEffect(() => {
    if (!options.enabled) return;
    const onKey = (event: KeyboardEvent): void => {
      const id = matcher.match({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        target: event.target as HTMLElement | null,
      });
      if (id === "open-history") router.push("/conversations");
      else if (id === "open-settings") router.push("/settings");
      else if (id === "new-conversation") router.push("/?new=1");
      else if (id === "show-help") options.onHelp();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [matcher, options, router]);
}

export function UserMenu(): React.JSX.Element {
  const { t } = useI18n();
  const { status, user, logout } = useAuth();
  const router = useRouter();
  if (status === "loading") return <span className="nz-user-skeleton" aria-hidden="true" />;
  if (!user) {
    return (
      <a className="nz-button" data-variant="secondary" data-size="sm" href="/account">
        {t("nav.login")}
      </a>
    );
  }
  return (
    <Menu
      ariaLabel={user.name}
      label={
        <>
          <Avatar name={user.name} size={30} />
          <span className="nz-user-name">{user.name}</span>
        </>
      }
    >
      <div className="nz-menu-head">
        <strong>{user.name}</strong>
        <span className="nz-muted">{user.email}</span>
      </div>
      <MenuItem href="/account">{t("nav.account")}</MenuItem>
      <MenuItem href="/conversations">{t("nav.conversations")}</MenuItem>
      <MenuItem href="/settings">{t("nav.settings")}</MenuItem>
      {user.role === "admin" && <MenuItem href="/admin">{t("nav.admin")}</MenuItem>}
      <MenuItem
        danger
        onClick={() => {
          void logout().then(() => router.push("/"));
        }}
      >
        {t("nav.logout")}
      </MenuItem>
    </Menu>
  );
}

export function AppShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }): React.JSX.Element {
  const { t } = useI18n();
  const pathname = usePathname();
  const { settings } = useAuth();
  const [helpOpen, setHelpOpen] = useState(false);
  useGlobalShortcuts({ onHelp: () => setHelpOpen(true), enabled: settings.keyboardShortcuts });

  return (
    <div className="nz-shell">
      <a className="nz-skip" href="#main">
        {t("common.skipToContent")}
      </a>
      <header className="nz-topbar">
        <Brand />
        <nav className="nz-nav" aria-label={t("nav.menu")}>
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={
                (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)) ? "page" : undefined
              }
            >
              {t(item.label)}
            </a>
          ))}
        </nav>
        <div className="nz-mobile-nav">
          <Menu label={<span aria-hidden="true">☰</span>} align="left">
            {NAV.map((item) => (
              <MenuItem key={item.href} href={item.href}>
                {t(item.label)}
              </MenuItem>
            ))}
          </Menu>
        </div>
        <UserMenu />
      </header>
      <main id="main" className="nz-main" data-wide={wide} tabIndex={-1}>
        {children}
      </main>
      <footer className="nz-footer">
        <span>{t("footer.rights")}</span>
        <nav aria-label="footer">
          <a href="/privacy">{t("nav.privacy")}</a>
          <a href="/terms">{t("nav.terms")}</a>
          <a href="/about">{t("nav.about")}</a>
        </nav>
      </footer>
      <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
