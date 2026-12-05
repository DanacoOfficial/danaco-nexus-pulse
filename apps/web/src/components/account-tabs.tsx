// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/components/account-tabs.tsx
// Responsibility:   Tab switcher that shows one account panel at a time and reports account deletion to the page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
