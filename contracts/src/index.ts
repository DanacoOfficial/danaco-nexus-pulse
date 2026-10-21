// Kontrakt komunikatów Nexus Ziko — jedno źródło prawdy typów klient↔serwer (WebSocket) oraz API.
// Zmiana typu danych, komunikatu albo kodu błędu zaczyna się tutaj; klient i serwer importują z tego pakietu.

/** Wersja kontraktu; klient i serwer odrzucają niezgodną wersję major. */
export const CONTRACT_VERSION = "1.0.0" as const;

/** Tryby rozmowy. */
export type TrybRozmowy = "glos" | "tekst";

/** Stan asystenta — steruje też sygnaturą świetlną twarzy 3D. */
export type StanAsystenta = "bezczynny" | "nasluch" | "myslenie" | "mowa";

/** Płeć asystenta: twarz, głos i formy gramatyczne odpowiedzi (m = męska, k = żeńska). */
export type PlecAsystenta = "m" | "k";

/** Nastrój rozmowy — steruje mimiką, gestami i kolorem oczu twarzy (alarm = czerwone oczy). */
export type Nastroj = "neutralny" | "radosc" | "zaskoczenie" | "namysl" | "powaga" | "alarm" | "smutek";

/** Komunikat o nastroju: reakcja na wypowiedź użytkownika albo ton odpowiedzi asystenta. */
export interface Emocja {
  nastroj: Nastroj;
  /** siła 0..1 */
  intensywnosc: number;
  /** skąd: reakcja na pytanie użytkownika albo ton odpowiedzi */
  zrodlo: "uzytkownik" | "asystent";
}

/** Koperta każdego komunikatu WebSocket. */
export interface Koperta<T extends string, D> {
  /** typ komunikatu */
  typ: T;
  /** identyfikator korelacji żądanie–odpowiedź */
  id: string;
  /** numer sekwencyjny w sesji (wykrywanie luk, wznowienie) */
  seq: number;
  /** znacznik czasu UTC w milisekundach */
  ts: number;
  /** ładunek */
  dane: D;
}

// --- Klient → serwer ---

export type KomunikatKlienta =
  | Koperta<"sesja.start", { tryb: TrybRozmowy; jezyk: string; plec?: PlecAsystenta; wznowienieId?: string }>
  | Koperta<"sesja.plec", { plec: PlecAsystenta }> // zmiana płci asystenta w trakcie sesji (głos, formy)
  | Koperta<"glos.fragment", { audio: string; ostatni: boolean }> // audio: base64 PCM/Opus
  | Koperta<"glos.koniec", Record<string, never>>
  | Koperta<"tekst.wiadomosc", { tresc: string }>
  | Koperta<"sterowanie.przerwij", Record<string, never>> // barge-in
  | Koperta<"sesja.ack", { seq: number }>;

// --- Serwer → klient ---

export interface ZrodloInternetowe {
  tytul: string;
  url: string;
  fragment?: string;
}

export type KomunikatSerwera =
  | Koperta<"sesja.gotowa", { sesjaId: string; wersjaKontraktu: string }>
  | Koperta<"stan", { stan: StanAsystenta }>
  | Koperta<"transkrypcja", { tekst: string; czesciowa: boolean }> // STT na żywo
  | Koperta<"odpowiedz.fragment", { tekst: string }> // strumień tokenów modelu
  | Koperta<"odpowiedz.koniec", { zrodla?: ZrodloInternetowe[] }>
  | Koperta<"glos.fragment", { audio: string; probkowanie: number }> // TTS na żywo
  | Koperta<"glos.timepoints", { visemes: Viseme[] }> // synchronizacja ust
  | Koperta<"emocja", Emocja> // nastrój do mimiki i koloru oczu
  | Koperta<"blad", BladKomunikat>;

/** Znacznik czasu wizemy do synchronizacji ust twarzy 3D. */
export interface Viseme {
  /** symbol wizemy (np. AA, E, I, O, U, MBP, FV, L, WQ, sil) */
  symbol: string;
  /** czas rozpoczęcia w sekundach od początku wypowiedzi */
  czas: number;
}

// --- Błędy ---

export type KodBledu =
  | "wersja_kontraktu"
  | "nieautoryzowany"
  | "limit_przekroczony"
  | "glos_niedostepny"
  | "model_niedostepny"
  | "model_przeciazony"
  | "wewnetrzny";

export interface BladKomunikat {
  kod: KodBledu;
  opis: string;
}

// --- API HTTP ---

export interface OdpowiedzZdrowia {
  status: "ok";
  wersja: string;
  etap: string;
}
