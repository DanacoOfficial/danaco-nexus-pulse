"use client";
// Hook rozmowy: połączenie WebSocket, maszyna stanów po stronie klienta, tryb głosowy i tekstowy oraz odtwarzanie mowy.
// Wizualizator czyta poziomy i pasma widma z obiektu `signals` co klatkę (bez renderowania Reacta).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  KomunikatKlienta,
  KomunikatSerwera,
  KonfiguracjaKlienta,
  StanAsystenta,
  UstawieniaRozmowy,
  ZrodloInternetowe,
} from "@nexus-pulse/contracts";
import { CONTRACT_VERSION } from "@nexus-pulse/contracts";
import { KlientGlosu } from "@nexus-pulse/voice";

export interface ConversationMessage {
  role: "user" | "assistant";
  text: string;
  sources?: ZrodloInternetowe[];
}

export interface VoiceSignals {
  /** poziom głosu użytkownika z mikrofonu (0..1) */
  inputLevel: () => number;
  /** poziom mowy asystenta (0..1) */
  outputLevel: () => number;
  /** pasma widma aktywnego źródła */
  bands: () => ArrayLike<number>;
}

export interface ConversationState {
  connected: boolean;
  state: StanAsystenta;
  listening: boolean;
  transcript: string;
  messages: ConversationMessage[];
  features: { voice: boolean; text: boolean; search: boolean };
  signals: VoiceSignals;
  /** komunikat dla użytkownika (błąd serwera, brak mikrofonu); znika przy kolejnej próbie */
  notice: string | null;
  startListening: () => Promise<void>;
  stopListening: () => void;
  sendText: (text: string) => void;
  interrupt: () => void;
  /** identyfikator rozmowy zapisanej na koncie (po `conversation.saved`) */
  conversationId: string | null;
  /** zaczyna nową rozmowę (czyści widok i historię sesji po stronie serwera) */
  newConversation: () => void;
}

export interface ConversationOptions {
  /** czekaj z połączeniem do czasu wczytania ustawień konta */
  ready?: boolean;
  settings?: UstawieniaRozmowy;
  conversationId?: string | null;
  mode?: "voice" | "text";
}

const API_BASE = process.env.NEXUS_PULSE_PUBLIC_API_URL ?? "";

function socketUrl(wsPath: string): string {
  if (API_BASE) return API_BASE.replace(/^http/, "ws").replace(/\/$/, "") + wsPath;
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${window.location.host}${wsPath}`;
}

/** Stan bieżącej tury odpowiedzi: czy przyszedł dźwięk, czy serwer skończył i czy zgłoszono koniec odtwarzania. */
interface Turn {
  audio: boolean;
  ended: boolean;
  reported: boolean;
}

const newTurn = (): Turn => ({ audio: false, ended: false, reported: false });

function mergeAnswer(
  messages: ConversationMessage[],
  text: string,
  sources?: ZrodloInternetowe[],
): ConversationMessage[] {
  const last = messages[messages.length - 1];
  const entry: ConversationMessage = { role: "assistant", text, ...(sources ? { sources } : {}) };
  if (last && last.role === "assistant") return [...messages.slice(0, -1), entry];
  return [...messages, entry];
}

export function useConversation(options: ConversationOptions = {}): ConversationState {
  const ready = options.ready ?? true;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState<StanAsystenta>("bezczynny");
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [features, setFeatures] = useState({ voice: true, text: true, search: true });
  const [notice, setNotice] = useState<string | null>(null);

  const socket = useRef<WebSocket | null>(null);
  const seq = useRef(0);
  const voice = useRef<KlientGlosu | null>(null);
  const answerBuffer = useRef("");
  const turn = useRef<Turn>(newTurn());

  const signals = useMemo<VoiceSignals>(
    () => ({
      inputLevel: () => voice.current?.poziomUzytkownika ?? 0,
      outputLevel: () => voice.current?.poziomMowy ?? 0,
      bands: () => voice.current?.pasma(16) ?? [],
    }),
    [],
  );

  const send = useCallback(
    <T extends KomunikatKlienta["typ"]>(typ: T, dane: Extract<KomunikatKlienta, { typ: T }>["dane"]) => {
      const ws = socket.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({ typ, id: crypto.randomUUID(), seq: ++seq.current, ts: Date.now(), dane }));
    },
    [],
  );

  /** Koniec mowy tury: dźwięk odegrany do końca — serwer może przejść do „bezczynny”. */
  const checkSpeechEnd = useCallback(() => {
    const t = turn.current;
    if (t.audio && t.ended && !t.reported && !(voice.current?.mowi ?? false)) {
      t.reported = true;
      send("glos.odtworzono", {});
    }
  }, [send]);

  const startTurn = useCallback(() => {
    turn.current = newTurn();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const client = new KlientGlosu();
    voice.current = client;
    client.naKoniecOdtwarzania = () => checkSpeechEnd();
    let closed = false;

    async function connect(): Promise<void> {
      try {
        const response = await fetch(`${API_BASE}/api/config`);
        const config = (await response.json()) as KonfiguracjaKlienta;
        setFeatures({ voice: config.funkcje.glos, text: config.funkcje.tekst, search: config.funkcje.wyszukiwanie });
        const ws = new WebSocket(socketUrl(config.wsPath));
        socket.current = ws;
        ws.onopen = () => {
          setConnected(true);
          const o = optionsRef.current;
          send("sesja.start", {
            tryb: o.mode === "text" ? "tekst" : "glos",
            jezyk: "pl-PL",
            ...(o.conversationId ? { conversationId: o.conversationId } : {}),
            ...(o.settings ? { settings: o.settings } : {}),
          });
        };
        ws.onclose = () => {
          setConnected(false);
          if (!closed) setTimeout(() => void connect(), 2000);
        };
        ws.onmessage = (event) => handle(JSON.parse(event.data as string) as KomunikatSerwera);
      } catch {
        if (!closed) setTimeout(() => void connect(), 2000);
      }
    }

    function handle(m: KomunikatSerwera): void {
      switch (m.typ) {
        case "sesja.gotowa":
          // niezgodna wersja major — klient i serwer rozjechane
          if (m.dane.wersjaKontraktu.split(".")[0] !== CONTRACT_VERSION.split(".")[0]) setState("bezczynny");
          break;
        case "stan":
          setState(m.dane.stan);
          break;
        case "transkrypcja":
          setTranscript(m.dane.tekst);
          if (!m.dane.czesciowa) {
            setMessages((list) => [...list, { role: "user", text: m.dane.tekst }]);
            setTranscript("");
            startTurn();
          }
          break;
        case "odpowiedz.fragment": {
          answerBuffer.current += m.dane.tekst;
          const text = answerBuffer.current;
          setMessages((list) => mergeAnswer(list, text));
          break;
        }
        case "odpowiedz.koniec": {
          const text = answerBuffer.current;
          const sources = m.dane.zrodla;
          setMessages((list) => mergeAnswer(list, text, sources));
          answerBuffer.current = "";
          turn.current.ended = true;
          checkSpeechEnd();
          break;
        }
        case "glos.fragment":
          turn.current.audio = true;
          void client.odtworz(m.dane.audio).then(() => checkSpeechEnd());
          break;
        case "conversation.saved":
          setConversationId(m.dane.conversationId);
          break;
        case "blad":
          answerBuffer.current = "";
          setState("bezczynny");
          setNotice(m.dane.opis);
          break;
      }
    }

    void connect();
    return () => {
      closed = true;
      socket.current?.close();
      client.zamknij();
    };
  }, [ready, send, startTurn, checkSpeechEnd]);

  const startListening = useCallback(async () => {
    if (!voice.current) return;
    // mówienie w trakcie odpowiedzi przerywa mowę asystenta (barge-in)
    voice.current.przerwijOdtwarzanie();
    startTurn();
    setListening(true);
    setNotice(null);
    try {
      await voice.current.nagrywaj({
        naFragment: (audio) => send("glos.fragment", { audio, ostatni: false }),
        naKoniec: () => {
          send("glos.koniec", {});
          setListening(false);
        },
      });
    } catch (error) {
      setListening(false);
      const name = (error as { name?: string }).name;
      setNotice(
        name === "NotAllowedError"
          ? "Brak zgody na mikrofon — zezwól na mikrofon w ustawieniach przeglądarki."
          : name === "NotFoundError"
            ? "Nie znaleziono mikrofonu."
            : "Nie udało się włączyć mikrofonu.",
      );
    }
  }, [send, startTurn]);

  const stopListening = useCallback(() => {
    voice.current?.zakonczNagrywanie();
    setListening(false);
  }, []);

  const sendText = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      // gest użytkownika odblokowuje dźwięk przeglądarki (mowa asystenta zagra)
      voice.current?.odblokuj();
      voice.current?.przerwijOdtwarzanie();
      startTurn();
      setMessages((list) => [...list, { role: "user", text }]);
      send("tekst.wiadomosc", { tresc: text });
    },
    [send, startTurn],
  );

  const interrupt = useCallback(() => {
    voice.current?.przerwijOdtwarzanie();
    startTurn();
    send("sterowanie.przerwij", {});
    answerBuffer.current = "";
  }, [send, startTurn]);

  const newConversation = useCallback(() => {
    voice.current?.przerwijOdtwarzanie();
    startTurn();
    setMessages([]);
    setTranscript("");
    setConversationId(null);
    const o = optionsRef.current;
    send("sesja.start", {
      tryb: o.mode === "text" ? "tekst" : "glos",
      jezyk: "pl-PL",
      ...(o.settings ? { settings: o.settings } : {}),
    });
  }, [send, startTurn]);

  return useMemo(
    () => ({
      connected,
      state,
      listening,
      transcript,
      messages,
      features,
      signals,
      notice,
      startListening,
      stopListening,
      sendText,
      interrupt,
      conversationId,
      newConversation,
    }),
    [
      connected,
      state,
      listening,
      transcript,
      messages,
      features,
      signals,
      notice,
      startListening,
      stopListening,
      sendText,
      interrupt,
      conversationId,
      newConversation,
    ],
  );
}
