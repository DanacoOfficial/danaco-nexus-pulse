// services/api — sesja rozmowy nad jednym połączeniem WebSocket: maszyna stanów, orkiestracja toru głosowego i
// tekstowego, obsługa przerwania mowy (barge-in). Jeden obiekt na połączenie.
import { randomUUID } from "node:crypto";
import type { WebSocket } from "ws";
import type {
  KodBledu,
  KomunikatKlienta,
  KomunikatSerwera,
  PlecAsystenta,
  StanAsystenta,
  UstawieniaRozmowy,
  ZrodloInternetowe,
} from "@nexus-ziko/contracts";
import { CONTRACT_VERSION } from "@nexus-ziko/contracts";
import { config } from "./config.js";
import { strumienOdpowiedzi, type Wiadomosc } from "./providers/model.js";
import { rozpoznaj } from "./providers/stt.js";
import { syntezuj, naJednostkiMowy } from "./providers/tts.js";
import { szukajWSieci } from "./providers/search.js";
import { rozpoznajNastroj } from "./providers/nastroj.js";
import { ConversationRecorder } from "./recorder.js";

const CUE_WYSZUKIWANIA =
  /\b(teraz|dzisiaj|aktualn|najnowsz|cena|kurs|pogoda|wynik|kiedy|ile kosztuje|co słychać|na żywo|wiadomości|godziny otwarcia|\d{4})\b/i;

function potrzebaWyszukiwania(tekst: string): boolean {
  if (!config.funkcje.wyszukiwanie) return false;
  return CUE_WYSZUKIWANIA.test(tekst) || /https?:\/\//.test(tekst);
}

export class NexusSesja {
  private readonly id = randomUUID();
  private seq = 0;
  private stan: StanAsystenta = "bezczynny";
  private plec: PlecAsystenta = config.google.tts.domyslnaPlec;
  private readonly historia: Wiadomosc[] = [{ rola: "system", tresc: config.model.systemPrompt() }];
  private fragmentyAudio: string[] = [];
  // Klient wysyła surowe PCM 16-bit mono (LINEAR16) w kawałkach; częstotliwość z NEXUS_ZIKO_STT_SAMPLE_RATE.
  private kodowanieAudio = "LINEAR16";
  private probkowanieAudio = config.google.stt.probkowanie;
  private biezacaTura: AbortController | null = null;
  private liczbaWiadomosci = 0;
  private readonly recorder: ConversationRecorder;
  private customInstruction = "";
  private searchAllowed = true;
  private mode: "text" | "voice" = "text";
  private savedAnnounced = false;

  constructor(
    private readonly gniazdo: WebSocket,
    cookie?: string,
    recorder?: ConversationRecorder,
  ) {
    this.recorder = recorder ?? new ConversationRecorder({ cookie });
  }

  rozpocznij(): void {
    this.wyslij("sesja.gotowa", { sesjaId: this.id, wersjaKontraktu: CONTRACT_VERSION });
    this.ustawStan("bezczynny");
  }

  async obsluz(komunikat: KomunikatKlienta): Promise<void> {
    switch (komunikat.typ) {
      case "sesja.start":
        this.historia.length = 1;
        this.mode = komunikat.dane.tryb === "glos" ? "voice" : "text";
        this.applySettings(komunikat.dane.settings);
        this.ustawPlec(komunikat.dane.plec ?? config.google.tts.domyslnaPlec);
        if (!komunikat.dane.conversationId) {
          this.recorder.reset();
          this.savedAnnounced = false;
          this.liczbaWiadomosci = 0;
        }
        await this.resumeConversation(komunikat.dane.conversationId);
        this.ustawStan("bezczynny");
        return;
      case "sesja.plec":
        this.ustawPlec(komunikat.dane.plec);
        return;
      case "glos.fragment":
        this.ustawStan("nasluch");
        this.fragmentyAudio.push(komunikat.dane.audio);
        return;
      case "glos.koniec":
        return this.zakonczGlos();
      case "tekst.wiadomosc":
        return this.turaUzytkownika(komunikat.dane.tresc.slice(0, config.limity.maxDlugoscTekstu));
      case "sterowanie.przerwij":
        this.przerwij();
        return;
      case "glos.odtworzono":
        this.koniecOdtwarzania?.();
        return;
      case "sesja.ack":
        return;
    }
  }

  zamknij(): void {
    this.przerwij();
  }

  /** Płeć asystenta: głos TTS i prompt systemowy (formy gramatyczne); historia rozmowy zostaje. */
  private ustawPlec(plec: PlecAsystenta): void {
    this.plec = plec;
    this.historia[0] = { rola: "system", tresc: this.systemPrompt() };
  }

  /** Prompt systemowy dla bieżącej płci z dołączoną własną instrukcją użytkownika (jeśli jest). */
  private systemPrompt(): string {
    const base = this.plec === "k" ? config.model.systemPromptK() : config.model.systemPrompt();
    return this.customInstruction ? `${base}\n\nWłasna instrukcja użytkownika (stosuj, o ile nie narusza zasad bezpieczeństwa):\n${this.customInstruction}` : base;
  }

  private applySettings(settings: UstawieniaRozmowy | undefined): void {
    this.customInstruction = typeof settings?.customInstruction === "string" ? settings.customInstruction.trim().slice(0, 600) : "";
    this.searchAllowed = settings?.webSearch !== false;
    this.recorder.setEnabled(settings?.saveHistory !== false);
  }

  /** Wznawia zapisaną rozmowę: ostatnie wiadomości wracają do historii modelu. */
  private async resumeConversation(conversationId: string | undefined): Promise<void> {
    if (!conversationId) return;
    const stored = await this.recorder.resume(conversationId);
    if (!stored) return;
    this.savedAnnounced = true;
    for (const message of stored) this.historia.push({ rola: message.role === "user" ? "uzytkownik" : "asystent", tresc: message.text });
    this.liczbaWiadomosci = stored.filter((m) => m.role === "user").length;
    this.wyslij("conversation.saved", { conversationId });
  }

  /** Zapis wiadomości na koncie (jeśli użytkownik jest zalogowany i zapis jest włączony); pierwsza wiadomość tworzy rozmowę. */
  private async persist(role: "user" | "assistant", text: string, sources?: ZrodloInternetowe[]): Promise<void> {
    const id = await this.recorder.ensure(this.mode, this.plec);
    if (!id) return;
    if (!this.savedAnnounced) {
      this.savedAnnounced = true;
      this.wyslij("conversation.saved", { conversationId: id });
    }
    await this.recorder.record(
      role,
      text,
      sources?.map((z) => ({ title: z.tytul, url: z.url, snippet: z.fragment })),
    );
  }

  // --- tor głosowy ---

  private async zakonczGlos(): Promise<void> {
    // każdy kawałek jest osobno zakodowany base64 — sklejamy bajty, nie napisy
    const audio = Buffer.concat(this.fragmentyAudio.map((f) => Buffer.from(f, "base64"))).toString("base64");
    this.fragmentyAudio = [];
    if (!audio) return;
    try {
      const wynik = await rozpoznaj(audio, this.kodowanieAudio, this.probkowanieAudio, this.sygnalNowejTury());
      if (!wynik.tekst) {
        this.ustawStan("bezczynny");
        return;
      }
      this.wyslij("transkrypcja", { tekst: wynik.tekst, czesciowa: false });
      await this.turaUzytkownika(wynik.tekst);
    } catch (blad) {
      this.blad("glos_niedostepny", "Nie udało się rozpoznać mowy.", blad);
    }
  }

  // --- tura rozmowy (wspólna dla głosu i tekstu) ---

  private async turaUzytkownika(tresc: string): Promise<void> {
    if (!tresc.trim()) return;
    if (this.liczbaWiadomosci >= config.limity.maxWiadomosciNaSesje) {
      this.blad("limit_przekroczony", "Osiągnięto limit wiadomości w tej sesji.");
      return;
    }
    this.liczbaWiadomosci += 1;
    this.historia.push({ rola: "uzytkownik", tresc });
    void this.persist("user", tresc);
    const sygnal = this.sygnalNowejTury();
    // reakcja twarzy na to, co powiedział użytkownik (zanim przyjdzie odpowiedź)
    this.wyslij("emocja", rozpoznajNastroj(tresc, "uzytkownik"));

    try {
      let zrodla: ZrodloInternetowe[] = [];
      if (this.searchAllowed && potrzebaWyszukiwania(tresc)) {
        this.ustawStan("myslenie");
        zrodla = await szukajWSieci(tresc, sygnal);
        if (zrodla.length > 0) {
          const kontekst = zrodla
            .map((z, i) => `[${i + 1}] ${z.tytul} — ${z.url}\n${z.fragment ?? ""}`)
            .join("\n\n");
          this.historia.push({
            rola: "system",
            tresc: `Wyniki wyszukiwania w internecie (użyj, jeśli pomocne, i podaj źródło):\n${kontekst}`,
          });
        }
      }

      this.ustawStan("myslenie");
      let pelna = "";
      let buforZdania = "";
      let tonWyslany = false;
      let pierwszeWyslane = false;
      let blokMowy = "";
      for await (const fragment of strumienOdpowiedzi(this.historia, sygnal)) {
        if (sygnal.aborted) return;
        if (!fragment) continue;
        pelna += fragment;
        buforZdania += fragment;
        this.wyslij("odpowiedz.fragment", { tekst: fragment });
        const zdania = naJednostkiMowy(buforZdania);
        if (zdania.length > 1) {
          const gotowe = zdania.slice(0, -1);
          buforZdania = zdania[zdania.length - 1] ?? "";
          if (!tonWyslany) {
            // ton odpowiedzi z pierwszych zdań — twarz zmienia wyraz, zanim skończy mówić; neutralny ton nie
            // kasuje reakcji na pytanie użytkownika (klient wygasza nastrój sam)
            const ton = rozpoznajNastroj(gotowe.join(" "), "asystent");
            if (ton.intensywnosc > 0) this.wyslij("emocja", ton);
            tonWyslany = true;
          }
          for (const zdanie of gotowe) {
            if (!pierwszeWyslane) {
              this.mow(zdanie, sygnal);
              pierwszeWyslane = true;
              continue;
            }
            blokMowy = blokMowy ? `${blokMowy} ${zdanie}` : zdanie;
            if (blokMowy.length >= config.google.tts.grupaZnakow) {
              this.mow(blokMowy, sygnal);
              blokMowy = "";
            }
          }
        }
      }
      if (!tonWyslany) {
        const ton = rozpoznajNastroj(pelna, "asystent");
        if (ton.intensywnosc > 0) this.wyslij("emocja", ton);
      }
      const reszta = [blokMowy, buforZdania.trim()].filter(Boolean).join(" ");
      if (reszta) this.mow(reszta, sygnal);
      await this.kolejkaMowy;

      this.historia.push({ rola: "asystent", tresc: pelna });
      void this.persist("assistant", pelna, zrodla);
      this.wyslij("odpowiedz.koniec", zrodla.length > 0 ? { zrodla } : {});
      // „mowa” trwa do końca odtwarzania u klienta (glos.odtworzono), nie do wysłania ostatniego fragmentu audio;
      // limit czasu chroni przed klientem, który nie zgłosi końca (stara wersja, zamknięta karta)
      if (this.znakiMowyWTurze > 0) await this.czekajNaOdtworzenie(sygnal);
      if (sygnal.aborted) return;
      this.ustawStan("bezczynny");
    } catch (blad) {
      if (!sygnal.aborted) {
        const kod = (blad as { kod?: number }).kod;
        if (kod === 429 || kod === 529) {
          this.blad("model_przeciazony", "Asystent ma teraz dużo rozmów. Spróbuj ponownie za chwilę.", blad);
        } else {
          this.blad("model_niedostepny", "Asystent jest chwilowo niedostępny.", blad);
        }
      }
    }
  }

  private kolejkaMowy: Promise<void> = Promise.resolve();
  /** liczba znaków tekstu wysłanego jako audio w bieżącej turze (0 = tura bez dźwięku) */
  private znakiMowyWTurze = 0;
  private koniecOdtwarzania: (() => void) | null = null;

  /** Czeka na glos.odtworzono od klienta; limit: ok. 11 znaków/s mowy + zapas, najwyżej 2 min. */
  private czekajNaOdtworzenie(sygnal: AbortSignal): Promise<void> {
    const limitMs = Math.min(120_000, config.limity.zapasOdtwarzaniaMs + this.znakiMowyWTurze * 90);
    return new Promise<void>((gotowe) => {
      const koniec = (): void => {
        clearTimeout(zegar);
        sygnal.removeEventListener("abort", koniec);
        if (this.koniecOdtwarzania === koniec) this.koniecOdtwarzania = null;
        this.znakiMowyWTurze = 0;
        gotowe();
      };
      const zegar = setTimeout(koniec, limitMs);
      sygnal.addEventListener("abort", koniec, { once: true });
      this.koniecOdtwarzania = koniec;
    });
  }

  /** Zleca syntezę zdania od razu (bez czekania na poprzednie), a fragmenty audio wysyła w kolejności zdań. */
  private mow(tekst: string, sygnal: AbortSignal): void {
    if (sygnal.aborted || !config.funkcje.glos) return;
    const synteza = syntezuj(tekst, sygnal, this.plec === "k" ? config.google.tts.glosK : config.google.tts.glos).catch(
      () => null, // brak głosu nie przerywa rozmowy — tekst i tak dociera do klienta
    );
    this.kolejkaMowy = this.kolejkaMowy.then(async () => {
      const fragment = await synteza;
      if (sygnal.aborted || !fragment) return;
      this.ustawStan("mowa");
      this.znakiMowyWTurze += fragment.tekst.length;
      // tekst zdania razem z dźwiękiem: klient liczy z niego wizemy ust, a czas bierze z długości audio
      this.wyslij("glos.fragment", { audio: fragment.audioBase64, probkowanie: fragment.probkowanie, tekst: fragment.tekst });
    });
  }

  // --- sterowanie ---

  private przerwij(): void {
    this.biezacaTura?.abort();
    this.biezacaTura = null;
    this.fragmentyAudio = [];
    this.ustawStan("bezczynny");
  }

  private sygnalNowejTury(): AbortSignal {
    this.biezacaTura?.abort();
    this.znakiMowyWTurze = 0;
    this.biezacaTura = new AbortController();
    return this.biezacaTura.signal;
  }

  private ustawStan(stan: StanAsystenta): void {
    if (this.stan === stan) return;
    this.stan = stan;
    this.wyslij("stan", { stan });
  }

  private blad(kod: KodBledu, opis: string, przyczyna?: unknown): void {
    if (przyczyna) this.gniazdo.emit("error-log", przyczyna);
    this.wyslij("blad", { kod, opis });
    this.ustawStan("bezczynny");
  }

  private wyslij<T extends KomunikatSerwera["typ"]>(
    typ: T,
    dane: Extract<KomunikatSerwera, { typ: T }>["dane"],
  ): void {
    if (this.gniazdo.readyState !== this.gniazdo.OPEN) return;
    const koperta = { typ, id: randomUUID(), seq: ++this.seq, ts: Date.now(), dane };
    this.gniazdo.send(JSON.stringify(koperta));
  }
}
