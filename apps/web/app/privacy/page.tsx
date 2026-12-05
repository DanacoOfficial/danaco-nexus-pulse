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
