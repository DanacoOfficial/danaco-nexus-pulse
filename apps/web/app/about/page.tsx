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
