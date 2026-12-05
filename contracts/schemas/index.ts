// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           contracts/schemas/index.ts
// Responsibility:   Single source of client-server types: WebSocket messages, ClientConfig, health response and the contract version.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// Kontrakt komunikatów Nexus Pulse jest jedynym źródłem prawdy dla typów komunikatów między klientem a serwerem (WebSocket) oraz API.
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

/** Określa tryby rozmowy. */
export type ConversationMode = "voice" | "text";

/** Stan asystenta — steruje animacją wizualizatora głosu. */
export type AssistantState = "idle" | "listening" | "thinking" | "speaking";

/** Ustawienia rozmowy są przekazywane przy starcie sesji i pochodzą z ustawień konta albo z wartości domyślnych klienta. */
export interface ConversationSettings {
  /** Zawiera własną instrukcję użytkownika dla asystenta (do 600 znaków). */
  customInstruction?: string;
  /** Włącza wyszukiwanie w internecie dla tej sesji. */
  webSearch?: boolean;
  /** Włącza zapis rozmowy na koncie (tylko zalogowani). */
  saveHistory?: boolean;
  /** Określa szybkość mowy asystenta. */
  speechRate?: "slow" | "normal" | "fast";
}

/** Opisuje kopertę każdego komunikatu WebSocket. */
export interface Envelope<T extends string, D> {
  /** Określa typ komunikatu. */
  type: T;
  /** Zawiera identyfikator korelacji żądanie–odpowiedź. */
  id: string;
  /** Zawiera numer sekwencyjny w sesji (wykrywanie luk, wznowienie). */
  seq: number;
  /** Zawiera znacznik czasu UTC w milisekundach. */
  ts: number;
  /** Zawiera ładunek komunikatu. */
  data: D;
}

// Poniższe typy opisują komunikaty od klienta do serwera.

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
  | Envelope<"voice.fragment", { audio: string; last: boolean }> // Pole audio zawiera dane base64 w formacie PCM lub Opus.
  | Envelope<"voice.end", Record<string, never>>
  | Envelope<"text.message", { content: string }>
  | Envelope<"control.interrupt", Record<string, never>> // Komunikat przerywa mowę asystenta (barge-in).
  // Klient skończył odtwarzać całą mowę tury (wszystkie voice.fragment), więc serwer przechodzi ze stanu „mowa” do stanu „bezczynny”.
  | Envelope<"voice.played", Record<string, never>>
  | Envelope<"session.ack", { seq: number }>;

/** Fragment mowy asystenta (TTS) zawiera jedno zdanie audio. */
export interface VoiceFragment {
  /** Zawiera audio base64 (OGG/Opus). */
  audio: string;
  sampleRate: number;
}

// Poniższe typy opisują komunikaty od serwera do klienta.

export interface WebSource {
  title: string;
  url: string;
  fragment?: string;
}

export type ServerMessage =
  | Envelope<"session.ready", { sessionId: string; contractVersion: string }>
  | Envelope<"state", { state: AssistantState }>
  | Envelope<"transcript", { text: string; partial: boolean }> // Komunikat przekazuje rozpoznawanie mowy (STT) na żywo.
  | Envelope<"answer.fragment", { text: string }> // Komunikat przekazuje strumień tokenów modelu.
  | Envelope<"answer.end", { sources?: WebSource[] }>
  | Envelope<"voice.fragment", VoiceFragment> // Komunikat przekazuje syntezę mowy (TTS) na żywo, zdanie po zdaniu.
  | Envelope<"conversation.saved", { conversationId: string }> // Komunikat potwierdza zapis rozmowy na koncie użytkownika.
  | Envelope<"error", ErrorPayload>;

// Poniższe typy opisują błędy.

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

// Poniższe typy opisują API HTTP.

/** Publiczna konfiguracja klienta (`GET /api/config`) nie zawiera sekretów. */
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
    /** Wskazuje, że synteza mowy faktycznie działa (funkcja włączona i klucz obecny); wartość false oznacza ruch ust z samego tekstu. */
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
