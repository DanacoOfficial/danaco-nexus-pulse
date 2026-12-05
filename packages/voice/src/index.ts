// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/voice/src/index.ts
// Responsibility:   Browser audio client: records the microphone as PCM chunks with silence detection, plays queued speech and exposes levels and spectrum bands.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// @nexus-pulse/voice — klient audio przeglądarki: nagrywanie mikrofonu z wykrywaniem aktywności głosu (VAD),
// strumieniowanie wypowiedzi do backendu, odtwarzanie mowy (TTS) i analiza poziomu oraz widma dla wizualizatora.

export interface RecordingOptions {
  /** Funkcja jest wywoływana z fragmentem audio (base64) w trakcie mówienia. */
  onFragment: (audioBase64: string) => void;
  /** Funkcja jest wywoływana po wykryciu końca wypowiedzi (cisza) albo ręcznym zakończeniu. */
  onEnd: () => void;
  /** Określa próg ciszy (RMS 0..1) i czas ciszy kończący wypowiedź w ms. */
  silenceThreshold?: number;
  silenceMs?: number;
}

/** Parametry nagrywania, które aplikacja przekazuje z konfiguracji. */
export interface CaptureOptions {
  /** Określa częstotliwość próbkowania wysyłanego PCM (Hz); serwer rozpoznawania mowy wymaga tej wartości. */
  sampleRate: number;
  /** Określa rozmiar bufora ScriptProcessorNode w próbkach (potęga dwójki od 256 do 16384); domyślnie 4096. */
  bufferSize?: number;
  /** Określa długość fragmentu wysyłanego do serwera w ms; domyślnie 250. */
  chunkMs?: number;
}

/** Parametry klienta audio są przekazywane z konfiguracji aplikacji. */
export interface VoiceClientOptions {
  /** Określa, jak długo czekać na wznowienie uśpionego AudioContext przed odtwarzaniem (ms); domyślnie 300. */
  resumeTimeoutMs?: number;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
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

/** Chwila startu odtwarzanego fragmentu mowy zawiera zegar strony (performance.now) i długość dźwięku. */
export interface FragmentStart {
  /** Zawiera wartość performance.now() w ms z chwili, w której dźwięk fragmentu faktycznie zabrzmi (z opóźnieniem wyjścia). */
  startMs: number;
  /** Zawiera długość dźwięku w ms. */
  timeMs: number;
}

export class VoiceClient {
  constructor(private readonly options: VoiceClientOptions = {}) {}

  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private inputAnalyser: AnalyserNode | null = null;
  private outputAnalyser: AnalyserNode | null = null;
  private outputLevel = 0;
  private inputLevel = 0;
  private silenceTimer: number | null = null;
  private hasSpoken = false;
  private played = new Set<AudioBufferSourceNode>();
  private queue: Promise<void> = Promise.resolve();
  /** Zawiera fragmenty przyjęte do odtworzenia, a jeszcze nieskończone (dekodowanie + kolejka + granie). */
  private pending = 0;
  /** Funkcja jest wywoływana, gdy kolejka mowy opróżni się po odtworzeniu co najmniej jednego fragmentu. */
  onPlaybackEnd: (() => void) | null = null;

  /** Zwraca true od przyjęcia fragmentu do końca jego odtwarzania, także w kolejce (stan mowy po stronie klienta). */
  get speaks(): boolean {
    return this.pending > 0 || this.played.size > 0;
  }

  /** Czy przeglądarka może teraz grać dźwięk (AudioContext działa; uśpiony bez gestu użytkownika = false). */
  get audioAvailable(): boolean {
    return this.ctx?.state === "running";
  }

  /** Odblokowanie dźwięku przy geście użytkownika (klik, Enter) — przeglądarki usypiają AudioContext bez gestu. */
  unlock(): void {
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  }

  /** Zawiera poziom głosu użytkownika z mikrofonu (0..1, wygładzony), czyli reakcję wizualizatora w nasłuchu. */
  get userLevel(): number {
    if (!this.inputAnalyser || !this.recording) {
      this.inputLevel *= 0.9;
      return this.inputLevel;
    }
    const buffer = new Uint8Array(this.inputAnalyser.fftSize);
    this.inputAnalyser.getByteTimeDomainData(buffer);
    let sum = 0;
    for (let i = 0; i < buffer.length; i += 1) {
      const v = (buffer[i]! - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buffer.length);
    this.inputLevel = this.inputLevel * 0.7 + Math.min(1, rms * 6) * 0.3;
    return this.inputLevel;
  }

  /** Zawiera bieżący poziom mowy asystenta (0..1), który steruje wizualizatorem. */
  get speechLevel(): number {
    if (!this.outputAnalyser) return 0;
    const buffer = new Uint8Array(this.outputAnalyser.fftSize);
    this.outputAnalyser.getByteTimeDomainData(buffer);
    let sum = 0;
    for (let i = 0; i < buffer.length; i += 1) {
      const v = (buffer[i]! - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buffer.length);
    this.outputLevel = this.outputLevel * 0.6 + Math.min(1, rms * 3) * 0.4;
    return this.outputLevel;
  }

  private inputSpectrum: Uint8Array | null = null;
  private outputSpectrum: Uint8Array | null = null;

  /**
   * Pasma widma aktywnego źródła: mikrofon, gdy trwa nagrywanie, w przeciwnym razie mowa asystenta.
   * Zwraca zera, gdy nic nie gra (wizualizator wtedy tylko oddycha).
   */
  bands(count = 16): Float32Array {
    const microphone = this.recording && this.inputAnalyser;
    const analyser = microphone ? this.inputAnalyser : this.outputAnalyser;
    if (!analyser || !this.ctx || (!microphone && this.played.size === 0)) return new Float32Array(count);
    const buffer = microphone
      ? (this.inputSpectrum ??= new Uint8Array(analyser.frequencyBinCount))
      : (this.outputSpectrum ??= new Uint8Array(analyser.frequencyBinCount));
    analyser.getByteFrequencyData(buffer as Uint8Array<ArrayBuffer>);
    return bandsFromSpectrum(buffer, this.ctx.sampleRate, analyser.fftSize, count);
  }

  private ensureContext(): AudioContext {
    this.ctx ??= new AudioContext();
    this.outputAnalyser ??= this.ctx.createAnalyser();
    if (this.outputAnalyser) this.outputAnalyser.fftSize = 1024;
    return this.ctx;
  }

  /**
   * Nagrywa mikrofon jako surowe PCM 16-bit mono (LINEAR16) w częstotliwości `sampleRate` (domyślnie 16 kHz) —
   * format rozpoznawany przez Google STT i dostępny w każdej przeglądarce (także Safari/iOS, bez MediaRecorder/webm).
   * Kawałki o długości około `chunkMs` ms (domyślnie 250) trafiają do `onFragment` jako base64.
   */
  async record(options: RecordingOptions & CaptureOptions): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") await ctx.resume();
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    });
    const source = ctx.createMediaStreamSource(this.stream);
    this.inputAnalyser = ctx.createAnalyser();
    this.inputAnalyser.fftSize = 1024;
    source.connect(this.inputAnalyser);

    const targetRate = options.sampleRate;
    const sampleStep = ctx.sampleRate / targetRate;
    const onChunk = Math.round((targetRate * (options.chunkMs ?? 250)) / 1000);
    let collected: number[] = [];
    let position = 0;
    const send = (): void => {
      if (collected.length === 0) return;
      const pcm = new Int16Array(collected.length);
      for (let i = 0; i < collected.length; i += 1)
        pcm[i] = Math.max(-32768, Math.min(32767, Math.round(collected[i]! * 32767)));
      collected = [];
      options.onFragment(arrayBufferToBase64(pcm.buffer));
    };
    // ScriptProcessorNode działa wszędzie (AudioWorklet wymaga osobnego modułu i HTTPS z nagłówkami), więc używamy mono i 4096 próbek.
    const processor = ctx.createScriptProcessor(options.bufferSize ?? 4096, 1, 1);
    processor.onaudioprocess = (e) => {
      const input = e.inputBuffer.getChannelData(0);
      // Decymacja ze średnią z okna działa jak prosty filtr przeciw aliasingowi.
      while (position < input.length) {
        const startIndex = Math.floor(position);
        const endIndex = Math.min(input.length, Math.floor(position + sampleStep));
        let sum = 0;
        for (let i = startIndex; i < endIndex; i += 1) sum += input[i]!;
        collected.push(endIndex > startIndex ? sum / (endIndex - startIndex) : input[startIndex]!);
        position += sampleStep;
      }
      position -= input.length;
      if (collected.length >= onChunk) send();
    };
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(ctx.destination);
    this.finishRegistration = () => {
      processor.onaudioprocess = null;
      source.disconnect();
      processor.disconnect();
      silentGain.disconnect();
      send();
      options.onEnd();
    };
    this.recording = true;
    this.hasSpoken = false;
    this.watchSilence(options);
  }

  private recording = false;
  private finishRegistration: (() => void) | null = null;

  private watchSilence(options: RecordingOptions): void {
    const prog = options.silenceThreshold ?? 0.04;
    const time = options.silenceMs ?? 1200;
    const buffer = new Uint8Array(this.inputAnalyser!.fftSize);
    const step = (): void => {
      if (!this.recording) return;
      this.inputAnalyser!.getByteTimeDomainData(buffer);
      let sum = 0;
      for (let i = 0; i < buffer.length; i += 1) {
        const v = (buffer[i]! - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / buffer.length);
      if (rms > prog) {
        this.hasSpoken = true;
        if (this.silenceTimer) {
          clearTimeout(this.silenceTimer);
          this.silenceTimer = null;
        }
      } else if (this.hasSpoken && this.silenceTimer === null) {
        this.silenceTimer = window.setTimeout(() => this.finishRecording(), time);
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  finishRecording(): void {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.recording) {
      this.recording = false;
      this.finishRegistration?.();
      this.finishRegistration = null;
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  /** Zawiera numer „pokolenia” kolejki; przerwanie mowy unieważnia fragmenty czekające jeszcze w kolejce. */
  private generation = 0;

  /**
   * Odtwarza fragment mowy (base64, OGG/Opus) po poprzednich fragmentach (kolejka), przez analizator amplitudy.
   * `naStart` dostaje chwilę, w której dźwięk zabrzmi, i jego długość (synchronizacja ust z tekstem zdania).
   * Zwraca false, gdy dźwięku nie da się zagrać (AudioContext uśpiony bez gestu, błąd dekodowania, przerwanie) —
   * wtedy usta prowadzi sam tekst.
   */
  async play(audioBase64: string, onStart?: (s: FragmentStart) => void): Promise<boolean> {
    const ctx = this.ensureContext();
    const ownGeneration = this.generation;
    this.pending += 1;
    try {
      if (ctx.state !== "running") {
        // Bez gestu użytkownika przeglądarka nie wznowi dźwięku, więc nie czekamy dłużej niż chwilę.
        await Promise.race([
          ctx.resume().catch(() => undefined),
          new Promise((r) => setTimeout(r, this.options.resumeTimeoutMs ?? 300)),
        ]);
        // Stan zmienia się asynchronicznie (resume), a TypeScript zawęził go przed await.
        if ((ctx.state as AudioContextState) !== "running") return false;
      }
      const binary = atob(audioBase64);
      const buffer = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) buffer[i] = binary.charCodeAt(i);
      const audioBuffer = await ctx.decodeAudioData(buffer.buffer);
      let played = false;
      const queued = this.queue.then(
        () =>
          new Promise<void>((ready) => {
            if (ownGeneration !== this.generation) {
              ready();
              return;
            }
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(this.outputAnalyser!);
            this.outputAnalyser!.connect(ctx.destination);
            this.played.add(source);
            source.onended = () => {
              this.played.delete(source);
              ready();
            };
            const delayMs =
              ((ctx as AudioContext & { outputLatency?: number }).outputLatency ?? ctx.baseLatency ?? 0) * 1000;
            source.start();
            played = true;
            onStart?.({ startMs: performance.now() + delayMs, timeMs: audioBuffer.duration * 1000 });
          }),
      );
      this.queue = queued;
      await queued;
      return played;
    } catch {
      return false;
    } finally {
      this.pending -= 1;
      if (this.pending === 0 && this.played.size === 0) this.onPlaybackEnd?.();
    }
  }

  /** Przerywa mowę asystenta natychmiast (barge-in): zatrzymuje odtwarzane fragmenty i czyści kolejkę. */
  interruptPlayback(): void {
    this.generation += 1;
    for (const z of this.played) {
      try {
        z.stop();
      } catch {
        /* Źródło jest już zakończone. */
      }
    }
    this.played.clear();
    this.queue = Promise.resolve();
    this.outputLevel = 0;
  }

  close(): void {
    this.interruptPlayback();
    this.finishRecording();
    void this.ctx?.close();
    this.ctx = null;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
