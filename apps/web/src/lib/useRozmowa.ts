"use client";
// Hook rozmowy Nexus Ziko: połączenie WebSocket, maszyna stanów po stronie klienta, tryb głosowy i tekstowy,
// odtwarzanie mowy i pomiar amplitudy do synchronizacji ust twarzy 3D.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Emocja,
  KomunikatKlienta,
  KomunikatSerwera,
  PlecAsystenta,
  StanAsystenta,
  ZrodloInternetowe,
} from "@nexus-ziko/contracts";
import { CONTRACT_VERSION } from "@nexus-ziko/contracts";
import { KlientGlosu } from "@nexus-ziko/voice";

export interface WiadomoscRozmowy {
  rola: "uzytkownik" | "asystent";
  tresc: string;
  zrodla?: ZrodloInternetowe[];
}

interface StanRozmowy {
  polaczony: boolean;
  stan: StanAsystenta;
  slucha: boolean;
  transkrypcja: string;
  wiadomosci: WiadomoscRozmowy[];
  funkcje: { glos: boolean; tekst: boolean; wyszukiwanie: boolean };
  poziomUstRef: { current: number };
  /** ostatni nastrój rozmowy z serwera (mimika, gesty, kolor oczu) z czasem odbioru */
  emocja: (Emocja & { ts: number }) | null;
  /** komunikat dla użytkownika (błąd serwera, brak mikrofonu) */
  komunikat: string | null;
  /** płeć asystenta (twarz, głos, formy); zapamiętywana w przeglądarce */
  plec: PlecAsystenta;
  ustawPlec: (plec: PlecAsystenta) => void;
  startSluchania: () => Promise<void>;
  zatrzymajSluchanie: () => void;
  wyslijTekst: (tresc: string) => void;
  przerwij: () => void;
}

const API_BASE = process.env.NEXUS_ZIKO_PUBLIC_API_URL ?? "";
const DOMYSLNA_PLEC: PlecAsystenta = process.env.NEXT_PUBLIC_NEXUS_ZIKO_DEFAULT_GENDER === "k" ? "k" : "m";
const KLUCZ_PLCI = "nexus-ziko-plec";

function zapamietanaPlec(): PlecAsystenta {
  if (typeof localStorage === "undefined") return DOMYSLNA_PLEC;
  const z = localStorage.getItem(KLUCZ_PLCI);
  return z === "k" || z === "m" ? z : DOMYSLNA_PLEC;
}

function adresWs(wsPath: string): string {
  if (API_BASE) {
    return API_BASE.replace(/^http/, "ws").replace(/\/$/, "") + wsPath;
  }
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${window.location.host}${wsPath}`;
}

export function useRozmowa(): StanRozmowy {
  const [polaczony, setPolaczony] = useState(false);
  const [stan, setStan] = useState<StanAsystenta>("bezczynny");
  const [slucha, setSlucha] = useState(false);
  const [transkrypcja, setTranskrypcja] = useState("");
  const [wiadomosci, setWiadomosci] = useState<WiadomoscRozmowy[]>([]);
  const [funkcje, setFunkcje] = useState({ glos: true, tekst: true, wyszukiwanie: true });
  const [plec, setPlecStan] = useState<PlecAsystenta>(DOMYSLNA_PLEC);
  const [emocja, setEmocja] = useState<(Emocja & { ts: number }) | null>(null);
  // komunikat dla użytkownika (błąd serwera, brak mikrofonu); znika przy kolejnej próbie
  const [komunikat, setKomunikat] = useState<string | null>(null);
  const plecRef = useRef<PlecAsystenta>(DOMYSLNA_PLEC);

  const ws = useRef<WebSocket | null>(null);
  const seq = useRef(0);
  const glos = useRef<KlientGlosu | null>(null);
  const poziomUstRef = useRef(0);
  const buforOdpowiedzi = useRef("");

  const wyslij = useCallback(<T extends KomunikatKlienta["typ"]>(typ: T, dane: Extract<KomunikatKlienta, { typ: T }>["dane"]) => {
    const g = ws.current;
    if (!g || g.readyState !== WebSocket.OPEN) return;
    const koperta = { typ, id: crypto.randomUUID(), seq: ++seq.current, ts: Date.now(), dane };
    g.send(JSON.stringify(koperta));
  }, []);

  const petlaUst = useCallback(() => {
    poziomUstRef.current = glos.current?.poziomUst ?? 0;
    requestAnimationFrame(petlaUst);
  }, []);

  useEffect(() => {
    glos.current = new KlientGlosu();
    const anim = requestAnimationFrame(petlaUst);
    let zamkniete = false;
    plecRef.current = zapamietanaPlec();
    setPlecStan(plecRef.current);

    async function polacz(): Promise<void> {
      try {
        const odp = await fetch(`${API_BASE}/api/config`);
        const konfig = (await odp.json()) as { wsPath: string; funkcje: typeof funkcje };
        setFunkcje(konfig.funkcje);
        const g = new WebSocket(adresWs(konfig.wsPath));
        ws.current = g;
        g.onopen = () => {
          setPolaczony(true);
          wyslij("sesja.start", { tryb: "glos", jezyk: "pl-PL", plec: plecRef.current });
        };
        g.onclose = () => {
          setPolaczony(false);
          if (!zamkniete) setTimeout(() => void polacz(), 2000);
        };
        g.onmessage = (ev) => obsluzSerwer(JSON.parse(ev.data as string) as KomunikatSerwera);
      } catch {
        if (!zamkniete) setTimeout(() => void polacz(), 2000);
      }
    }

    function obsluzSerwer(m: KomunikatSerwera): void {
      switch (m.typ) {
        case "sesja.gotowa":
          if (m.dane.wersjaKontraktu.split(".")[0] !== CONTRACT_VERSION.split(".")[0]) {
            // niezgodna wersja major — klient i serwer rozjechane
            setStan("bezczynny");
          }
          break;
        case "stan":
          setStan(m.dane.stan);
          break;
        case "transkrypcja":
          setTranskrypcja(m.dane.tekst);
          if (!m.dane.czesciowa) {
            setWiadomosci((w) => [...w, { rola: "uzytkownik", tresc: m.dane.tekst }]);
            setTranskrypcja("");
          }
          break;
        case "odpowiedz.fragment": {
          // wartość bufora przechwycona teraz — funkcja aktualizująca wykonuje się później (React grupuje aktualizacje),
          // kiedy bufor może być już wyczyszczony przez odpowiedz.koniec
          buforOdpowiedzi.current += m.dane.tekst;
          const tresc = buforOdpowiedzi.current;
          setWiadomosci((w) => scalOdpowiedz(w, tresc));
          break;
        }
        case "odpowiedz.koniec": {
          const tresc = buforOdpowiedzi.current;
          const zrodla = m.dane.zrodla;
          setWiadomosci((w) => scalOdpowiedz(w, tresc, zrodla));
          buforOdpowiedzi.current = "";
          break;
        }
        case "glos.fragment":
          void glos.current?.odtworz(m.dane.audio);
          break;
        case "emocja":
          // nastrój neutralny nie kasuje świeżej (< 8 s) wyraźnej reakcji — twarz wygasza ją sama
          setEmocja((p) => (m.dane.intensywnosc === 0 && p && Date.now() - p.ts < 8000 ? p : { ...m.dane, ts: Date.now() }));
          break;
        case "blad":
          buforOdpowiedzi.current = "";
          setStan("bezczynny");
          setKomunikat(m.dane.opis);
          break;
      }
    }

    void polacz();
    return () => {
      zamkniete = true;
      cancelAnimationFrame(anim);
      ws.current?.close();
      glos.current?.zamknij();
    };
  }, [petlaUst, wyslij]);

  const startSluchania = useCallback(async () => {
    if (!glos.current) return;
    // mówienie w trakcie odpowiedzi przerywa mowę asystenta (barge-in)
    glos.current.przerwijOdtwarzanie();
    setSlucha(true);
    setKomunikat(null);
    try {
      await glos.current.nagrywaj({
        naFragment: (audio) => wyslij("glos.fragment", { audio, ostatni: false }),
        naKoniec: () => {
          wyslij("glos.koniec", {});
          setSlucha(false);
        },
      });
    } catch (blad) {
      setSlucha(false);
      const nazwa = (blad as { name?: string }).name;
      setKomunikat(
        nazwa === "NotAllowedError"
          ? "Brak zgody na mikrofon — zezwól na mikrofon w ustawieniach przeglądarki."
          : nazwa === "NotFoundError"
            ? "Nie znaleziono mikrofonu."
            : "Nie udało się włączyć mikrofonu.",
      );
    }
  }, [wyslij]);

  const zatrzymajSluchanie = useCallback(() => {
    glos.current?.zakonczNagrywanie();
    setSlucha(false);
  }, []);

  const wyslijTekst = useCallback(
    (tresc: string) => {
      if (!tresc.trim()) return;
      setWiadomosci((w) => [...w, { rola: "uzytkownik", tresc }]);
      wyslij("tekst.wiadomosc", { tresc });
    },
    [wyslij],
  );

  const przerwij = useCallback(() => {
    glos.current?.przerwijOdtwarzanie();
    wyslij("sterowanie.przerwij", {});
    buforOdpowiedzi.current = "";
  }, [wyslij]);

  const ustawPlec = useCallback(
    (nowa: PlecAsystenta) => {
      plecRef.current = nowa;
      setPlecStan(nowa);
      try {
        localStorage.setItem(KLUCZ_PLCI, nowa);
      } catch {
        /* brak localStorage nie przerywa zmiany */
      }
      glos.current?.przerwijOdtwarzanie();
      wyslij("sesja.plec", { plec: nowa });
    },
    [wyslij],
  );

  return useMemo(
    () => ({
      polaczony,
      stan,
      slucha,
      transkrypcja,
      wiadomosci,
      funkcje,
      poziomUstRef,
      emocja,
      komunikat,
      plec,
      ustawPlec,
      startSluchania,
      zatrzymajSluchanie,
      wyslijTekst,
      przerwij,
    }),
    [polaczony, stan, slucha, transkrypcja, wiadomosci, funkcje, emocja, plec, ustawPlec, startSluchania, zatrzymajSluchanie, wyslijTekst, przerwij],
  );
}

function scalOdpowiedz(
  wiadomosci: WiadomoscRozmowy[],
  tresc: string,
  zrodla?: ZrodloInternetowe[],
): WiadomoscRozmowy[] {
  const ostatnia = wiadomosci[wiadomosci.length - 1];
  if (ostatnia && ostatnia.rola === "asystent") {
    const kopia = wiadomosci.slice(0, -1);
    return [...kopia, { rola: "asystent", tresc, ...(zrodla ? { zrodla } : {}) }];
  }
  return [...wiadomosci, { rola: "asystent", tresc, ...(zrodla ? { zrodla } : {}) }];
}
