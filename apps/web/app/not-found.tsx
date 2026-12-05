// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/not-found.tsx
// Responsibility:   Screen shown for unknown routes with a link back to the conversation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
