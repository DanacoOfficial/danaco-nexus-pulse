// services/api — rozpoznanie nastroju wypowiedzi (po polsku) do mimiki twarzy: szybkie, deterministyczne,
// bez opóźnienia (słowniki ważone); miejsce na klasyfikację modelem za flagą (ten sam kontrakt wyniku).
import type { Emocja, Nastroj } from "@nexus-ziko/contracts";

// rdzenie wyrazów (bez odmiany), waga = siła sygnału
const SLOWNIK: Record<Exclude<Nastroj, "neutralny">, Array<[string, number]>> = {
  alarm: [
    ["pilne", 2], ["niebezpiecz", 3], ["wypadek", 3], ["pożar", 3], ["pozar", 3], ["alarm", 3], ["ratunk", 3],
    ["śmier", 2], ["smier", 2], ["zagroż", 3], ["zagroz", 3], ["atak", 2], ["wojn", 2], ["krew", 2], ["nagł", 2],
    ["pomocy", 3], ["awari", 2], ["katastrof", 3], ["eksploz", 3], ["trucizn", 3], ["uwaga", 1], ["natychmiast", 2],
    ["umiera", 3], ["ranny", 2], ["krwaw", 3], ["zawał", 3], ["udar", 2],
  ],
  powaga: [
    ["poważn", 2], ["powazn", 2], ["prawn", 1], ["sąd", 2], ["sad ", 1], ["chorob", 2], ["lekarz", 1], ["diagnoz", 2],
    ["ryzyk", 2], ["strat", 1], ["problem", 1], ["błąd", 1], ["blad", 1], ["kryzys", 2], ["dług", 1], ["podatk", 1],
    ["umow", 1], ["konsekwencj", 2], ["ostrzeż", 2], ["ostrzez", 2], ["bezpieczeńst", 1], ["zwolni", 1], ["kar", 1],
  ],
  radosc: [
    ["super", 2], ["świetn", 2], ["swietn", 2], ["dzięk", 2], ["dziek", 2], ["gratul", 3], ["wspania", 3], ["haha", 2],
    ["żart", 2], ["zart", 2], ["fajn", 2], ["kocham", 3], ["sukces", 2], ["udało", 2], ["udalo", 2], ["cudown", 3],
    ["uśmiech", 2], ["brawo", 3], ["ekstra", 2], ["genialn", 2], ["cieszę", 3], ["ciesze", 3], [":)", 2], ["😊", 2], ["😂", 3],
  ],
  zaskoczenie: [
    ["naprawdę", 2], ["naprawde", 2], ["serio", 2], ["niemożliw", 3], ["niemozliw", 3], ["wow", 3], ["co?!", 3],
    ["nie wierz", 3], ["niesamowit", 3], ["o rany", 3], ["ojej", 2], ["?!", 3], ["zaskocz", 3], ["szok", 3], ["nagle", 1],
  ],
  smutek: [
    ["przykro", 3], ["smutn", 3], ["zmarł", 3], ["zmarl", 3], ["umarł", 3], ["płacz", 3], ["placz", 3], ["żal", 2],
    ["tęskn", 2], ["teskn", 2], ["samotn", 2], ["strac", 1], ["przegra", 2], ["depres", 3], ["boli", 2], ["ciężko", 1],
    ["ciezko", 1], ["rozstan", 3], ["pogrzeb", 3], [":(", 2],
  ],
  namysl: [
    ["dlaczego", 2], ["czemu", 2], ["jak ", 1], ["ile", 1], ["porówn", 2], ["porown", 2], ["wyjaśni", 2], ["wyjasni", 2],
    ["policz", 2], ["oblicz", 2], ["zastanów", 2], ["zastanow", 2], ["przeanaliz", 3], ["różnic", 2], ["roznic", 2],
    ["co sądzisz", 2], ["co myślisz", 2], ["hmm", 2], ["ciekawe", 1], ["filozof", 2], ["sens", 1],
  ],
};

/** Nastrój z tekstu; `neutralny` gdy brak sygnału. Intensywność rośnie z liczbą i wagą trafień. */
export function rozpoznajNastroj(tekst: string, zrodlo: Emocja["zrodlo"]): Emocja {
  const t = ` ${tekst.toLowerCase()} `;
  let najlepszy: Nastroj = "neutralny";
  let maks = 0;
  for (const [nastroj, wzorce] of Object.entries(SLOWNIK) as Array<[Exclude<Nastroj, "neutralny">, Array<[string, number]>]>) {
    let suma = 0;
    for (const [rdzen, waga] of wzorce) if (t.includes(rdzen)) suma += waga;
    // pytania bez innych sygnałów: lekki namysł
    if (nastroj === "namysl" && t.includes("?")) suma += 1;
    if (suma > maks) {
      maks = suma;
      najlepszy = nastroj;
    }
  }
  const intensywnosc = najlepszy === "neutralny" ? 0 : Math.min(1, 0.35 + maks / 6);
  return { nastroj: najlepszy, intensywnosc, zrodlo };
}
