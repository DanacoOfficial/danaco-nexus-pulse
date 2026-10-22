import { describe, expect, it } from "vitest";
import { akcentSlowa, liczbaSlownie, LipsyncPl } from "./lipsync-pl";
import { HarmonogramMowy, MS_NA_GLOSKE, PAUZA_ZDANIA_MS } from "./harmonogram";

const lp = new LipsyncPl();
const wizemy = (slowo: string): string => lp.wordsToVisemes(slowo).visemes.join(" ");

describe("lip-sync polski: tekst → wizemy", () => {
  it("dwuznaki cz, sz, rz, ch, dz, dż", () => {
    expect(wizemy("czy")).toBe("CH I");
    expect(wizemy("szum")).toBe("CH U PP");
    expect(wizemy("rzeka")).toBe("CH E kk aa");
    expect(wizemy("chata")).toBe("kk aa DD aa");
    expect(wizemy("dzwon")).toBe("SS FF O nn");
    expect(wizemy("dżem")).toBe("CH E PP");
  });

  it("zmiękczenia: „i” przed samogłoską tylko zmiękcza, na końcu brzmi", () => {
    expect(wizemy("nie")).toBe("nn E");
    expect(wizemy("się")).toBe("CH E");
    expect(wizemy("dzień")).toBe("CH E nn");
    expect(wizemy("ci")).toBe("CH I");
    expect(wizemy("dzieci")).toBe("CH E CH I");
  });

  it("samogłoski nosowe i ó, wargowe p/b/m i f/w", () => {
    expect(wizemy("mąka")).toBe("PP O kk aa");
    expect(wizemy("gęś")).toBe("kk E CH");
    expect(wizemy("góra")).toBe("kk U RR aa");
    expect(wizemy("baba")).toBe("PP aa PP aa");
    expect(wizemy("woda")).toBe("FF O DD aa");
  });

  it("powtórzona wizema wydłuża poprzednią zamiast dublować kształt", () => {
    const w = lp.wordsToVisemes("pomp");
    expect(w.visemes).toEqual(["PP", "O", "PP"]);
    expect(w.durations[2]).toBeGreaterThan(w.durations[0]!);
  });

  it("liczby i symbole słownie", () => {
    expect(liczbaSlownie(0)).toBe("zero");
    expect(liczbaSlownie(12)).toBe("dwanaście");
    expect(liczbaSlownie(2026)).toBe("dwa tysiące dwadzieścia sześć");
    expect(liczbaSlownie(1000)).toBe("tysiąc");
    expect(liczbaSlownie(5_000_000)).toBe("pięć milionów");
    expect(liczbaSlownie(22_000)).toBe("dwadzieścia dwa tysiące");
    expect(liczbaSlownie(14_000)).toBe("czternaście tysięcy");
    expect(lp.preProcessText("**Cena**: 3,5% w 2026 r.")).toBe("Cena : trzy przecinek pięć procent w dwa tysiące dwadzieścia sześć r.");
  });

  it("akcent na przedostatniej sylabie", () => {
    const w = lp.wordsToVisemes("kotek");
    expect(w.visemes[akcentSlowa(w)!]).toBe("O");
  });
});

describe("harmonogram mowy", () => {
  it("bez dźwięku: tempo tekstowe i pauza po zdaniu; usta poruszają się w czasie", () => {
    const h = new HarmonogramMowy();
    const koniec = h.dodaj("Dzień dobry.", 1000);
    expect(koniec).toBeGreaterThan(1000 + PAUZA_ZDANIA_MS);
    expect(koniec - 1000).toBeLessThan(25 * MS_NA_GLOSKE + PAUZA_ZDANIA_MS);
    expect(h.aktywny(1100)).toBe(true);
    expect(h.aktywny(koniec + 1)).toBe(false);
    // w trakcie mowy otwarcie zmienia się (ruch ust), a po końcu wraca do zera
    const proby = Array.from({ length: 30 }, (_, i) => h.otwarcie(1000 + i * 25));
    expect(Math.max(...proby)).toBeGreaterThan(0.4);
    expect(Math.max(...proby) - Math.min(...proby)).toBeGreaterThan(0.3);
    expect(h.otwarcie(koniec + 200)).toBe(0);
  });

  it("z dźwiękiem: zdanie rozciągnięte na długość fragmentu audio", () => {
    const h = new HarmonogramMowy();
    const koniec = h.dodaj("To jest dłuższe zdanie do przeczytania.", 5000, 3000);
    expect(koniec).toBe(8000);
    const p = h.probka(5000 + 1500);
    expect(Object.values(p).some((v) => v > 0)).toBe(true);
    expect(h.akcent(5000 + 1500)).toBeGreaterThanOrEqual(0);
  });

  it("kolejne zdania tekstowe idą jedno po drugim; wyczyszczenie zatrzymuje usta", () => {
    const h = new HarmonogramMowy();
    const k1 = h.dodajTekst("Raz.", 0);
    const k2 = h.dodajTekst("Dwa.", 10);
    expect(k2).toBeGreaterThan(k1);
    h.wyczysc();
    expect(h.aktywny(k1 - 10)).toBe(false);
    expect(h.otwarcie(k1 - 100)).toBe(0);
  });
});
