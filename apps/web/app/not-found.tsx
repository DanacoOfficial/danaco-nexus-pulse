"use client";
import type * as React from "react";
import { Brand } from "@/components/app-shell";
import { EmptyState, LinkButton } from "@/components/ui";
import { useI18n } from "@/state/i18n";

export default function NotFound(): React.JSX.Element {
  const { t } = useI18n();
  return (
    <div className="nz-center-page">
      <Brand />
      <EmptyState
        title={t("notFound.title")}
        text={t("notFound.text")}
        action={
          <LinkButton href="/" variant="primary">
            {t("notFound.home")}
          </LinkButton>
        }
      />
    </div>
  );
}
