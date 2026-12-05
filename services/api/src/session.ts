// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/src/session.ts
// Responsibility:   One conversation session: handles client messages, audio, search, model answer streaming, speech synthesis and playback synchronization.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/api — sesja rozmowy nad jednym połączeniem WebSocket: maszyna stanów, orkiestracja toru głosowego i
// tekstowego, obsługa przerwania mowy (barge-in). Jeden obiekt na połączenie.
import { randomUUID } from "node:crypto";
import type { WebSocket } from "ws";
import type {
  ErrorCode,
  ClientMessage,
  ServerMessage,
  AssistantState,
  ConversationSettings,
  WebSource,
} from "@nexus-pulse/contracts";
import { CONTRACT_VERSION } from "@nexus-pulse/contracts";
import { config } from "./config.js";
import { streamAnswer, type ModelMessage } from "./providers/model.js";
import { recognize } from "./providers/stt.js";
import { synthesize, toSpeechUnits } from "./providers/tts.js";
import { searchWeb } from "./providers/search.js";
import { ConversationRecorder } from "./recorder.js";

const SEARCH_CUE =
  /\b(teraz|dzisiaj|aktualn|najnowsz|cena|kurs|pogoda|wynik|kiedy|ile kosztuje|co słychać|na żywo|wiadomości|godziny otwarcia|\d{4})\b/i;

function needsSearch(text: string): boolean {
  if (!config.features.search) return false;
  return SEARCH_CUE.test(text) || /https?:\/\//.test(text);
}

export class NexusSession {
  private readonly id = randomUUID();
  private seq = 0;
  private state: AssistantState = "idle";
  private readonly history: ModelMessage[] = [{ role: "system", content: config.model.systemPrompt() }];
  private audioChunks: string[] = [];
  // Klient wysyła surowe PCM 16-bit mono (LINEAR16) w kawałkach; częstotliwość z DANACO_NEXUS_PULSE_STT_SAMPLE_RATE.
  private audioEncoding = "LINEAR16";
  private audioSampleRate = config.google.stt.sampleRate;
  private currentTurn: AbortController | null = null;
  private messageCount = 0;
  private readonly recorder: ConversationRecorder;
  private customInstruction = "";
  private searchAllowed = true;
  private mode: "text" | "voice" = "text";
  private savedAnnounced = false;

  constructor(
    private readonly socket: WebSocket,
    cookie?: string,
    recorder?: ConversationRecorder,
  ) {
    this.recorder = recorder ?? new ConversationRecorder({ cookie });
  }

  start(): void {
    this.send("session.ready", { sessionId: this.id, contractVersion: CONTRACT_VERSION });
    this.setState("idle");
  }

  async handle(message: ClientMessage): Promise<void> {
    switch (message.type) {
      case "session.start":
        this.history.length = 1;
        this.mode = message.data.mode === "voice" ? "voice" : "text";
        this.applySettings(message.data.settings);
        if (!message.data.conversationId) {
          this.recorder.reset();
          this.savedAnnounced = false;
          this.messageCount = 0;
        }
        await this.resumeConversation(message.data.conversationId);
        this.setState("idle");
        return;
      case "voice.fragment":
        this.setState("listening");
        this.audioChunks.push(message.data.audio);
        return;
      case "voice.end":
        return this.finishVoice();
      case "text.message":
        return this.userTurn(message.data.content.slice(0, config.limits.maxTextLength));
      case "control.interrupt":
        this.interrupt();
        return;
      case "voice.played":
        this.playbackEnd?.();
        return;
      case "session.ack":
        return;
    }
  }

  close(): void {
    this.interrupt();
  }

  /** Prompt systemowy z dołączoną własną instrukcją użytkownika (jeśli jest). */
  private systemPrompt(): string {
    const base = config.model.systemPrompt();
    return this.customInstruction
      ? `${base}\n\nWłasna instrukcja użytkownika (stosuj, o ile nie narusza zasad bezpieczeństwa):\n${this.customInstruction}`
      : base;
  }

  private applySettings(settings: ConversationSettings | undefined): void {
    this.customInstruction =
      typeof settings?.customInstruction === "string"
        ? settings.customInstruction.trim().slice(0, config.limits.maxInstructionLength)
        : "";
    this.history[0] = { role: "system", content: this.systemPrompt() };
    this.searchAllowed = settings?.webSearch !== false;
    this.recorder.setEnabled(settings?.saveHistory !== false);
  }

  /** Wznawia zapisaną rozmowę: ostatnie wiadomości wracają do historii modelu. */
  private async resumeConversation(conversationId: string | undefined): Promise<void> {
    if (!conversationId) return;
    const stored = await this.recorder.resume(conversationId);
    if (!stored) return;
    this.savedAnnounced = true;
    for (const message of stored)
      this.history.push({ role: message.role === "user" ? "user" : "assistant", content: message.text });
    this.messageCount = stored.filter((m) => m.role === "user").length;
    this.send("conversation.saved", { conversationId });
  }

  /** Zapis wiadomości na koncie (jeśli użytkownik jest zalogowany i zapis jest włączony); pierwsza wiadomość tworzy rozmowę. */
  private async persist(role: "user" | "assistant", text: string, sources?: WebSource[]): Promise<void> {
    const id = await this.recorder.ensure(this.mode);
    if (!id) return;
    if (!this.savedAnnounced) {
      this.savedAnnounced = true;
      this.send("conversation.saved", { conversationId: id });
    }
    await this.recorder.record(
      role,
      text,
      sources?.map((z) => ({ title: z.title, url: z.url, snippet: z.fragment })),
    );
  }

  // Poniższe metody obsługują tor głosowy.

  private async finishVoice(): Promise<void> {
    // Każdy kawałek jest osobno zakodowany base64, więc sklejamy bajty, nie napisy.
    const audio = Buffer.concat(this.audioChunks.map((f) => Buffer.from(f, "base64"))).toString("base64");
    this.audioChunks = [];
    if (!audio) return;
    try {
      const result = await recognize(audio, this.audioEncoding, this.audioSampleRate, this.newTurnSignal());
      if (!result.text) {
        this.setState("idle");
        return;
      }
      this.send("transcript", { text: result.text, partial: false });
      await this.userTurn(result.text);
    } catch (error) {
      this.error("voice_unavailable", "Nie udało się rozpoznać mowy.", error);
    }
  }

  // Poniższe metody obsługują turę rozmowy (wspólną dla głosu i tekstu).

  private async userTurn(content: string): Promise<void> {
    if (!content.trim()) return;
    if (this.messageCount >= config.limits.maxMessagesPerSession) {
      this.error("rate_limited", "Osiągnięto limit wiadomości w tej sesji.");
      return;
    }
    this.messageCount += 1;
    this.history.push({ role: "user", content });
    void this.persist("user", content);
    const signal = this.newTurnSignal();

    try {
      let sources: WebSource[] = [];
      if (this.searchAllowed && needsSearch(content)) {
        this.setState("thinking");
        sources = await searchWeb(content, signal);
        if (sources.length > 0) {
          const context = sources.map((z, i) => `[${i + 1}] ${z.title} — ${z.url}\n${z.fragment ?? ""}`).join("\n\n");
          this.history.push({
            role: "system",
            content: `Wyniki wyszukiwania w internecie (użyj, jeśli pomocne, i podaj źródło):\n${context}`,
          });
        }
      }

      this.setState("thinking");
      let full = "";
      let sentenceBuffer = "";
      let firstSent = false;
      let speechBlock = "";
      for await (const fragment of streamAnswer(this.history, signal)) {
        if (signal.aborted) return;
        if (!fragment) continue;
        full += fragment;
        sentenceBuffer += fragment;
        this.send("answer.fragment", { text: fragment });
        const sentences = toSpeechUnits(sentenceBuffer);
        if (sentences.length > 1) {
          const ready = sentences.slice(0, -1);
          sentenceBuffer = sentences[sentences.length - 1] ?? "";
          for (const sentence of ready) {
            if (!firstSent) {
              this.speak(sentence, signal);
              firstSent = true;
              continue;
            }
            speechBlock = speechBlock ? `${speechBlock} ${sentence}` : sentence;
            if (speechBlock.length >= config.google.tts.charGroup) {
              this.speak(speechBlock, signal);
              speechBlock = "";
            }
          }
        }
      }
      const remainder = [speechBlock, sentenceBuffer.trim()].filter(Boolean).join(" ");
      if (remainder) this.speak(remainder, signal);
      await this.speechQueue;

      this.history.push({ role: "assistant", content: full });
      void this.persist("assistant", full, sources);
      this.send("answer.end", sources.length > 0 ? { sources } : {});
      // „mowa” trwa do końca odtwarzania u klienta (voice.played), nie do wysłania ostatniego fragmentu audio;
      // limit czasu chroni przed klientem, który nie zgłosi końca (stara wersja, zamknięta karta).
      if (this.speechCharsInTurn > 0) await this.awaitPlayback(signal);
      if (signal.aborted) return;
      this.setState("idle");
    } catch (error) {
      if (!signal.aborted) {
        const code = (error as { code?: number }).code;
        if (code === 429 || code === 529) {
          this.error("model_overloaded", "Asystent ma teraz dużo rozmów. Spróbuj ponownie za chwilę.", error);
        } else {
          this.error("model_unavailable", "Asystent jest chwilowo niedostępny.", error);
        }
      }
    }
  }

  private speechQueue: Promise<void> = Promise.resolve();
  /** Zawiera liczbę znaków tekstu wysłanego jako audio w bieżącej turze (0 oznacza turę bez dźwięku). */
  private speechCharsInTurn = 0;
  private playbackEnd: (() => void) | null = null;

  /** Czeka na voice.played od klienta; limit: PLAYBACK_MS_PER_CHAR na znak mowy + zapas, najwyżej PLAYBACK_MAX_WAIT_MS. */
  private awaitPlayback(signal: AbortSignal): Promise<void> {
    const limitMs = Math.min(
      config.limits.playbackMaxWaitMs,
      config.limits.playbackSlackMs + this.speechCharsInTurn * config.limits.playbackMsPerChar,
    );
    return new Promise<void>((ready) => {
      const end = (): void => {
        clearTimeout(clock);
        signal.removeEventListener("abort", end);
        if (this.playbackEnd === end) this.playbackEnd = null;
        this.speechCharsInTurn = 0;
        ready();
      };
      const clock = setTimeout(end, limitMs);
      signal.addEventListener("abort", end, { once: true });
      this.playbackEnd = end;
    });
  }

  /** Zleca syntezę zdania od razu (bez czekania na poprzednie), a fragmenty audio wysyła w kolejności zdań. */
  private speak(text: string, signal: AbortSignal): void {
    if (signal.aborted || !config.features.voice) return;
    const synthesis = synthesize(text, signal, config.google.tts.voice).catch(
      () => null, // Brak głosu nie przerywa rozmowy, bo tekst i tak dociera do klienta.
    );
    this.speechQueue = this.speechQueue.then(async () => {
      const fragment = await synthesis;
      if (signal.aborted || !fragment) return;
      this.setState("speaking");
      this.speechCharsInTurn += fragment.text.length;
      this.send("voice.fragment", { audio: fragment.audioBase64, sampleRate: fragment.sampleRate });
    });
  }

  // Poniższe metody obsługują sterowanie.

  private interrupt(): void {
    this.currentTurn?.abort();
    this.currentTurn = null;
    this.audioChunks = [];
    this.setState("idle");
  }

  private newTurnSignal(): AbortSignal {
    this.currentTurn?.abort();
    this.speechCharsInTurn = 0;
    this.currentTurn = new AbortController();
    return this.currentTurn.signal;
  }

  private setState(state: AssistantState): void {
    if (this.state === state) return;
    this.state = state;
    this.send("state", { state });
  }

  private error(code: ErrorCode, description: string, cause?: unknown): void {
    if (cause) this.socket.emit("error-log", cause);
    this.send("error", { code, description });
    this.setState("idle");
  }

  private send<T extends ServerMessage["type"]>(type: T, data: Extract<ServerMessage, { type: T }>["data"]): void {
    if (this.socket.readyState !== this.socket.OPEN) return;
    const envelope = { type, id: randomUUID(), seq: ++this.seq, ts: Date.now(), data };
    this.socket.send(JSON.stringify(envelope));
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
