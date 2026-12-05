// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/about/page.tsx
// Responsibility:   Renders the About page: product text and the version read from /api/health.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import type * as React from "react";
import { AppShell } from "@/components/app-shell";
import { Card, LinkButton, PageHeader } from "@/components/ui";
import { useAsync } from "@/lib/use-async";
import { useI18n } from "@/state/i18n";

export default function AboutPage(): React.JSX.Element {
  const { t } = useI18n();
  const health = useAsync(
    (signal) => fetch("/api/health", { signal }).then((r) => r.json() as Promise<{ version?: string }>),
    [],
  );
  return (
    <AppShell>
      <PageHeader title={t("about.title")} />
      <Card className="nz-prose">
        <p>{t("about.text1")}</p>
        <p>{t("about.text2")}</p>
        {health.data?.version && <p className="nz-muted">{t("about.version", { version: health.data.version })}</p>}
        <div className="nz-actions">
          <LinkButton href="/" variant="primary">
            {t("nav.home")}
          </LinkButton>
          <LinkButton href="/help">{t("nav.help")}</LinkButton>
        </div>
      </Card>
    </AppShell>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
