// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           contracts/schemas/index.ts
// Responsibility:   Single source of client-server types: WebSocket messages, ClientConfig, health response and the contract version.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Kontrakt komunikatów Nexus Pulse — jedno źródło prawdy typów klient↔serwer (WebSocket) oraz API.
// Zmiana typu danych, komunikatu albo kodu błędu zaczyna się tutaj; klient i serwer importują z tego pakietu.

/**
 * Wersja kontraktu; klient i serwer odrzucają niezgodną wersję major.
 * 1.1.0: `voice.fragment` (serwer) niesie tekst zdania do synchronizacji ust; klient zgłasza koniec odtwarzania
 * komunikatem `voice.played` (stan „mowa” trwa do końca odtwarzania, nie do wysłania ostatniego fragmentu).
 * 1.2.0: `session.start` przyjmuje `conversationId` (wznowienie zapisanej rozmowy) i `settings` (ustawienia rozmowy);
 * serwer wysyła `conversation.saved`, gdy rozmowa zalogowanego użytkownika została zapisana na koncie.
 * 2.0.0: usunięte `plec`, `sesja.plec`, `emocja`, `glos.timepoints` i tekst w `voice.fragment` (zakres: wyłącznie głos).
 * 3.0.0: nazwy komunikatów, pól, kodów błędów i tras są po angielsku; stare nazwy nie są obsługiwane.
 * 3.1.0: `ClientConfig` niesie `limits.maxTextLength` i `stt.sampleRate` (klient nie dubluje wartości z konfiguracji serwera).
 */
export const CONTRACT_VERSION = "3.1.0" as const;

/** Tryby rozmowy. */
export type ConversationMode = "voice" | "text";

/** Stan asystenta — steruje animacją wizualizatora głosu. */
export type AssistantState = "idle" | "listening" | "thinking" | "speaking";

/** Ustawienia rozmowy przekazywane przy starcie sesji (z ustawień konta albo wartości domyślne klienta). */
export interface ConversationSettings {
  /** własna instrukcja użytkownika dla asystenta (do 600 znaków) */
  customInstruction?: string;
  /** wyszukiwanie w internecie dla tej sesji */
  webSearch?: boolean;
  /** zapis rozmowy na koncie (tylko zalogowani) */
  saveHistory?: boolean;
  /** szybkość mowy asystenta */
  speechRate?: "slow" | "normal" | "fast";
}

/** Koperta każdego komunikatu WebSocket. */
export interface Envelope<T extends string, D> {
  /** typ komunikatu */
  type: T;
  /** identyfikator korelacji żądanie–odpowiedź */
  id: string;
  /** numer sekwencyjny w sesji (wykrywanie luk, wznowienie) */
  seq: number;
  /** znacznik czasu UTC w milisekundach */
  ts: number;
  /** ładunek */
  data: D;
}

// --- Klient → serwer ---

export type ClientMessage =
  | Envelope<
      "session.start",
      {
        mode: ConversationMode;
        language: string;
        resumeId?: string;
        conversationId?: string;
        settings?: ConversationSettings;
      }
    >
  | Envelope<"voice.fragment", { audio: string; last: boolean }> // audio: base64 PCM/Opus
  | Envelope<"voice.end", Record<string, never>>
  | Envelope<"text.message", { content: string }>
  | Envelope<"control.interrupt", Record<string, never>> // barge-in
  // klient skończył odtwarzać całą mowę tury (wszystkie voice.fragment) — serwer przechodzi z „mowa” do „bezczynny”
  | Envelope<"voice.played", Record<string, never>>
  | Envelope<"session.ack", { seq: number }>;

/** Fragment mowy asystenta (TTS): jedno zdanie audio. */
export interface VoiceFragment {
  /** audio base64 (OGG/Opus) */
  audio: string;
  sampleRate: number;
}

// --- Serwer → klient ---

export interface WebSource {
  title: string;
  url: string;
  fragment?: string;
}

export type ServerMessage =
  | Envelope<"session.ready", { sessionId: string; contractVersion: string }>
  | Envelope<"state", { state: AssistantState }>
  | Envelope<"transcript", { text: string; partial: boolean }> // STT na żywo
  | Envelope<"answer.fragment", { text: string }> // strumień tokenów modelu
  | Envelope<"answer.end", { sources?: WebSource[] }>
  | Envelope<"voice.fragment", VoiceFragment> // TTS na żywo, zdanie po zdaniu
  | Envelope<"conversation.saved", { conversationId: string }> // rozmowa zapisana na koncie użytkownika
  | Envelope<"error", ErrorPayload>;

// --- Błędy ---

export type ErrorCode =
  | "contract_version"
  | "unauthorized"
  | "rate_limited"
  | "voice_unavailable"
  | "model_unavailable"
  | "model_overloaded"
  | "internal";

export interface ErrorPayload {
  code: ErrorCode;
  description: string;
}

// --- API HTTP ---

/** Publiczna konfiguracja klienta (`GET /api/config`), bez sekretów. */
export interface ClientConfig {
  wsPath: string;
  features: { voice: boolean; text: boolean; search: boolean };
  /** Limity po stronie serwera, które klient stosuje w polach formularzy. */
  limits: { maxTextLength: number };
  /** Rozpoznawanie mowy: częstotliwość próbkowania PCM, jakiej oczekuje serwer (Hz). */
  stt: { sampleRate: number };
  tts: {
    streaming: boolean;
    sampleRate: number;
    /** synteza mowy faktycznie działa (funkcja włączona i klucz obecny); false = usta z samego tekstu */
    available: boolean;
  };
}

export interface HealthResponse {
  status: "ok";
  version: string;
  stage: string;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
