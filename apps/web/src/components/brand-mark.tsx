// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/components/brand-mark.tsx
// Responsibility:   Draws the Nexus Pulse mark as SVG from fixed geometry, optionally animating its strokes.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import type * as React from "react";
import { useId } from "react";

// Znak Nexus Pulse jako SVG z osobno animowanymi kreskami; geometria wynika ze stałych poniżej.
const PEAKS: ReadonlyArray<readonly [number, number]> = [
  [24, 0.55],
  [78, 1.0],
  [140, 0.45],
  [200, 0.85],
  [262, 0.3],
  [318, 0.7],
];
const SIGMA = 24;
const BARS = 32;

function envelope(deg: number): number {
  let v = 0;
  for (const [angle, amp] of PEAKS) {
    const d = ((deg - angle + 540) % 360) - 180;
    v += amp * Math.exp(-(d * d) / (2 * SIGMA * SIGMA));
  }
  return Math.min(1, v);
}

const GEOMETRY = Array.from({ length: BARS }, (_, i) => {
  const deg = (360 * i) / BARS;
  const th = ((deg - 90) * Math.PI) / 180;
  const length = 3 + 21 * envelope(deg);
  const r0 = 25;
  return {
    x0: 64 + r0 * Math.cos(th),
    y0: 64 + r0 * Math.sin(th),
    x1: 64 + (r0 + length) * Math.cos(th),
    y1: 64 + (r0 + length) * Math.sin(th),
  };
});

export function BrandMark({ size = 96, animated = false }: { size?: number; animated?: boolean }): React.JSX.Element {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      className="pulse-mark"
      data-animated={animated}
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`g${id}`} x1="14" y1="10" x2="116" y2="118" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFB14A" />
          <stop offset="0.32" stopColor="#FF3D5A" />
          <stop offset="1" stopColor="#7B5CFF" />
        </linearGradient>
        <radialGradient id={`d${id}`} cx="0.38" cy="0.34" r="0.8">
          <stop offset="0" stopColor="#FF8A9B" />
          <stop offset="0.55" stopColor="#FF3D5A" />
          <stop offset="1" stopColor="#E0183F" />
        </radialGradient>
      </defs>
      {GEOMETRY.map((b, i) => (
        <path
          key={i}
          className="pulse-mark-bar"
          style={{ animationDelay: `${(i * 28).toString()}ms` }}
          d={`M${b.x0.toFixed(2)} ${b.y0.toFixed(2)}L${b.x1.toFixed(2)} ${b.y1.toFixed(2)}`}
          stroke={`url(#g${id})`}
          strokeWidth="4.4"
          strokeLinecap="round"
        />
      ))}
      <circle className="pulse-mark-dot" cx="64" cy="64" r="14" fill={`url(#d${id})`} />
    </svg>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
