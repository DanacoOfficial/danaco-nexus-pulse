"use client";
import type * as React from "react";
import { Brand } from "@/components/app-shell";
import { Button, EmptyState } from "@/components/ui";
import { useI18n } from "@/state/i18n";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }): React.JSX.Element {
  const { t } = useI18n();
  return (
    <div className="nz-center-page">
      <Brand />
      <EmptyState
        title={t("error.title")}
        text={t("error.text")}
        action={
          <Button variant="primary" onClick={reset}>
            {t("common.retry")}
          </Button>
        }
      />
    </div>
  );
}
