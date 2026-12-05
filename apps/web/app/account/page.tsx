"use client";
import type * as React from "react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { AccountPanelsTabs } from "@/components/account-tabs";
import { AuthForm } from "@/components/auth-form";
import { PageHeader, Skeleton } from "@/components/ui";
import { useAuth } from "@/state/auth";
import { useI18n } from "@/state/i18n";

export default function AccountPage(): React.JSX.Element {
  const { t } = useI18n();
  const { status, refresh } = useAuth();
  const router = useRouter();
  const [deleted, setDeleted] = useState(false);

  if (status === "loading") {
    return (
      <AppShell>
        <Skeleton lines={5} />
      </AppShell>
    );
  }

  if (status === "anonymous" || deleted) {
    return (
      <AppShell>
        <div className="nz-auth-wrap">
          <AuthForm onDone={() => router.push("/")} />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHeader title={t("account.title")} subtitle={t("account.subtitle")} />
      <AccountPanelsTabs
        onDeleted={() => {
          setDeleted(true);
          void refresh();
        }}
      />
    </AppShell>
  );
}
