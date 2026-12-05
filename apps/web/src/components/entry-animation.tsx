// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/components/entry-animation.tsx
// Responsibility:   Full-screen intro animation shown before the conversation screen; honors reduced motion and shortens for returning visitors.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import type * as React from "react";
// Animacja wejścia: kreski znaku wyrastają po kolei wokół rdzenia, rdzeń „zapala się", pojawia się logotyp i hasło,
// potem ekran odsłania wizualizator. Honoruje ograniczony ruch; wariant skrócony dla powracających (sessionStorage).
import { useEffect, useState } from "react";
import { slogan } from "@nexus-pulse/ui";
import { BrandMark } from "./brand-mark";

export function EntryAnimation({ onDone }: { onDone: () => void }): React.JSX.Element {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const returning = typeof sessionStorage !== "undefined" && sessionStorage.getItem("nexus-pulse-entered") === "1";
    const duration = reduced || returning ? 600 : 2800;
    const t1 = setTimeout(() => setLeaving(true), duration);
    const t2 = setTimeout(() => {
      try {
        sessionStorage.setItem("nexus-pulse-entered", "1");
      } catch {
        /* brak sessionStorage nie przerywa wejścia */
      }
      onDone();
    }, duration + 700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onDone]);

  return (
    <div className="pulse-entry" data-leaving={leaving} aria-hidden>
      <BrandMark size={148} animated />
      <div className="pulse-entry-name">
        nexus <b>pulse</b>
      </div>
      <div className="pulse-entry-slogan">{slogan}</div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
