"use client";
import type * as React from "react";
// Ekran główny Nexus Ziko: pełnoekranowa twarz 3D jako jedyny bohater, nad nią cienka powłoka interfejsu
// (marka, stan, przełącznik trybu, mikrofon albo pole tekstowe). Kolor sygnatury świetlnej podąża za stanem rozmowy.
import { useEffect, useMemo, useRef, useState } from "react";
import { GranicaBledu } from "@nexus-ziko/face";
import { stanySwiatla } from "@nexus-ziko/ui";
import type { StanAsystenta } from "@nexus-ziko/contracts";
import { SceneTwarz } from "@/components/SceneTwarz";
import { AnimacjaWejscia } from "@/components/AnimacjaWejscia";
import { useRozmowa } from "@/lib/useRozmowa";

const ETYKIETY: Record<StanAsystenta, string> = {
  bezczynny: "Gotowy",
  nasluch: "Słucham…",
  myslenie: "Myślę…",
  mowa: "Mówię…",
};

const PODPOWIEDZI = ["Nexus, powiedz mi…", "Hej Nexus", "Pytaj o co chcesz."];
// animacja wejścia sterowana flagą DANACO_NEXUS_ZIKO_FEATURE_INTRO_ANIMATION (wpinana w budowę przez next.config)
const INTRO = process.env.NEXT_PUBLIC_NEXUS_ZIKO_INTRO !== "false";

export default function Strona(): React.JSX.Element {
  const r = useRozmowa();
  const [weszlo, setWeszlo] = useState(!INTRO);
  const [tryb, setTryb] = useState<"glos" | "tekst">("glos");
  const [pole, setPole] = useState("");
  const zwoj = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const s = stanySwiatla[r.stan];
    const root = document.documentElement;
    root.style.setProperty("--nexus-state-color", s.kolor);
    root.style.setProperty("--nexus-state-intensity", String(s.intensywnosc));
  }, [r.stan]);

  useEffect(() => {
    zwoj.current?.scrollTo({ top: zwoj.current.scrollHeight, behavior: "smooth" });
  }, [r.wiadomosci]);

  const podpowiedz = useMemo(() => {
    if (r.komunikat && !r.slucha && r.stan === "bezczynny") return r.komunikat;
    if (r.slucha) return "Słucham — mów.";
    if (r.stan === "mowa") return "Dotknij, aby przerwać.";
    if (r.stan === "myslenie") return "Sprawdzam i myślę…";
    return PODPOWIEDZI[0];
  }, [r.slucha, r.stan, r.komunikat]);

  function klikMikrofon(): void {
    if (r.stan === "mowa") {
      r.przerwij();
      return;
    }
    if (r.slucha) r.zatrzymajSluchanie();
    else void r.startSluchania();
  }

  function wyslijPole(): void {
    r.wyslijTekst(pole);
    setPole("");
  }

  return (
    <>
      {/* twarz 3D dopiero po odczycie zapamiętanej płci (inaczej startowała z płcią domyślną i od razu się wymieniała) */}
      {r.plecGotowa && (
        <GranicaBledu nazwa="scenie 3D">
          <SceneTwarz stan={r.stan} plec={r.plec} poziomUstRef={r.poziomUstRef} sygnaly={r.sygnaly} emocja={r.emocja} />
        </GranicaBledu>
      )}
      <div className="nexus-aura" />
      {!weszlo && <AnimacjaWejscia onKoniec={() => setWeszlo(true)} />}

      <div className="nexus-powloka">
        <header className="nexus-gora">
          <div className="nexus-marka">
            <img src="/ikony/sygnet.svg" alt="" width={28} height={28} />
            <span className="nexus-marka-tekst">
              nexus <b>ziko</b>
            </span>
          </div>
          <div className="nexus-gora-prawa">
            <div className="nexus-przelacznik nexus-przelacznik--maly" role="radiogroup" aria-label="Płeć asystenta">
              <button data-aktywny={r.plec === "m"} onClick={() => r.ustawPlec("m")} role="radio" aria-checked={r.plec === "m"}>
                On
              </button>
              <button data-aktywny={r.plec === "k"} onClick={() => r.ustawPlec("k")} role="radio" aria-checked={r.plec === "k"}>
                Ona
              </button>
            </div>
            <span className="nexus-stan-znacznik">
              <i className="nexus-stan-kropka" />
              {r.polaczony ? ETYKIETY[r.stan] : "Łączę…"}
            </span>
            <a className="nexus-konto" href="/konto">
              Konto
            </a>
          </div>
        </header>

        <div />

        <footer className="nexus-dol">
          <div className="nexus-przelacznik" role="tablist" aria-label="Tryb rozmowy">
            {r.funkcje.glos && (
              <button data-aktywny={tryb === "glos"} onClick={() => setTryb("glos")} role="tab">
                Głos
              </button>
            )}
            {r.funkcje.tekst && (
              <button data-aktywny={tryb === "tekst"} onClick={() => setTryb("tekst")} role="tab">
                Tekst
              </button>
            )}
          </div>

          {tryb === "tekst" && r.wiadomosci.length > 0 && (
            <div className="nexus-rozmowa" ref={zwoj}>
              {r.wiadomosci.map((w, i) => (
                <div key={i} className="nexus-bania" data-rola={w.rola}>
                  {w.tresc}
                  {w.zrodla && w.zrodla.length > 0 && (
                    <div className="nexus-zrodla">
                      Źródła:{" "}
                      {w.zrodla.map((z, j) => (
                        <span key={j}>
                          <a href={z.url} target="_blank" rel="noreferrer">
                            {z.tytul || z.url}
                          </a>
                          {j < w.zrodla!.length - 1 ? ", " : ""}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {r.transkrypcja && <div className="nexus-podpowiedz">„{r.transkrypcja}"</div>}

          {tryb === "glos" ? (
            <>
              <button
                className="nexus-mikrofon"
                data-slucha={r.slucha}
                onClick={klikMikrofon}
                aria-label={r.slucha ? "Zatrzymaj słuchanie" : "Mów do Nexusa"}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
                </svg>
              </button>
              <div className="nexus-podpowiedz">{podpowiedz}</div>
            </>
          ) : (
            <div className="nexus-tekst">
              <input
                value={pole}
                onChange={(e) => setPole(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && wyslijPole()}
                placeholder="Napisz do Nexusa…"
                aria-label="Wiadomość tekstowa"
              />
              <button onClick={wyslijPole}>Wyślij</button>
            </div>
          )}
        </footer>
      </div>
    </>
  );
}
