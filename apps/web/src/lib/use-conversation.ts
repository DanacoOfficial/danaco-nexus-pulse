// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/lib/use-conversation.ts
// Responsibility:   Conversation hook: WebSocket session with the API, recording through the voice client, playback, answers and state machine for the screen.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
// Hook rozmowy obsługuje połączenie WebSocket, maszynę stanów po stronie klienta, tryb głosowy i tekstowy oraz odtwarzanie mowy.
// Wizualizator czyta poziomy i pasma widma z obiektu `signals` co klatkę (bez renderowania Reacta).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ClientMessage,
  ServerMessage,
  ClientConfig,
  AssistantState,
  ConversationSettings,
  WebSource,
} from "@nexus-pulse/contracts";
import { CONTRACT_VERSION } from "@nexus-pulse/contracts";
import { VoiceClient } from "@nexus-pulse/voice";
import { webConfig } from "./config";

export interface ConversationMessage {
  role: "user" | "assistant";
  text: string;
  sources?: WebSource[];
}

export interface VoiceSignals {
  /** Zawiera poziom głosu użytkownika z mikrofonu (0..1). */
  inputLevel: () => number;
  /** Zawiera poziom mowy asystenta (0..1). */
  outputLevel: () => number;
  /** Zawiera pasma widma aktywnego źródła. */
  bands: () => ArrayLike<number>;
}

export interface ConversationState {
  connected: boolean;
  state: AssistantState;
  listening: boolean;
  transcript: string;
  messages: ConversationMessage[];
  features: { voice: boolean; text: boolean; search: boolean };
  /** Zawiera limity z konfiguracji serwera (`/api/config`); wartość null obowiązuje do czasu pobrania. */
  limits: { maxTextLength: number | null };
  signals: VoiceSignals;
  /** Zawiera komunikat dla użytkownika (błąd serwera, brak mikrofonu), który znika przy kolejnej próbie. */
  notice: string | null;
  startListening: () => Promise<void>;
  stopListening: () => void;
  sendText: (text: string) => void;
  interrupt: () => void;
  /** Zawiera identyfikator rozmowy zapisanej na koncie (po `conversation.saved`). */
  conversationId: string | null;
  /** Zaczyna nową rozmowę: czyści widok i historię sesji po stronie serwera. */
  newConversation: () => void;
}

export interface ConversationOptions {
  /** Opóźnia połączenie do czasu wczytania ustawień konta. */
  ready?: boolean;
  settings?: ConversationSettings;
  conversationId?: string | null;
  mode?: "voice" | "text";
}

const API_BASE = webConfig.publicApiUrl;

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

function mergeAnswer(messages: ConversationMessage[], text: string, sources?: WebSource[]): ConversationMessage[] {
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
  const [state, setState] = useState<AssistantState>("idle");
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [features, setFeatures] = useState({ voice: true, text: true, search: true });
  const [limits, setLimits] = useState<{ maxTextLength: number | null }>({ maxTextLength: null });
  const sttSampleRate = useRef<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const socket = useRef<WebSocket | null>(null);
  const seq = useRef(0);
  const voice = useRef<VoiceClient | null>(null);
  const answerBuffer = useRef("");
  const turn = useRef<Turn>(newTurn());

  const signals = useMemo<VoiceSignals>(
    () => ({
      inputLevel: () => voice.current?.userLevel ?? 0,
      outputLevel: () => voice.current?.speechLevel ?? 0,
      bands: () => voice.current?.bands(16) ?? [],
    }),
    [],
  );

  const send = useCallback(
    <T extends ClientMessage["type"]>(type: T, data: Extract<ClientMessage, { type: T }>["data"]) => {
      const ws = socket.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify({ type, id: crypto.randomUUID(), seq: ++seq.current, ts: Date.now(), data }));
    },
    [],
  );

  /** Koniec mowy tury: dźwięk odegrany do końca — serwer może przejść do „bezczynny”. */
  const checkSpeechEnd = useCallback(() => {
    const t = turn.current;
    if (t.audio && t.ended && !t.reported && !(voice.current?.speaks ?? false)) {
      t.reported = true;
      send("voice.played", {});
    }
  }, [send]);

  const startTurn = useCallback(() => {
    turn.current = newTurn();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const client = new VoiceClient({ resumeTimeoutMs: webConfig.audio.resumeTimeoutMs });
    voice.current = client;
    client.onPlaybackEnd = () => checkSpeechEnd();
    let closed = false;

    async function connect(): Promise<void> {
      try {
        const response = await fetch(`${API_BASE}/api/config`);
        const config = (await response.json()) as ClientConfig;
        setFeatures({ voice: config.features.voice, text: config.features.text, search: config.features.search });
        setLimits({ maxTextLength: config.limits.maxTextLength });
        sttSampleRate.current = config.stt.sampleRate;
        const ws = new WebSocket(socketUrl(config.wsPath));
        socket.current = ws;
        ws.onopen = () => {
          setConnected(true);
          const o = optionsRef.current;
          send("session.start", {
            mode: o.mode === "text" ? "text" : "voice",
            language: webConfig.speechLanguage,
            ...(o.conversationId ? { conversationId: o.conversationId } : {}),
            ...(o.settings ? { settings: o.settings } : {}),
          });
        };
        ws.onclose = () => {
          setConnected(false);
          if (!closed) setTimeout(() => void connect(), webConfig.ui.reconnectDelayMs);
        };
        ws.onmessage = (event) => handle(JSON.parse(event.data as string) as ServerMessage);
      } catch {
        if (!closed) setTimeout(() => void connect(), webConfig.ui.reconnectDelayMs);
      }
    }

    function handle(m: ServerMessage): void {
      switch (m.type) {
        case "session.ready":
          // Wersja major jest niezgodna, więc klient i serwer nie współpracują.
          if (m.data.contractVersion.split(".")[0] !== CONTRACT_VERSION.split(".")[0]) setState("idle");
          break;
        case "state":
          setState(m.data.state);
          break;
        case "transcript":
          setTranscript(m.data.text);
          if (!m.data.partial) {
            setMessages((list) => [...list, { role: "user", text: m.data.text }]);
            setTranscript("");
            startTurn();
          }
          break;
        case "answer.fragment": {
          answerBuffer.current += m.data.text;
          const text = answerBuffer.current;
          setMessages((list) => mergeAnswer(list, text));
          break;
        }
        case "answer.end": {
          const text = answerBuffer.current;
          const sources = m.data.sources;
          setMessages((list) => mergeAnswer(list, text, sources));
          answerBuffer.current = "";
          turn.current.ended = true;
          checkSpeechEnd();
          break;
        }
        case "voice.fragment":
          turn.current.audio = true;
          void client.play(m.data.audio).then(() => checkSpeechEnd());
          break;
        case "conversation.saved":
          setConversationId(m.data.conversationId);
          break;
        case "error":
          answerBuffer.current = "";
          setState("idle");
          setNotice(m.data.description);
          break;
      }
    }

    void connect();
    return () => {
      closed = true;
      socket.current?.close();
      client.close();
    };
  }, [ready, send, startTurn, checkSpeechEnd]);

  const startListening = useCallback(async () => {
    if (!voice.current) return;
    const sampleRate = sttSampleRate.current;
    if (sampleRate === null) {
      setNotice("Brak połączenia z serwerem — spróbuj za chwilę.");
      return;
    }
    // Mówienie w trakcie odpowiedzi przerywa mowę asystenta (barge-in).
    voice.current.interruptPlayback();
    startTurn();
    setListening(true);
    setNotice(null);
    try {
      await voice.current.record({
        sampleRate,
        bufferSize: webConfig.audio.bufferSize,
        chunkMs: webConfig.audio.chunkMs,
        silenceThreshold: webConfig.audio.silenceThreshold,
        onFragment: (audio) => send("voice.fragment", { audio, last: false }),
        onEnd: () => {
          send("voice.end", {});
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
    voice.current?.finishRecording();
    setListening(false);
  }, []);

  const sendText = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      // Gest użytkownika odblokowuje dźwięk przeglądarki, więc mowa asystenta zostanie odtworzona.
      voice.current?.unlock();
      voice.current?.interruptPlayback();
      startTurn();
      setMessages((list) => [...list, { role: "user", text }]);
      send("text.message", { content: text });
    },
    [send, startTurn],
  );

  const interrupt = useCallback(() => {
    voice.current?.interruptPlayback();
    startTurn();
    send("control.interrupt", {});
    answerBuffer.current = "";
  }, [send, startTurn]);

  const newConversation = useCallback(() => {
    voice.current?.interruptPlayback();
    startTurn();
    setMessages([]);
    setTranscript("");
    setConversationId(null);
    const o = optionsRef.current;
    send("session.start", {
      mode: o.mode === "text" ? "text" : "voice",
      language: webConfig.speechLanguage,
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
      limits,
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
      limits,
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
