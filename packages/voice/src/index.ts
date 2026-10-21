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
  private rejestrator: MediaRecorder | null = null;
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

  async nagrywaj(opcje: OpcjeNagrywania): Promise<void> {
    const ctx = this.zapewnijContext();
    this.strumien = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const zrodlo = ctx.createMediaStreamSource(this.strumien);
    this.analizatorWej = ctx.createAnalyser();
    this.analizatorWej.fftSize = 1024;
    zrodlo.connect(this.analizatorWej);

    this.rejestrator = new MediaRecorder(this.strumien, { mimeType: "audio/webm;codecs=opus" });
    this.rejestrator.ondataavailable = async (e) => {
      if (e.data.size > 0) opcje.naFragment(arrayBufferNaBase64(await e.data.arrayBuffer()));
    };
    this.rejestrator.onstop = () => opcje.naKoniec();
    this.rejestrator.start(250);
    this.czyMowiono = false;
    this.pilnujCiszy(opcje);
  }

  private pilnujCiszy(opcje: OpcjeNagrywania): void {
    const prog = opcje.progCiszy ?? 0.04;
    const czas = opcje.czasCiszyMs ?? 1200;
    const bufor = new Uint8Array(this.analizatorWej!.fftSize);
    const krok = (): void => {
      if (!this.rejestrator || this.rejestrator.state !== "recording") return;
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
    if (this.rejestrator && this.rejestrator.state !== "inactive") this.rejestrator.stop();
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
