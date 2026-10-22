"use client";
// Hook rozmowy Nexus Ziko: połączenie WebSocket, maszyna stanów po stronie klienta, tryb głosowy i tekstowy,
// odtwarzanie mowy i synchronizacja ust twarzy 3D. Usta są sterowane wizemami z tekstu zawsze: z dźwiękiem czas daje
// długość odtwarzanego fragmentu (glos.fragment niesie tekst zdania), bez dźwięku — tempo tekstowe zdań z
// odpowiedz.fragment. Stan „mowa” trwa do końca odtwarzania (klient zgłasza glos.odtworzono).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Emocja,
  KomunikatKlienta,
  KomunikatSerwera,
  KonfiguracjaKlienta,
  PlecAsystenta,
  StanAsystenta,
  UstawieniaRozmowy,
  ZrodloInternetowe,
} from "@nexus-ziko/contracts";
import { CONTRACT_VERSION } from "@nexus-ziko/contracts";
import { KlientGlosu } from "@nexus-ziko/voice";
import { HarmonogramMowy, type SygnalyTwarzy } from "@nexus-ziko/face";

export interface WiadomoscRozmowy {
  rola: "uzytkownik" | "asystent";
  tresc: string;
  zrodla?: ZrodloInternetowe[];
}

interface StanRozmowy {
  polaczony: boolean;
  /** stan widoczny: serwer, a „mowa” także wtedy, gdy usta mówią z samego tekstu (bez dźwięku) */
  stan: StanAsystenta;
  slucha: boolean;
  transkrypcja: string;
  wiadomosci: WiadomoscRozmowy[];
  funkcje: { glos: boolean; tekst: boolean; wyszukiwanie: boolean };
  poziomUstRef: { current: number };
  /** sygnały dla twarzy czytane co klatkę: harmonogram ust, bramka mowy, głos użytkownika, nowa wiadomość */
  sygnaly: SygnalyTwarzy;
  /** ostatni nastrój rozmowy z serwera (mimika, gesty, kolor oczu) z czasem odbioru */
  emocja: (Emocja & { ts: number }) | null;
  /** komunikat dla użytkownika (błąd serwera, brak mikrofonu) */
  komunikat: string | null;
  /** płeć asystenta (twarz, głos, formy); zapamiętywana w przeglądarce */
  plec: PlecAsystenta;
  /** płeć odczytana z przeglądarki (localStorage) — do tego czasu twarz 3D nie startuje (bez zbędnego awatara domyślnego) */
  plecGotowa: boolean;
  ustawPlec: (plec: PlecAsystenta) => void;
  startSluchania: () => Promise<void>;
  zatrzymajSluchanie: () => void;
  wyslijTekst: (tresc: string) => void;
  przerwij: () => void;
  /** identyfikator rozmowy zapisanej na koncie (po `conversation.saved`) */
  conversationId: string | null;
  /** zaczyna nową rozmowę (czyści widok i historię sesji po stronie serwera) */
  nowaRozmowa: () => void;
}

export interface OpcjeRozmowy {
  /** czekaj z połączeniem do czasu wczytania ustawień konta */
  ready?: boolean;
  settings?: UstawieniaRozmowy;
  conversationId?: string | null;
  mode?: "glos" | "tekst";
  gender?: PlecAsystenta | undefined;
}

const API_BASE = process.env.NEXUS_ZIKO_PUBLIC_API_URL ?? "";
const DOMYSLNA_PLEC: PlecAsystenta = process.env.NEXT_PUBLIC_NEXUS_ZIKO_DEFAULT_GENDER === "k" ? "k" : "m";
const KLUCZ_PLCI = "nexus-ziko-plec";
/** jak długo czekać na dźwięk zdania, zanim usta zaczną mówić z samego tekstu */
const CZEKAJ_NA_DZWIEK_MS = 1500;
/** podział odpowiedzi na zdania — ten sam co po stronie serwera (services/api/src/providers/tts.ts) */
const ROZDZIELACZ_ZDAN = /(?<=[.!?…])\s+|\n+/;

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

/** Stan bieżącej tury odpowiedzi (źródło czasu ust i koniec mowy). */
interface Tura {
  /** niedokończone zdanie z odpowiedz.fragment */
  bufor: string;
  /** przyszedł dźwięk mowy w tej turze (usta idą za dźwiękiem) */
  glos: boolean;
  /** usta idą za tekstem (dźwięku brak albo nie przyszedł na czas) */
  tekstowo: boolean;
  /** zdania czekające na dźwięk */
  oczekujace: string[];
  /** serwer zakończył odpowiedź (wszystkie glos.fragment wysłane) */
  koniec: boolean;
  /** glos.odtworzono już wysłane */
  zgloszono: boolean;
}

const nowaTura = (): Tura => ({ bufor: "", glos: false, tekstowo: false, oczekujace: [], koniec: false, zgloszono: false });

export function useRozmowa(options: OpcjeRozmowy = {}): StanRozmowy {
  const ready = options.ready ?? true;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [polaczony, setPolaczony] = useState(false);
  const [stan, setStan] = useState<StanAsystenta>("bezczynny");
  const [slucha, setSlucha] = useState(false);
  const [transkrypcja, setTranskrypcja] = useState("");
  const [wiadomosci, setWiadomosci] = useState<WiadomoscRozmowy[]>([]);
  const [funkcje, setFunkcje] = useState({ glos: true, tekst: true, wyszukiwanie: true });
  const [plec, setPlecStan] = useState<PlecAsystenta>(DOMYSLNA_PLEC);
  const [plecGotowa, setPlecGotowa] = useState(false);
  const [emocja, setEmocja] = useState<(Emocja & { ts: number }) | null>(null);
  // komunikat dla użytkownika (błąd serwera, brak mikrofonu); znika przy kolejnej próbie
  const [komunikat, setKomunikat] = useState<string | null>(null);
  // usta mówią z harmonogramu (także bez dźwięku) — etykieta „Mówię…” i podpowiedzi
  const [mowaLokalna, setMowaLokalna] = useState(false);
  const plecRef = useRef<PlecAsystenta>(DOMYSLNA_PLEC);

  const ws = useRef<WebSocket | null>(null);
  const seq = useRef(0);
  const glos = useRef<KlientGlosu | null>(null);
  const poziomUstRef = useRef(0);
  const buforOdpowiedzi = useRef("");
  const ttsDostepny = useRef(true);
  const tura = useRef<Tura>(nowaTura());
  const zegarDzwieku = useRef<number | null>(null);
  const zegarKonca = useRef<number | null>(null);

  const harmonogram = useMemo(() => new HarmonogramMowy(), []);
  const sygnaly = useMemo<SygnalyTwarzy>(
    () => ({
      harmonogram,
      mowiAudio: () => glos.current?.mowi ?? false,
      poziomUzytkownika: () => glos.current?.poziomUzytkownika ?? 0,
      wiadomoscUzytkownikaMs: 0,
    }),
    [harmonogram],
  );

  const wyslij = useCallback(<T extends KomunikatKlienta["typ"]>(typ: T, dane: Extract<KomunikatKlienta, { typ: T }>["dane"]) => {
    const g = ws.current;
    if (!g || g.readyState !== WebSocket.OPEN) return;
    const koperta = { typ, id: crypto.randomUUID(), seq: ++seq.current, ts: Date.now(), dane };
    g.send(JSON.stringify(koperta));
  }, []);

  /** Koniec mowy tury: dźwięk odegrany i usta skończyły — serwer może przejść do „bezczynny”. */
  const sprawdzKoniecMowy = useCallback(() => {
    const t = tura.current;
    const teraz = performance.now();
    if (!harmonogram.aktywny(teraz)) setMowaLokalna(false);
    if (t.glos && t.koniec && !t.zgloszono && !(glos.current?.mowi ?? false) && !harmonogram.aktywny(teraz)) {
      t.zgloszono = true;
      wyslij("glos.odtworzono", {});
    }
  }, [harmonogram, wyslij]);

  /** Po dodaniu zdania do harmonogramu: etykieta mowy i zegar końca ust. */
  const oznaczMowe = useCallback(() => {
    setMowaLokalna(true);
    if (zegarKonca.current) clearTimeout(zegarKonca.current);
    const za = Math.max(0, harmonogram.koniecMs - performance.now()) + 60;
    zegarKonca.current = window.setTimeout(() => {
      zegarKonca.current = null;
      sprawdzKoniecMowy();
    }, za);
  }, [harmonogram, sprawdzKoniecMowy]);

  /** Usta z tekstu: zdanie w tempie tekstowym po poprzednich. */
  const mowTekstem = useCallback(
    (zdanie: string) => {
      harmonogram.dodajTekst(zdanie, performance.now());
      oznaczMowe();
    },
    [harmonogram, oznaczMowe],
  );

  /** Gotowe zdanie odpowiedzi: usta z tekstu od razu, albo poczekaj chwilę na dźwięk (on daje dokładny czas). */
  const zdanieOdpowiedzi = useCallback(
    (zdanie: string) => {
      const t = tura.current;
      if (!zdanie.trim() || t.glos) return; // z dźwiękiem tekst zdania przychodzi w glos.fragment
      const czekacNaDzwiek = ttsDostepny.current && (glos.current?.dzwiekDostepny ?? false);
      if (t.tekstowo || !czekacNaDzwiek) {
        t.tekstowo = true;
        mowTekstem(zdanie);
        return;
      }
      t.oczekujace.push(zdanie);
      zegarDzwieku.current ??= window.setTimeout(() => {
        zegarDzwieku.current = null;
        const tt = tura.current;
        if (tt.glos) return;
        // dźwięk nie przyszedł na czas — usta mówią z tekstu
        tt.tekstowo = true;
        for (const z of tt.oczekujace.splice(0)) mowTekstem(z);
      }, CZEKAJ_NA_DZWIEK_MS);
    },
    [mowTekstem],
  );

  const zacznijTure = useCallback(() => {
    if (zegarDzwieku.current) clearTimeout(zegarDzwieku.current);
    zegarDzwieku.current = null;
    tura.current = nowaTura();
    harmonogram.wyczysc();
    setMowaLokalna(false);
  }, [harmonogram]);

  const petlaUst = useCallback(() => {
    poziomUstRef.current = glos.current?.poziomUst ?? 0;
    requestAnimationFrame(petlaUst);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const klient = new KlientGlosu();
    glos.current = klient;
    klient.naKoniecOdtwarzania = () => sprawdzKoniecMowy();
    const anim = requestAnimationFrame(petlaUst);
    let zamkniete = false;
    plecRef.current = optionsRef.current.gender ?? zapamietanaPlec();
    setPlecStan(plecRef.current);
    setPlecGotowa(true);

    async function polacz(): Promise<void> {
      try {
        const odp = await fetch(`${API_BASE}/api/config`);
        const konfig = (await odp.json()) as KonfiguracjaKlienta;
        setFunkcje(konfig.funkcje);
        // serwer sprzed kontraktu 1.1 nie podaje dostępności TTS — przyjmij funkcję głosu
        ttsDostepny.current = konfig.tts?.dostepny ?? konfig.funkcje.glos;
        const g = new WebSocket(adresWs(konfig.wsPath));
        ws.current = g;
        g.onopen = () => {
          setPolaczony(true);
          const o = optionsRef.current;
          wyslij("sesja.start", {
            tryb: o.mode ?? "glos",
            jezyk: "pl-PL",
            plec: plecRef.current,
            ...(o.conversationId ? { conversationId: o.conversationId } : {}),
            ...(o.settings ? { settings: o.settings } : {}),
          });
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
            sygnaly.wiadomoscUzytkownikaMs = performance.now();
            zacznijTure();
          }
          break;
        case "odpowiedz.fragment": {
          // wartość bufora przechwycona teraz — funkcja aktualizująca wykonuje się później (React grupuje aktualizacje),
          // kiedy bufor może być już wyczyszczony przez odpowiedz.koniec
          buforOdpowiedzi.current += m.dane.tekst;
          const tresc = buforOdpowiedzi.current;
          setWiadomosci((w) => scalOdpowiedz(w, tresc));
          // zdania gotowe do wymówienia (ostatni kawałek może być niedokończony)
          const t = tura.current;
          t.bufor += m.dane.tekst;
          const zdania = t.bufor.split(ROZDZIELACZ_ZDAN);
          t.bufor = zdania.pop() ?? "";
          for (const z of zdania) zdanieOdpowiedzi(z.trim());
          break;
        }
        case "odpowiedz.koniec": {
          const tresc = buforOdpowiedzi.current;
          const zrodla = m.dane.zrodla;
          setWiadomosci((w) => scalOdpowiedz(w, tresc, zrodla));
          buforOdpowiedzi.current = "";
          const t = tura.current;
          zdanieOdpowiedzi(t.bufor.trim());
          t.bufor = "";
          t.koniec = true;
          sprawdzKoniecMowy();
          break;
        }
        case "glos.fragment": {
          const t = tura.current;
          if (!t.glos) {
            // dźwięk przejmuje usta: kolejka tekstowa ustępuje
            t.glos = true;
            if (zegarDzwieku.current) clearTimeout(zegarDzwieku.current);
            zegarDzwieku.current = null;
            t.oczekujace = [];
            if (t.tekstowo) harmonogram.wyczysc();
            t.tekstowo = false;
          }
          const tekst = m.dane.tekst ?? "";
          void klient
            .odtworz(m.dane.audio, (s) => {
              if (tekst) {
                harmonogram.dodaj(tekst, s.startMs, s.czasMs);
                oznaczMowe();
              }
            })
            .then((zagrano) => {
              // przeglądarka nie gra dźwięku (brak gestu) — usta i tak mówią, w tempie tekstowym
              if (!zagrano && tekst && tura.current === t) mowTekstem(tekst);
              sprawdzKoniecMowy();
            });
          break;
        }
        case "conversation.saved":
          setConversationId(m.dane.conversationId);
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
        case "glos.timepoints":
          break;
      }
    }

    void polacz();
    return () => {
      zamkniete = true;
      cancelAnimationFrame(anim);
      if (zegarDzwieku.current) clearTimeout(zegarDzwieku.current);
      if (zegarKonca.current) clearTimeout(zegarKonca.current);
      ws.current?.close();
      klient.zamknij();
    };
  }, [ready, petlaUst, wyslij, harmonogram, sygnaly, zacznijTure, zdanieOdpowiedzi, sprawdzKoniecMowy, oznaczMowe, mowTekstem]);

  const startSluchania = useCallback(async () => {
    if (!glos.current) return;
    // mówienie w trakcie odpowiedzi przerywa mowę asystenta (barge-in)
    glos.current.przerwijOdtwarzanie();
    zacznijTure();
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
  }, [wyslij, zacznijTure]);

  const zatrzymajSluchanie = useCallback(() => {
    glos.current?.zakonczNagrywanie();
    setSlucha(false);
  }, []);

  const wyslijTekst = useCallback(
    (tresc: string) => {
      if (!tresc.trim()) return;
      // gest użytkownika odblokowuje dźwięk przeglądarki (mowa asystenta zagra, usta pójdą za dźwiękiem)
      glos.current?.odblokuj();
      glos.current?.przerwijOdtwarzanie();
      zacznijTure();
      sygnaly.wiadomoscUzytkownikaMs = performance.now();
      setWiadomosci((w) => [...w, { rola: "uzytkownik", tresc }]);
      wyslij("tekst.wiadomosc", { tresc });
    },
    [wyslij, zacznijTure, sygnaly],
  );

  const przerwij = useCallback(() => {
    glos.current?.przerwijOdtwarzanie();
    zacznijTure();
    wyslij("sterowanie.przerwij", {});
    buforOdpowiedzi.current = "";
  }, [wyslij, zacznijTure]);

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
      zacznijTure();
      wyslij("sesja.plec", { plec: nowa });
    },
    [wyslij, zacznijTure],
  );

  const nowaRozmowa = useCallback(() => {
    glos.current?.przerwijOdtwarzanie();
    zacznijTure();
    setWiadomosci([]);
    setTranskrypcja("");
    setConversationId(null);
    const o = optionsRef.current;
    wyslij("sesja.start", { tryb: o.mode ?? "glos", jezyk: "pl-PL", plec: plecRef.current, ...(o.settings ? { settings: o.settings } : {}) });
  }, [wyslij, zacznijTure]);

  // usta mówią z samego tekstu, a serwer już nie jest w „mowie” (brak dźwięku) — dla użytkownika to nadal mowa
  const stanWidoczny: StanAsystenta = mowaLokalna && (stan === "bezczynny" || stan === "myslenie") ? "mowa" : stan;

  return useMemo(
    () => ({
      polaczony,
      stan: stanWidoczny,
      slucha,
      transkrypcja,
      wiadomosci,
      funkcje,
      poziomUstRef,
      sygnaly,
      emocja,
      komunikat,
      plec,
      plecGotowa,
      ustawPlec,
      startSluchania,
      zatrzymajSluchanie,
      wyslijTekst,
      przerwij,
      conversationId,
      nowaRozmowa,
    }),
    [
      polaczony,
      stanWidoczny,
      slucha,
      transkrypcja,
      wiadomosci,
      funkcje,
      sygnaly,
      emocja,
      komunikat,
      plec,
      plecGotowa,
      ustawPlec,
      startSluchania,
      zatrzymajSluchanie,
      wyslijTekst,
      przerwij,
      conversationId,
      nowaRozmowa,
    ],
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
