// Kontrakt komunikatów Nexus Ziko — jedno źródło prawdy typów klient↔serwer (WebSocket) oraz API.
// Zmiana typu danych, komunikatu albo kodu błędu zaczyna się tutaj; klient i serwer importują z tego pakietu.

/**
 * Wersja kontraktu; klient i serwer odrzucają niezgodną wersję major.
 * 1.1.0: `glos.fragment` (serwer) niesie tekst zdania do synchronizacji ust; klient zgłasza koniec odtwarzania
 * komunikatem `glos.odtworzono` (stan „mowa” trwa do końca odtwarzania, nie do wysłania ostatniego fragmentu).
 * 1.2.0: `sesja.start` przyjmuje `conversationId` (wznowienie zapisanej rozmowy) i `settings` (ustawienia rozmowy);
 * serwer wysyła `conversation.saved`, gdy rozmowa zalogowanego użytkownika została zapisana na koncie.
 */
export const CONTRACT_VERSION = "1.2.0" as const;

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

/** Ustawienia rozmowy przekazywane przy starcie sesji (z ustawień konta albo wartości domyślne klienta). */
export interface UstawieniaRozmowy {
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
  | Koperta<
      "sesja.start",
      { tryb: TrybRozmowy; jezyk: string; plec?: PlecAsystenta; wznowienieId?: string; conversationId?: string; settings?: UstawieniaRozmowy }
    >
  | Koperta<"sesja.plec", { plec: PlecAsystenta }> // zmiana płci asystenta w trakcie sesji (głos, formy)
  | Koperta<"glos.fragment", { audio: string; ostatni: boolean }> // audio: base64 PCM/Opus
  | Koperta<"glos.koniec", Record<string, never>>
  | Koperta<"tekst.wiadomosc", { tresc: string }>
  | Koperta<"sterowanie.przerwij", Record<string, never>> // barge-in
  // klient skończył odtwarzać całą mowę tury (wszystkie glos.fragment) — serwer przechodzi z „mowa” do „bezczynny”
  | Koperta<"glos.odtworzono", Record<string, never>>
  | Koperta<"sesja.ack", { seq: number }>;

/** Fragment mowy asystenta (TTS): jedno zdanie audio i jego tekst (wizemy ust liczone po stronie klienta). */
export interface FragmentGlosu {
  /** audio base64 (OGG/Opus) */
  audio: string;
  probkowanie: number;
  /** tekst zdania wypowiedzianego w tym fragmencie (lip-sync z tekstu; czas = długość audio) */
  tekst?: string;
}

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
  | Koperta<"glos.fragment", FragmentGlosu> // TTS na żywo, zdanie po zdaniu
  | Koperta<"glos.timepoints", { visemes: Viseme[] }> // synchronizacja ust
  | Koperta<"emocja", Emocja> // nastrój do mimiki i koloru oczu
  | Koperta<"conversation.saved", { conversationId: string }> // rozmowa zapisana na koncie użytkownika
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

/** Publiczna konfiguracja klienta (`GET /api/config`), bez sekretów. */
export interface KonfiguracjaKlienta {
  wsPath: string;
  funkcje: { glos: boolean; tekst: boolean; wyszukiwanie: boolean };
  tts: {
    streaming: boolean;
    probkowanie: number;
    /** synteza mowy faktycznie działa (funkcja włączona i klucz obecny); false = usta z samego tekstu */
    dostepny: boolean;
  };
}

export interface OdpowiedzZdrowia {
  status: "ok";
  wersja: string;
  etap: string;
}
