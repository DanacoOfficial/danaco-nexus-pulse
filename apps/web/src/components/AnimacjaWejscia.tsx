"use client";
import type * as React from "react";
// Pełnoekranowa animacja wejścia w stylu rodziny Nexus: znak na kaflu „oddycha", pod nim logotyp i hasło, potem
// odsłonięcie twarzy. Honoruje preferencję ograniczonego ruchu; wariant skrócony dla powracających (sessionStorage).
import { useEffect, useState } from "react";
import { slogan } from "@nexus-ziko/ui";

export function AnimacjaWejscia({ onKoniec }: { onKoniec: () => void }): React.JSX.Element | null {
  const [schodzi, setSchodzi] = useState(false);

  useEffect(() => {
    const ograniczonyRuch =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const powracajacy = typeof sessionStorage !== "undefined" && sessionStorage.getItem("nexus-ziko-wszedl") === "1";
    const czas = ograniczonyRuch || powracajacy ? 600 : 3000;
    const t1 = setTimeout(() => setSchodzi(true), czas);
    const t2 = setTimeout(() => {
      try {
        sessionStorage.setItem("nexus-ziko-wszedl", "1");
      } catch {
        /* brak sessionStorage nie przerywa wejścia */
      }
      onKoniec();
    }, czas + 700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onKoniec]);

  return (
    <div className="nexus-wejscie" data-schodzi={schodzi} aria-hidden>
      <img className="nexus-wejscie-znak" src="/ikony/sygnet.svg" alt="" width={128} height={128} />
      <div className="nexus-wejscie-marka">
        nexus <b>ziko</b>
      </div>
      <div className="nexus-wejscie-slogan">{slogan}</div>
    </div>
  );
}
