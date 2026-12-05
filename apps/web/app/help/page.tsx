// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/help/page.tsx
// Responsibility:   Renders help: FAQ entries, keyboard shortcuts and the contact address from configuration.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import type * as React from "react";
import { AppShell } from "@/components/app-shell";
import { Card, Kbd, LinkButton, PageHeader } from "@/components/ui";
import type { MessageKey } from "@/lib/i18n/core";
import { SHORTCUTS } from "@/lib/shortcuts";
import { webConfig } from "@/lib/config";
import { useI18n } from "@/state/i18n";

const FAQ: readonly { q: MessageKey; a: MessageKey }[] = [
  { q: "help.faq.q1", a: "help.faq.a1" },
  { q: "help.faq.q2", a: "help.faq.a2" },
  { q: "help.faq.q3", a: "help.faq.a3" },
  { q: "help.faq.q4", a: "help.faq.a4" },
  { q: "help.faq.q5", a: "help.faq.a5" },
  { q: "help.faq.q6", a: "help.faq.a6" },
  { q: "help.faq.q7", a: "help.faq.a7" },
];

export default function HelpPage(): React.JSX.Element {
  const { t } = useI18n();
  return (
    <AppShell>
      <PageHeader title={t("help.title")} subtitle={t("help.subtitle")} />
      <Card>
        {FAQ.map((item) => (
          <details key={item.q} className="nz-faq">
            <summary>{t(item.q)}</summary>
            <p>{t(item.a)}</p>
          </details>
        ))}
      </Card>
      <Card>
        <h2>{t("help.intro.title")}</h2>
        <p>{t("help.intro.text")}</p>
        <LinkButton href="/?intro">{t("help.intro.open")}</LinkButton>
      </Card>
      <Card>
        <h2>{t("help.shortcuts.title")}</h2>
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
      </Card>
      <Card>
        <h2>{t("help.contact")}</h2>
        <p>{t("help.contactText", { email: webConfig.contactEmail })}</p>
      </Card>
    </AppShell>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
