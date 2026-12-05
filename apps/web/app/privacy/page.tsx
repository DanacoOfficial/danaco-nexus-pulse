// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/privacy/page.tsx
// Responsibility:   Renders the privacy policy text through the shared legal page layout.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import type * as React from "react";
import { LegalPage } from "@/components/legal-page";

export default function PrivacyPage(): React.JSX.Element {
  return (
    <LegalPage
      title="privacy.title"
      updated="privacy.updated"
      sections={[
        { title: "privacy.s1.title", text: "privacy.s1.text" },
        { title: "privacy.s2.title", text: "privacy.s2.text" },
        { title: "privacy.s3.title", text: "privacy.s3.text" },
        { title: "privacy.s4.title", text: "privacy.s4.text" },
        { title: "privacy.s5.title", text: "privacy.s5.text" },
        { title: "privacy.s6.title", text: "privacy.s6.text" },
      ]}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
