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
