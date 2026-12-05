// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/offline/page.tsx
// Responsibility:   Page served by the service worker when the network is unavailable.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
