// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/terms/page.tsx
// Responsibility:   Renders the terms of service text through the shared legal page layout.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import type * as React from "react";
import { LegalPage } from "@/components/legal-page";

export default function TermsPage(): React.JSX.Element {
  return (
    <LegalPage
      title="terms.title"
      updated="terms.updated"
      sections={[
        { title: "terms.s1.title", text: "terms.s1.text" },
        { title: "terms.s2.title", text: "terms.s2.text" },
        { title: "terms.s3.title", text: "terms.s3.text" },
        { title: "terms.s4.title", text: "terms.s4.text" },
        { title: "terms.s5.title", text: "terms.s5.text" },
      ]}
    />
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
