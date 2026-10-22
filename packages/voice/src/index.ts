// @nexus-ziko/voice — klient audio przeglądarki: nagrywanie mikrofonu z wykrywaniem aktywności głosu (VAD),
// strumieniowanie wypowiedzi do backendu, odtwarzanie mowy (TTS) i analiza amplitudy do synchronizacji ust twarzy 3D.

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

export class KlientGlosu {
  private ctx: AudioContext | null = null;
  private strumien: MediaStream | null = null;
  private analizatorWej: AnalyserNode | null = null;
  private analizatorWyj: AnalyserNode | null = null;
  private poziomWyjscia = 0;
  private timerCiszy: number | null = null;
  private czyMowiono = false;
  private odtwarzane = new Set<AudioBufferSourceNode>();
  private kolejka: Promise<void> = Promise.resolve();

  /** Bieżący poziom mowy asystenta (0..1) — do sterowania otwarciem ust twarzy 3D. */
  get poziomUst(): number {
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
      for (let i = 0; i < zebrane.length; i += 1) pcm[i] = Math.max(-32768, Math.min(32767, Math.round(zebrane[i]! * 32767)));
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

  /** Odtwarza fragment mowy (base64, OGG/Opus) po poprzednich fragmentach (kolejka), przez analizator amplitudy. */
  async odtworz(audioBase64: string): Promise<void> {
    const ctx = this.zapewnijContext();
    const binarne = atob(audioBase64);
    const bufor = new Uint8Array(binarne.length);
    for (let i = 0; i < binarne.length; i += 1) bufor[i] = binarne.charCodeAt(i);
    const audioBufor = await ctx.decodeAudioData(bufor.buffer);
    this.kolejka = this.kolejka.then(
      () =>
        new Promise<void>((gotowe) => {
          const zrodlo = ctx.createBufferSource();
          zrodlo.buffer = audioBufor;
          zrodlo.connect(this.analizatorWyj!);
          this.analizatorWyj!.connect(ctx.destination);
          this.odtwarzane.add(zrodlo);
          zrodlo.onended = () => {
            this.odtwarzane.delete(zrodlo);
            gotowe();
          };
          zrodlo.start();
        }),
    );
    await this.kolejka;
  }

  /** Przerywa mowę asystenta natychmiast (barge-in): zatrzymuje odtwarzane fragmenty i czyści kolejkę. */
  przerwijOdtwarzanie(): void {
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
