"use client";
import type * as React from "react";
import { Brand } from "@/components/app-shell";
import { Button, EmptyState } from "@/components/ui";
import { useI18n } from "@/state/i18n";

export default function OfflinePage(): React.JSX.Element {
  const { t } = useI18n();
  return (
    <div className="nz-center-page">
      <Brand />
      <EmptyState
        title={t("offline.title")}
        text={t("offline.text")}
        action={
          <Button variant="primary" onClick={() => window.location.reload()}>
            {t("offline.retry")}
          </Button>
        }
      />
    </div>
  );
}
