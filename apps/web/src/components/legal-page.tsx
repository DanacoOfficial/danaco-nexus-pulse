// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/components/legal-page.tsx
// Responsibility:   Layout for legal documents: title, update date and sections rendered inside the app shell.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import type * as React from "react";
import type { MessageKey } from "@/lib/i18n/core";
import { useI18n } from "@/state/i18n";
import { AppShell } from "./app-shell";
import { Card, PageHeader } from "./ui";

export function LegalPage({
  title,
  updated,
  sections,
}: {
  title: MessageKey;
  updated: MessageKey;
  sections: readonly { title: MessageKey; text: MessageKey }[];
}): React.JSX.Element {
  const { t } = useI18n();
  return (
    <AppShell>
      <PageHeader title={t(title)} subtitle={t(updated)} />
      <Card className="nz-prose">
        {sections.map((section) => (
          <section key={section.title}>
            <h2>{t(section.title)}</h2>
            <p>{t(section.text)}</p>
          </section>
        ))}
      </Card>
    </AppShell>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
