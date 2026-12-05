"use client";
import type * as React from "react";
import { useState } from "react";
import { useI18n } from "@/state/i18n";
import { DangerPanel, ProfilePanel, SecurityPanel, SessionsPanel, UsagePanel } from "./account-panels";
import { TabPanel, Tabs } from "./ui";

type AccountTab = "profile" | "security" | "sessions" | "usage" | "danger";

export function AccountPanelsTabs({ onDeleted }: { onDeleted: () => void }): React.JSX.Element {
  const { t } = useI18n();
  const [tab, setTab] = useState<AccountTab>("profile");
  return (
    <>
      <Tabs
        label={t("account.title")}
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "profile", label: t("account.tab.profile") },
          { value: "security", label: t("account.tab.security") },
          { value: "sessions", label: t("account.tab.sessions") },
          { value: "usage", label: t("account.tab.usage") },
          { value: "danger", label: t("account.tab.danger") },
        ]}
      />
      <TabPanel id={tab}>
        {tab === "profile" && <ProfilePanel />}
        {tab === "security" && <SecurityPanel />}
        {tab === "sessions" && <SessionsPanel />}
        {tab === "usage" && <UsagePanel />}
        {tab === "danger" && <DangerPanel onDeleted={onDeleted} />}
      </TabPanel>
    </>
  );
}
