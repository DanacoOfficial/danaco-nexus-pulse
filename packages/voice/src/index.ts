// @nexus-pulse/voice — klient audio przeglądarki: nagrywanie mikrofonu z wykrywaniem aktywności głosu (VAD),
// strumieniowanie wypowiedzi do backendu, odtwarzanie mowy (TTS) i analiza poziomu oraz widma dla wizualizatora.

export interface OpcjeNagrywania {
  /** wywoływane z fragmentem audio (base64) w trakcie mówienia */
  naFragment: (audioBase64: string) => void;
  /** wywoływane po wykryciu końca wypowiedzi (cisza) albo ręcznym zakończeniu */
  naKoniec: () => void;
  /** próg ciszy (RMS 0..1) i czas ciszy kończący wypowiedź w ms */
  progCiszy?: number;
  czasCiszyMs?: number;
}

function arrayBufferNaBase64(bufor: ArrayBuffer): string {
  let binarne = "";
  const bajty = new Uint8Array(bufor);
  for (let i = 0; i < bajty.length; i += 1) binarne += String.fromCharCode(bajty[i]!);
  return btoa(binarne);
}

/**
 * Zamienia widmo FFT (bajty 0..255) na `count` pasm 0..1 w skali logarytmicznej (domyślnie 90 Hz – 7 kHz),
 * z lekkim podbiciem wyższych pasm (głos ma mniej energii w górze widma).
 */
export function bandsFromSpectrum(
  spectrum: ArrayLike<number>,
  sampleRate: number,
  fftSize: number,
  count = 16,
): Float32Array {
  const out = new Float32Array(count);
  const hzPerBin = sampleRate / fftSize;
  const low = 90;
  const high = Math.min(7000, sampleRate / 2);
  for (let i = 0; i < count; i += 1) {
    const from = low * Math.pow(high / low, i / count);
    const to = low * Math.pow(high / low, (i + 1) / count);
    const a = Math.max(0, Math.floor(from / hzPerBin));
    const b = Math.min(spectrum.length - 1, Math.max(a, Math.ceil(to / hzPerBin)));
    let sum = 0;
    for (let k = a; k <= b; k += 1) sum += spectrum[k] ?? 0;
    const mean = sum / (b - a + 1) / 255;
    out[i] = Math.min(1, mean * (1 + (i / count) * 0.9) * 1.25);
  }
  return out;
}

/** Chwila startu odtwarzanego fragmentu mowy: zegar strony (performance.now) i długość dźwięku. */
export interface StartFragmentu {
  /** performance.now() w ms, kiedy dźwięk fragmentu faktycznie zabrzmi (z opóźnieniem wyjścia) */
  startMs: number;
  /** długość dźwięku w ms */
  czasMs: number;
}

export class KlientGlosu {
  private ctx: AudioContext | null = null;
  private strumien: MediaStream | null = null;
  private analizatorWej: AnalyserNode | null = null;
  private analizatorWyj: AnalyserNode | null = null;
  private poziomWyjscia = 0;
  private poziomWejscia = 0;
  private timerCiszy: number | null = null;
  private czyMowiono = false;
  private odtwarzane = new Set<AudioBufferSourceNode>();
  private kolejka: Promise<void> = Promise.resolve();
  /** fragmenty przyjęte do odtworzenia, a jeszcze nieskończone (dekodowanie + kolejka + granie) */
  private oczekujace = 0;
  /** wywoływane, gdy kolejka mowy opróżni się po odtworzeniu co najmniej jednego fragmentu */
  naKoniecOdtwarzania: (() => void) | null = null;

  /** Bramka mowy po stronie klienta: true od przyjęcia fragmentu do końca jego odtwarzania (także w kolejce). */
  get mowi(): boolean {
    return this.oczekujace > 0 || this.odtwarzane.size > 0;
  }

  /** Czy przeglądarka może teraz grać dźwięk (AudioContext działa; uśpiony bez gestu użytkownika = false). */
  get dzwiekDostepny(): boolean {
    return this.ctx?.state === "running";
  }

  /** Odblokowanie dźwięku przy geście użytkownika (klik, Enter) — przeglądarki usypiają AudioContext bez gestu. */
  odblokuj(): void {
    const ctx = this.zapewnijContext();
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  }

  /** Poziom głosu użytkownika z mikrofonu (0..1, wygładzony) — reakcja wizualizatora w nasłuchu. */
  get poziomUzytkownika(): number {
    if (!this.analizatorWej || !this.nagrywa) {
      this.poziomWejscia *= 0.9;
      return this.poziomWejscia;
    }
    const bufor = new Uint8Array(this.analizatorWej.fftSize);
    this.analizatorWej.getByteTimeDomainData(bufor);
    let suma = 0;
    for (let i = 0; i < bufor.length; i += 1) {
      const v = (bufor[i]! - 128) / 128;
      suma += v * v;
    }
    const rms = Math.sqrt(suma / bufor.length);
    this.poziomWejscia = this.poziomWejscia * 0.7 + Math.min(1, rms * 6) * 0.3;
    return this.poziomWejscia;
  }

  /** Bieżący poziom mowy asystenta (0..1) — do sterowania wizualizatorem. */
  get poziomMowy(): number {
    if (!this.analizatorWyj) return 0;
    const bufor = new Uint8Array(this.analizatorWyj.fftSize);
    this.analizatorWyj.getByteTimeDomainData(bufor);
    let suma = 0;
    for (let i = 0; i < bufor.length; i += 1) {
      const v = (bufor[i]! - 128) / 128;
      suma += v * v;
    }
    const rms = Math.sqrt(suma / bufor.length);
    this.poziomWyjscia = this.poziomWyjscia * 0.6 + Math.min(1, rms * 3) * 0.4;
    return this.poziomWyjscia;
  }

  private widmoWej: Uint8Array | null = null;
  private widmoWyj: Uint8Array | null = null;

  /**
   * Pasma widma aktywnego źródła: mikrofon, gdy trwa nagrywanie, w przeciwnym razie mowa asystenta.
   * Zwraca zera, gdy nic nie gra (wizualizator wtedy tylko oddycha).
   */
  pasma(ile = 16): Float32Array {
    const mikrofon = this.nagrywa && this.analizatorWej;
    const analizator = mikrofon ? this.analizatorWej : this.analizatorWyj;
    if (!analizator || !this.ctx || (!mikrofon && this.odtwarzane.size === 0)) return new Float32Array(ile);
    const bufor = mikrofon
      ? (this.widmoWej ??= new Uint8Array(analizator.frequencyBinCount))
      : (this.widmoWyj ??= new Uint8Array(analizator.frequencyBinCount));
    analizator.getByteFrequencyData(bufor as Uint8Array<ArrayBuffer>);
    return bandsFromSpectrum(bufor, this.ctx.sampleRate, analizator.fftSize, ile);
  }

  private zapewnijContext(): AudioContext {
    this.ctx ??= new AudioContext();
    this.analizatorWyj ??= this.ctx.createAnalyser();
    if (this.analizatorWyj) this.analizatorWyj.fftSize = 1024;
    return this.ctx;
  }

  /**
   * Nagrywa mikrofon jako surowe PCM 16-bit mono (LINEAR16) w częstotliwości `probkowanie` (domyślnie 16 kHz) —
   * format rozpoznawany przez Google STT i dostępny w każdej przeglądarce (także Safari/iOS, bez MediaRecorder/webm).
   * Kawałki ok. 250 ms trafiają do `naFragment` jako base64.
   */
  async nagrywaj(opcje: OpcjeNagrywania & { probkowanie?: number }): Promise<void> {
    const ctx = this.zapewnijContext();
    if (ctx.state === "suspended") await ctx.resume();
    this.strumien = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    });
    const zrodlo = ctx.createMediaStreamSource(this.strumien);
    this.analizatorWej = ctx.createAnalyser();
    this.analizatorWej.fftSize = 1024;
    zrodlo.connect(this.analizatorWej);

    const docelowa = opcje.probkowanie ?? 16000;
    const krokProbek = ctx.sampleRate / docelowa;
    const naKawalek = Math.round(docelowa / 4);
    let zebrane: number[] = [];
    let pozycja = 0;
    const wyslij = (): void => {
      if (zebrane.length === 0) return;
      const pcm = new Int16Array(zebrane.length);
      for (let i = 0; i < zebrane.length; i += 1)
        pcm[i] = Math.max(-32768, Math.min(32767, Math.round(zebrane[i]! * 32767)));
      zebrane = [];
      opcje.naFragment(arrayBufferNaBase64(pcm.buffer));
    };
    // ScriptProcessorNode działa wszędzie (AudioWorklet wymaga osobnego modułu i HTTPS z nagłówkami); mono, 4096 próbek
    const procesor = ctx.createScriptProcessor(4096, 1, 1);
    procesor.onaudioprocess = (e) => {
      const wej = e.inputBuffer.getChannelData(0);
      // decymacja ze średnią z okna (prosty filtr przeciw aliasingowi)
      while (pozycja < wej.length) {
        const od = Math.floor(pozycja);
        const doIdx = Math.min(wej.length, Math.floor(pozycja + krokProbek));
        let suma = 0;
        for (let i = od; i < doIdx; i += 1) suma += wej[i]!;
        zebrane.push(doIdx > od ? suma / (doIdx - od) : wej[od]!);
        pozycja += krokProbek;
      }
      pozycja -= wej.length;
      if (zebrane.length >= naKawalek) wyslij();
    };
    const cisza = ctx.createGain();
    cisza.gain.value = 0;
    zrodlo.connect(procesor);
    procesor.connect(cisza);
    cisza.connect(ctx.destination);
    this.zakonczRejestracje = () => {
      procesor.onaudioprocess = null;
      zrodlo.disconnect();
      procesor.disconnect();
      cisza.disconnect();
      wyslij();
      opcje.naKoniec();
    };
    this.nagrywa = true;
    this.czyMowiono = false;
    this.pilnujCiszy(opcje);
  }

  private nagrywa = false;
  private zakonczRejestracje: (() => void) | null = null;

  private pilnujCiszy(opcje: OpcjeNagrywania): void {
    const prog = opcje.progCiszy ?? 0.04;
    const czas = opcje.czasCiszyMs ?? 1200;
    const bufor = new Uint8Array(this.analizatorWej!.fftSize);
    const krok = (): void => {
      if (!this.nagrywa) return;
      this.analizatorWej!.getByteTimeDomainData(bufor);
      let suma = 0;
      for (let i = 0; i < bufor.length; i += 1) {
        const v = (bufor[i]! - 128) / 128;
        suma += v * v;
      }
      const rms = Math.sqrt(suma / bufor.length);
      if (rms > prog) {
        this.czyMowiono = true;
        if (this.timerCiszy) {
          clearTimeout(this.timerCiszy);
          this.timerCiszy = null;
        }
      } else if (this.czyMowiono && this.timerCiszy === null) {
        this.timerCiszy = window.setTimeout(() => this.zakonczNagrywanie(), czas);
      }
      requestAnimationFrame(krok);
    };
    requestAnimationFrame(krok);
  }

  zakonczNagrywanie(): void {
    if (this.timerCiszy) {
      clearTimeout(this.timerCiszy);
      this.timerCiszy = null;
    }
    if (this.nagrywa) {
      this.nagrywa = false;
      this.zakonczRejestracje?.();
      this.zakonczRejestracje = null;
    }
    this.strumien?.getTracks().forEach((t) => t.stop());
    this.strumien = null;
  }

  /** numer „pokolenia” kolejki — przerwanie mowy unieważnia fragmenty czekające jeszcze w kolejce */
  private pokolenie = 0;

  /**
   * Odtwarza fragment mowy (base64, OGG/Opus) po poprzednich fragmentach (kolejka), przez analizator amplitudy.
   * `naStart` dostaje chwilę, w której dźwięk zabrzmi, i jego długość (synchronizacja ust z tekstem zdania).
   * Zwraca false, gdy dźwięku nie da się zagrać (AudioContext uśpiony bez gestu, błąd dekodowania, przerwanie) —
   * wtedy usta prowadzi sam tekst.
   */
  async odtworz(audioBase64: string, naStart?: (s: StartFragmentu) => void): Promise<boolean> {
    const ctx = this.zapewnijContext();
    const moje = this.pokolenie;
    this.oczekujace += 1;
    try {
      if (ctx.state !== "running") {
        // bez gestu użytkownika przeglądarka nie wznowi dźwięku — nie czekamy dłużej niż chwilę
        await Promise.race([ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 300))]);
        // stan zmienia się asynchronicznie (resume) — TypeScript zawęził go przed await
        if ((ctx.state as AudioContextState) !== "running") return false;
      }
      const binarne = atob(audioBase64);
      const bufor = new Uint8Array(binarne.length);
      for (let i = 0; i < binarne.length; i += 1) bufor[i] = binarne.charCodeAt(i);
      const audioBufor = await ctx.decodeAudioData(bufor.buffer);
      let zagrano = false;
      const wKolejce = this.kolejka.then(
        () =>
          new Promise<void>((gotowe) => {
            if (moje !== this.pokolenie) {
              gotowe();
              return;
            }
            const zrodlo = ctx.createBufferSource();
            zrodlo.buffer = audioBufor;
            zrodlo.connect(this.analizatorWyj!);
            this.analizatorWyj!.connect(ctx.destination);
            this.odtwarzane.add(zrodlo);
            zrodlo.onended = () => {
              this.odtwarzane.delete(zrodlo);
              gotowe();
            };
            const opoznienieMs =
              ((ctx as AudioContext & { outputLatency?: number }).outputLatency ?? ctx.baseLatency ?? 0) * 1000;
            zrodlo.start();
            zagrano = true;
            naStart?.({ startMs: performance.now() + opoznienieMs, czasMs: audioBufor.duration * 1000 });
          }),
      );
      this.kolejka = wKolejce;
      await wKolejce;
      return zagrano;
    } catch {
      return false;
    } finally {
      this.oczekujace -= 1;
      if (this.oczekujace === 0 && this.odtwarzane.size === 0) this.naKoniecOdtwarzania?.();
    }
  }

  /** Przerywa mowę asystenta natychmiast (barge-in): zatrzymuje odtwarzane fragmenty i czyści kolejkę. */
  przerwijOdtwarzanie(): void {
    this.pokolenie += 1;
    for (const z of this.odtwarzane) {
      try {
        z.stop();
      } catch {
        /* źródło już zakończone */
      }
    }
    this.odtwarzane.clear();
    this.kolejka = Promise.resolve();
    this.poziomWyjscia = 0;
  }

  zamknij(): void {
    this.przerwijOdtwarzanie();
    this.zakonczNagrywanie();
    void this.ctx?.close();
    this.ctx = null;
  }
}
