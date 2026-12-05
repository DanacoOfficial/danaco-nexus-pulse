// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/src/providers/model.ts
// Responsibility:   Client of the model gateway: builds the request, retries on overload and streams answer fragments; falls back to a short reply without a gateway.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/api — klient bramy modelu Danaco. Rozumowanie asystenta (strumień tokenów).
// Protokół i adres bramy sterowane zmiennymi; gdy brama nieskonfigurowana, działa tryb zapasowy (bez wyłączania usługi).
import { config } from "../config.js";

export interface ModelMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

function toGatewayFormat(messages: ModelMessage[]): unknown {
  const roleMap: Record<ModelMessage["role"], string> = {
    system: "system",
    user: "user",
    assistant: "assistant",
  };
  const conversation = messages
    .filter((w) => w.role !== "system")
    .map((w) => ({ role: roleMap[w.role], content: w.content }));
  const system = messages.find((w) => w.role === "system")?.content ?? config.model.systemPrompt();
  if (config.model.protocol === "openai-chat") {
    return {
      model: config.model.name || undefined,
      stream: true,
      max_tokens: config.model.maxTokens,
      messages: [{ role: "system", content: system }, ...conversation],
    };
  }
  // Format anthropic-messages jest domyślny. Przedrostek systemowy (DANACO_NEXUS_PULSE_MODEL_SYSTEM_PREFIX) to osobny blok przed
  // promptem produktu — brama Danaco przekazuje żądania w kształcie klienta Code CLI, a dostawca rozpoznaje ten kształt
  // po pierwszym bloku systemowym; pusty przedrostek = zwykły prompt tekstowy.
  const prefix = config.model.systemPrefix;
  return {
    model: config.model.name || undefined,
    stream: true,
    max_tokens: config.model.maxTokens,
    system: prefix
      ? [
          { type: "text", text: prefix },
          { type: "text", text: system },
        ]
      : system,
    messages: conversation,
  };
}

function extractDelta(event: unknown): string {
  // Obsługuje kształty anthropic (content_block_delta.delta.text) i openai (choices[].delta.content).
  const z = event as Record<string, unknown>;
  const delta = z?.delta as Record<string, unknown> | undefined;
  if (delta && typeof delta.text === "string") return delta.text;
  const choices = z?.choices as Array<Record<string, unknown>> | undefined;
  const d = choices?.[0]?.delta as Record<string, unknown> | undefined;
  if (d && typeof d.content === "string") return d.content;
  return "";
}

/** Zwraca strumień fragmentów odpowiedzi modelu. Gdy brama jest nieskonfigurowana, działa tryb zapasowy. */
export async function* streamAnswer(messages: ModelMessage[], signal: AbortSignal): AsyncGenerator<string> {
  const url = config.model.gatewayUrl;
  const token = config.model.token();
  if (!url) {
    yield* fallbackMode(messages);
    return;
  }
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  // Protokół anthropic-messages wymaga wersji API (zmienna DANACO_NEXUS_PULSE_MODEL_API_VERSION; dostawca odrzuca żądanie bez niej).
  if (config.model.protocol === "anthropic-messages") {
    headers["anthropic-version"] = config.model.apiVersion;
  }

  // Odmowa limitu (429) i przeciążenie (529) ponawiane z odstępem (Retry-After albo wykładniczo), do
  // DANACO_NEXUS_PULSE_MODEL_RETRIES ponowień; brama Danaco nie przełącza kont, więc to jedyne złagodzenie chwilowego limitu.
  const prob = config.model.retries + 1;
  const body = JSON.stringify(toGatewayFormat(messages));
  let answer: Response | undefined;
  for (let attempt = 1; attempt <= prob; attempt++) {
    answer = await fetch(url, { method: "POST", headers: headers, body: body, signal: signal });
    if ((answer.status !== 429 && answer.status !== 529) || attempt === prob) break;
    const wait = Math.min(
      config.model.retryMaxWaitMs,
      Number(answer.headers.get("retry-after") ?? "0") * 1000 || config.model.retryBaseMs * 2 ** (attempt - 1),
    );
    await answer.body?.cancel();
    await new Promise<void>((ready, interrupt) => {
      const t = setTimeout(ready, wait);
      signal.addEventListener("abort", () => (clearTimeout(t), interrupt(signal.reason)), { once: true });
    });
  }
  if (!answer || !answer.ok || !answer.body) {
    throw Object.assign(new Error(`brama modelu: HTTP ${answer?.status ?? 0}`), { code: answer?.status ?? 0 });
  }
  const reader = answer.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        yield extractDelta(JSON.parse(payload));
      } catch {
        // Pomijamy niepełne i kontrolne zdarzenia SSE.
      }
    }
  }
}

/** Tryb zapasowy bez bramy: krótka, uczciwa odpowiedź (usługa działa w dev i przy awarii bramy). */
async function* fallbackMode(messages: ModelMessage[]): AsyncGenerator<string> {
  const lastUserMessage = [...messages].reverse().find((w) => w.role === "user")?.content ?? "";
  yield "Jestem Nexus Pulse. ";
  yield "Brama modelu nie jest teraz skonfigurowana, więc odpowiadam w trybie ograniczonym. ";
  if (lastUserMessage) yield `Zanotowałem Twoje pytanie: „${lastUserMessage.slice(0, 160)}".`;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
