"use client";
// Pełnoekranowa animacja wejścia: krótka sekwencja „budzenia" asystenta, potem odsłonięcie twarzy. Honoruje
// preferencję ograniczonego ruchu (skraca się do minimum). Wariant skrócony dla powracających (sessionStorage).
import { useEffect, useState } from "react";

export function AnimacjaWejscia({ onKoniec }: { onKoniec: () => void }): JSX.Element | null {
  const [schodzi, setSchodzi] = useState(false);

  useEffect(() => {
    const ograniczonyRuch =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const powracajacy = typeof sessionStorage !== "undefined" && sessionStorage.getItem("nexus-ziko-wszedl") === "1";
    const czas = ograniczonyRuch || powracajacy ? 600 : 3200;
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
      <div className="nexus-wejscie-rdzen" />
      <div className="nexus-wejscie-marka">
        Nexus <b>Ziko</b>
      </div>
      <div className="nexus-wejscie-haslo">budzę się…</div>
    </div>
  );
}
