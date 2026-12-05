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
