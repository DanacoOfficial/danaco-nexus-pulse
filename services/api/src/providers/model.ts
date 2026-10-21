// services/api — klient bramy modelu Danaco. Rozumowanie asystenta (strumień tokenów).
// Protokół i adres bramy sterowane zmiennymi; gdy brama nieskonfigurowana, działa tryb zapasowy (bez wyłączania usługi).
import { config } from "../config.js";

export interface Wiadomosc {
  rola: "system" | "uzytkownik" | "asystent";
  tresc: string;
}

const PROTOKOL = process.env.NEXUS_ZIKO_MODEL_PROTOCOL ?? "anthropic-messages";

function naGatewayFormat(wiadomosci: Wiadomosc[]): unknown {
  const mapaRol: Record<Wiadomosc["rola"], string> = {
    system: "system",
    uzytkownik: "user",
    asystent: "assistant",
  };
  const konwersacja = wiadomosci
    .filter((w) => w.rola !== "system")
    .map((w) => ({ role: mapaRol[w.rola], content: w.tresc }));
  const system = wiadomosci.find((w) => w.rola === "system")?.tresc ?? config.model.systemPrompt;
  if (PROTOKOL === "openai-chat") {
    return {
      model: config.model.nazwa || undefined,
      stream: true,
      max_tokens: config.model.maxTokens,
      messages: [{ role: "system", content: system }, ...konwersacja],
    };
  }
  // anthropic-messages (domyślny). Przedrostek systemowy (NEXUS_ZIKO_MODEL_SYSTEM_PREFIX) to osobny blok przed
  // promptem produktu — brama Danaco przekazuje żądania w kształcie klienta Code CLI, a dostawca rozpoznaje ten kształt
  // po pierwszym bloku systemowym; pusty przedrostek = zwykły prompt tekstowy.
  const przedrostek = process.env.NEXUS_ZIKO_MODEL_SYSTEM_PREFIX ?? "";
  return {
    model: config.model.nazwa || undefined,
    stream: true,
    max_tokens: config.model.maxTokens,
    system: przedrostek
      ? [
          { type: "text", text: przedrostek },
          { type: "text", text: system },
        ]
      : system,
    messages: konwersacja,
  };
}

function wyciagnijDelta(zdarzenie: unknown): string {
  // Obsługuje kształty anthropic (content_block_delta.delta.text) i openai (choices[].delta.content).
  const z = zdarzenie as Record<string, unknown>;
  const delta = z?.delta as Record<string, unknown> | undefined;
  if (delta && typeof delta.text === "string") return delta.text;
  const choices = z?.choices as Array<Record<string, unknown>> | undefined;
  const d = choices?.[0]?.delta as Record<string, unknown> | undefined;
  if (d && typeof d.content === "string") return d.content;
  return "";
}

/** Strumień fragmentów odpowiedzi modelu. Gdy brama nieskonfigurowana — tryb zapasowy. */
export async function* strumienOdpowiedzi(
  wiadomosci: Wiadomosc[],
  sygnal: AbortSignal,
): AsyncGenerator<string> {
  const url = config.model.gatewayUrl;
  const token = config.model.token();
  if (!url) {
    yield* trybZapasowy(wiadomosci);
    return;
  }
  const naglowki: Record<string, string> = { "content-type": "application/json" };
  if (token) naglowki.authorization = `Bearer ${token}`;
  // Protokół anthropic-messages wymaga wersji API (zmienna NEXUS_ZIKO_MODEL_API_VERSION; dostawca odrzuca żądanie bez niej).
  if (PROTOKOL === "anthropic-messages") {
    naglowki["anthropic-version"] = process.env.NEXUS_ZIKO_MODEL_API_VERSION ?? "2023-06-01";
  }

  // Odmowa limitu (429) i przeciążenie (529) ponawiane z odstępem (Retry-After albo wykładniczo), do
  // NEXUS_ZIKO_MODEL_RETRIES prób; brama Danaco nie przełącza kont, więc to jedyne złagodzenie chwilowego limitu.
  const prob = Math.max(1, Number(process.env.NEXUS_ZIKO_MODEL_RETRIES ?? "3") + 1);
  const cialo = JSON.stringify(naGatewayFormat(wiadomosci));
  let odpowiedz: Response | undefined;
  for (let proba = 1; proba <= prob; proba++) {
    odpowiedz = await fetch(url, { method: "POST", headers: naglowki, body: cialo, signal: sygnal });
    if ((odpowiedz.status !== 429 && odpowiedz.status !== 529) || proba === prob) break;
    const poczekaj = Math.min(8000, Number(odpowiedz.headers.get("retry-after") ?? "0") * 1000 || 1000 * 2 ** (proba - 1));
    await odpowiedz.body?.cancel();
    await new Promise<void>((gotowe, przerwij) => {
      const t = setTimeout(gotowe, poczekaj);
      sygnal.addEventListener("abort", () => (clearTimeout(t), przerwij(sygnal.reason)), { once: true });
    });
  }
  if (!odpowiedz || !odpowiedz.ok || !odpowiedz.body) {
    const blad = new Error(`brama modelu: HTTP ${odpowiedz?.status ?? 0}`) as Error & { kod?: number };
    blad.kod = odpowiedz?.status;
    throw blad;
  }
  const czytnik = odpowiedz.body.getReader();
  const dekoder = new TextDecoder();
  let bufor = "";
  for (;;) {
    const { done, value } = await czytnik.read();
    if (done) break;
    bufor += dekoder.decode(value, { stream: true });
    const linie = bufor.split("\n");
    bufor = linie.pop() ?? "";
    for (const linia of linie) {
      const t = linia.trim();
      if (!t.startsWith("data:")) continue;
      const ladunek = t.slice(5).trim();
      if (ladunek === "[DONE]") return;
      try {
        yield wyciagnijDelta(JSON.parse(ladunek));
      } catch {
        // pomijamy niepełne/kontrolne zdarzenia SSE
      }
    }
  }
}

/** Tryb zapasowy bez bramy: krótka, uczciwa odpowiedź (usługa działa w dev i przy awarii bramy). */
async function* trybZapasowy(wiadomosci: Wiadomosc[]): AsyncGenerator<string> {
  const ostatnie = [...wiadomosci].reverse().find((w) => w.rola === "uzytkownik")?.tresc ?? "";
  yield "Jestem Nexus Ziko. ";
  yield "Brama modelu nie jest teraz skonfigurowana, więc odpowiadam w trybie ograniczonym. ";
  if (ostatnie) yield `Zanotowałem Twoje pytanie: „${ostatnie.slice(0, 160)}".`;
}
