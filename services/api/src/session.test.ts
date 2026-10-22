import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as TtsModul from "./providers/tts.js";
import type { KomunikatKlienta, KomunikatSerwera } from "@nexus-ziko/contracts";

// TTS zastąpiony: każde zdanie daje „audio” i zwraca swój tekst (jak prawdziwy syntezuj)
const tts = vi.hoisted(() => ({ dzwiek: true }));
vi.mock("./providers/tts.js", async (oryginal) => {
  const mod = await oryginal<typeof TtsModul>();
  return {
    ...mod,
    syntezuj: vi.fn(async (tekst: string) =>
      tts.dzwiek ? { audioBase64: "T2dnUw==", probkowanie: 24000, tekst: mod.doMowy(tekst) } : null,
    ),
  };
});

const { NexusSesja } = await import("./session.js");

function atrapaGniazda() {
  const wyslane: KomunikatSerwera[] = [];
  const gniazdo = {
    OPEN: 1,
    readyState: 1,
    send: (s: string) => wyslane.push(JSON.parse(s) as KomunikatSerwera),
    emit: () => true,
  };
  return { gniazdo, wyslane };
}

function koperta<T extends KomunikatKlienta["typ"]>(typ: T, dane: Extract<KomunikatKlienta, { typ: T }>["dane"]) {
  return { typ, id: "x", seq: 1, ts: 0, dane } as Extract<KomunikatKlienta, { typ: T }>;
}

const stany = (w: KomunikatSerwera[]): string[] => w.filter((m) => m.typ === "stan").map((m) => (m.typ === "stan" ? m.dane.stan : ""));

describe("sesja: stan mowy do końca odtwarzania", () => {
  beforeEach(() => {
    tts.dzwiek = true;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("glos.fragment niesie tekst zdania, a „mowa” trwa do glos.odtworzono", async () => {
    const { gniazdo, wyslane } = atrapaGniazda();
    const sesja = new NexusSesja(gniazdo as never);
    sesja.rozpocznij();
    const tura = sesja.obsluz(koperta("tekst.wiadomosc", { tresc: "Cześć" }));
    // poczekaj, aż serwer wyśle cały tekst i dźwięk (tryb zapasowy modelu)
    await vi.waitFor(() => expect(wyslane.some((m) => m.typ === "odpowiedz.koniec")).toBe(true));
    const glosy = wyslane.filter((m) => m.typ === "glos.fragment");
    expect(glosy.length).toBeGreaterThan(0);
    for (const g of glosy) expect(g.typ === "glos.fragment" && g.dane.tekst && g.dane.tekst.length > 0).toBe(true);
    expect(stany(wyslane).at(-1)).toBe("mowa");

    await sesja.obsluz(koperta("glos.odtworzono", {}));
    await tura;
    expect(stany(wyslane).at(-1)).toBe("bezczynny");
  });

  it("bez sygnału klienta „bezczynny” przychodzi po limicie czasu", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { gniazdo, wyslane } = atrapaGniazda();
    const sesja = new NexusSesja(gniazdo as never);
    sesja.rozpocznij();
    const tura = sesja.obsluz(koperta("tekst.wiadomosc", { tresc: "Cześć" }));
    await vi.waitFor(() => expect(wyslane.some((m) => m.typ === "odpowiedz.koniec")).toBe(true));
    expect(stany(wyslane).at(-1)).toBe("mowa");
    await vi.advanceTimersByTimeAsync(130_000);
    await tura;
    expect(stany(wyslane).at(-1)).toBe("bezczynny");
  });

  it("tura bez dźwięku kończy się „bezczynny” od razu po odpowiedzi", async () => {
    tts.dzwiek = false;
    const { gniazdo, wyslane } = atrapaGniazda();
    const sesja = new NexusSesja(gniazdo as never);
    sesja.rozpocznij();
    await sesja.obsluz(koperta("tekst.wiadomosc", { tresc: "Cześć" }));
    expect(wyslane.some((m) => m.typ === "glos.fragment")).toBe(false);
    expect(stany(wyslane)).not.toContain("mowa");
    expect(stany(wyslane).at(-1)).toBe("bezczynny");
  });
});
