"use client";
import type * as React from "react";
// Wizualizator głosu: pełnoekranowe płótno WebGL (rdzeń „nagrywania" i pierścienie fali reagujące na widmo głosu).
// Bez WebGL pokazuje animację CSS o tym samym motywie. Dekoracyjny: stan rozmowy podaje tekst obok (aria-live).
import { useEffect, useRef, useState } from "react";
import type { AssistantState } from "@nexus-pulse/contracts";
import { VizRenderer, webglAvailable, type VizState } from "@nexus-pulse/viz";
import type { VoiceSignals } from "@/lib/use-conversation";

const STATE_MAP: Record<AssistantState, VizState> = {
  idle: "idle",
  listening: "listening",
  thinking: "thinking",
  speaking: "speaking",
};

function motionReduced(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.reducedMotion === "true"
  );
}

export function VoiceOrb({ state, signals }: { state: AssistantState; signals: VoiceSignals }): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    if (!webglAvailable()) {
      setFallback(true);
      return;
    }
    let renderer: VizRenderer | null = null;
    try {
      renderer = new VizRenderer(
        element,
        {
          state: () => STATE_MAP[stateRef.current],
          inputLevel: signals.inputLevel,
          outputLevel: signals.outputLevel,
          bands: signals.bands,
        },
        { reducedMotion: motionReduced() },
      );
      renderer.start();
    } catch {
      setFallback(true);
    }
    return () => renderer?.destroy();
  }, [signals]);

  return (
    <div className="pulse-orb" data-state={STATE_MAP[state]} aria-hidden="true">
      {fallback ? (
        <div className="pulse-orb-fallback">
          <i />
          <i />
          <i />
          <b />
        </div>
      ) : (
        <canvas ref={canvas} className="pulse-orb-canvas" />
      )}
    </div>
  );
}
