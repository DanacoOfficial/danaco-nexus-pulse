// @nexus-ziko/face — lip-sync języka polskiego z tekstu: tekst → słowa → wizemy Oculus (15 kształtów ust) z długościami
// względnymi. Pisownia polska jest regularna, więc wystarczą reguły dwuznaków (cz, sz, rz, ch, dz, dź, dż), zmiękczeń
// (ci, si, zi, ni, dzi przed samogłoską) i samogłosek nosowych. Interfejs zgodny z modułami lipsync-* TalkingHead
// (preProcessText, wordsToVisemes), więc ta sama klasa służy awatarowi ARKit i harmonogramowi ust modelu glTF.

/** Wizemy Oculus/ARKit (klucze kształtu `viseme_*` modelu). */
export type Wizema = "sil" | "PP" | "FF" | "TH" | "DD" | "kk" | "CH" | "SS" | "nn" | "RR" | "aa" | "E" | "I" | "O" | "U";

export const WIZEMY: readonly Wizema[] = ["sil", "PP", "FF", "TH", "DD", "kk", "CH", "SS", "nn", "RR", "aa", "E", "I", "O", "U"];

/** Wynik zamiany słów na wizemy (kształt jak w TalkingHead): czasy i długości w jednostkach względnych. */
export interface WizemySlow {
  words: string;
  visemes: Wizema[];
  times: number[];
  durations: number[];
}

const SAMOGLOSKI = new Set([..."aąeęioóuy"]);

/** Pojedyncze litery → wizema. */
const LITERY: Record<string, Wizema> = {
  a: "aa", ą: "O", e: "E", ę: "E", i: "I", y: "I", o: "O", ó: "U", u: "U",
  b: "PP", p: "PP", m: "PP", f: "FF", w: "FF", v: "FF",
  t: "DD", d: "DD", n: "nn", ń: "nn", l: "nn", ł: "U", j: "I",
  k: "kk", g: "kk", h: "kk", q: "kk",
  s: "SS", z: "SS", c: "SS", x: "SS",
  ś: "CH", ź: "CH", ć: "CH", ż: "CH",
  r: "RR",
};

/** Dwuznaki (dzi obsługują zmiękczenia niżej). */
const DWUZNAKI: Record<string, Wizema> = {
  dź: "CH", dż: "CH", cz: "CH", sz: "CH", rz: "CH", ch: "kk", dz: "SS",
};

/** Zmiękczenia: spółgłoska + „i” przed samogłoską = jedna głoska miękka, „i” nie brzmi osobno. */
const MIEKKIE: Record<string, Wizema> = { ci: "CH", si: "CH", zi: "CH", ni: "nn", dzi: "CH" };

/** Długości względne (1 = przeciętna głoska); samogłoski dłuższe, „r” i zwarte krótsze. */
const DLUGOSCI: Record<Wizema, number> = {
  sil: 1, aa: 1.1, E: 0.95, I: 0.85, O: 1.0, U: 0.9,
  PP: 0.9, FF: 0.95, TH: 0.9, DD: 0.75, nn: 0.8, kk: 0.85, SS: 1.05, CH: 1.05, RR: 0.6,
};

/** Pauzy w jednostkach względnych dla znaków niewymawianych. */
const PAUZY: Record<string, number> = { " ": 0.35, ",": 2.5, ";": 2.5, ":": 2, "-": 0.5, "–": 1.5, "—": 1.5 };

const JEDNOSTKI = ["zero", "jeden", "dwa", "trzy", "cztery", "pięć", "sześć", "siedem", "osiem", "dziewięć"];
const NASCIE = [
  "dziesięć", "jedenaście", "dwanaście", "trzynaście", "czternaście",
  "piętnaście", "szesnaście", "siedemnaście", "osiemnaście", "dziewiętnaście",
];
const DZIESIATKI = [
  "", "", "dwadzieścia", "trzydzieści", "czterdzieści", "pięćdziesiąt",
  "sześćdziesiąt", "siedemdziesiąt", "osiemdziesiąt", "dziewięćdziesiąt",
];
const SETKI = ["", "sto", "dwieście", "trzysta", "czterysta", "pięćset", "sześćset", "siedemset", "osiemset", "dziewięćset"];
const RZEDY: [string, string, string][] = [
  ["tysiąc", "tysiące", "tysięcy"],
  ["milion", "miliony", "milionów"],
  ["miliard", "miliardy", "miliardów"],
];

function formaLiczebnika(n: number, formy: [string, string, string]): string {
  if (n === 1) return formy[0];
  const j = n % 10;
  const d = n % 100;
  return j >= 2 && j <= 4 && (d < 12 || d > 14) ? formy[1] : formy[2];
}

function ponizejTysiaca(n: number): string[] {
  const s: string[] = [];
  const setki = Math.floor(n / 100);
  const reszta = n % 100;
  if (setki) s.push(SETKI[setki]!);
  if (reszta >= 10 && reszta < 20) s.push(NASCIE[reszta - 10]!);
  else {
    const dz = Math.floor(reszta / 10);
    const j = reszta % 10;
    if (dz) s.push(DZIESIATKI[dz]!);
    if (j) s.push(JEDNOSTKI[j]!);
  }
  return s;
}

/** Liczba całkowita (do 999 miliardów) słownie, po polsku, w mianowniku. */
export function liczbaSlownie(n: number): string {
  if (!Number.isFinite(n)) return "";
  if (n < 0) return `minus ${liczbaSlownie(-n)}`;
  n = Math.floor(n);
  if (n === 0) return JEDNOSTKI[0]!;
  if (n >= 1e12) return String(n).split("").map((c) => JEDNOSTKI[Number(c)] ?? "").join(" ");
  const slowa: string[] = [];
  for (let r = RZEDY.length - 1; r >= 0; r -= 1) {
    const dzielnik = 1000 ** (r + 1);
    const ile = Math.floor(n / dzielnik);
    if (ile) {
      if (ile !== 1) slowa.push(...ponizejTysiaca(ile));
      slowa.push(formaLiczebnika(ile, RZEDY[r]!));
      n %= dzielnik;
    }
  }
  slowa.push(...ponizejTysiaca(n));
  return slowa.join(" ");
}

const SYMBOLE: Record<string, string> = { "%": " procent ", "€": " euro ", $: " dolarów ", "&": " i ", "+": " plus ", "=": " równa się ", "@": " małpa " };

export class LipsyncPl {
  /** Tekst do wymówienia: bez znaczników, symbole i liczby słownie (liczby z przecinkiem: „trzy przecinek pięć”). */
  preProcessText(s: string): string {
    return s
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/[#_*`"„”'«»()[\]{}<>|~^\\/]/g, " ")
      .replace(/[%€$&+=@]/g, (z) => SYMBOLE[z] ?? " ")
      .replace(/(\d)[,.](\d)/g, "$1 przecinek $2")
      .replace(/\d+/g, (z) => ` ${liczbaSlownie(Number(z))} `)
      .replace(/\s+/g, " ")
      .trim();
  }

  /** Słowa → wizemy i długości względne (reguły pisowni polskiej; powtórzona wizema wydłuża poprzednią). */
  wordsToVisemes(w: string): WizemySlow {
    const o: WizemySlow = { words: w, visemes: [], times: [], durations: [] };
    const z = [...w.toLowerCase()];
    let t = 0;
    const dodaj = (v: Wizema): void => {
      const d = DLUGOSCI[v];
      const n = o.visemes.length;
      if (n && o.visemes[n - 1] === v) {
        // ta sama wizema (np. „ss”, „mm”) — wydłużenie zamiast nowego kształtu
        o.durations[n - 1]! += 0.7 * d;
        t += 0.7 * d;
        return;
      }
      o.visemes.push(v);
      o.times.push(t);
      o.durations.push(d);
      t += d;
    };
    for (let i = 0; i < z.length; ) {
      const trzy = z.slice(i, i + 3).join("");
      const dwa = z.slice(i, i + 2).join("");
      // zmiękczenia ci/si/zi/ni/dzi: przed samogłoską „i” tylko zmiękcza (cie = ć+e), gdzie indziej brzmi (ci = ć+i)
      const miekkie = trzy === "dzi" ? "dzi" : MIEKKIE[dwa] ? dwa : null;
      if (miekkie) {
        dodaj(MIEKKIE[miekkie]!);
        if (!SAMOGLOSKI.has(z[i + miekkie.length] ?? "")) dodaj("I");
        i += miekkie.length;
        continue;
      }
      if (DWUZNAKI[dwa]) {
        dodaj(DWUZNAKI[dwa]!);
        i += 2;
        continue;
      }
      const v = LITERY[z[i]!];
      if (v) {
        if (z[i] === "x") dodaj("kk");
        dodaj(v);
      } else {
        t += PAUZY[z[i]!] ?? 0;
      }
      i += 1;
    }
    return o;
  }
}

/** Indeksy samogłosek akcentowanych (polski akcent: przedostatnia sylaba) w wizemach słowa. */
export function akcentSlowa(v: WizemySlow): number | null {
  const sam = v.visemes.map((x, i) => (["aa", "E", "I", "O", "U"].includes(x) ? i : -1)).filter((i) => i >= 0);
  if (sam.length < 2) return sam[0] ?? null;
  return sam[sam.length - 2]!;
}
