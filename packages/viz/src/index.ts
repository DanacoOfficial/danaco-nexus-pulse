// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/viz/src/index.ts
// Responsibility:   WebGL voice visualizer renderer: takes a canvas and level and band readers, draws each frame and returns a handle to stop it.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// @nexus-pulse/viz — wizualizator głosu Nexus: animacja WebGL reagująca na mikrofon i mowę asystenta.
// Renderer jest niezależny od Reacta: dostaje płótno oraz funkcje odczytu poziomów i pasm widma co klatkę.
import { FRAGMENT, VERTEX } from "./shader.js";
import { stepWeights, WEIGHTS_START, smoothBands, smoothLevel, type VizState, type StateWeights } from "./state.js";

export { stepWeights, approach, smoothBands, smoothLevel, WEIGHTS_START } from "./state.js";
export type { VizState, StateWeights } from "./state.js";

/** Określa liczbę pasm widma przekazywanych do shadera. */
export const BAND_COUNT = 16;

export interface SignalSource {
  /** Określa bieżący stan rozmowy. */
  state: () => VizState;
  /** Zawiera poziom głosu użytkownika z mikrofonu (0..1). */
  inputLevel: () => number;
  /** Zawiera poziom mowy asystenta (0..1). */
  outputLevel: () => number;
  /** Zawiera pasma widma aktywnego źródła (długość BAND_COUNT, 0..1). */
  bands: () => ArrayLike<number>;
}

export interface RendererOptions {
  /** Zmniejsza ruch tła i falowania (preferencja użytkownika). */
  reducedMotion?: boolean;
  /** Określa maksymalny stosunek pikseli urządzenia (domyślnie 1,5). */
  maxDpr?: number;
}

/** Czy przeglądarka udostępnia WebGL (bez tworzenia kontekstu na stałe). */
export function webglAvailable(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl") ?? c.getContext("experimental-webgl"));
  } catch {
    return false;
  }
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error("Brak shadera");
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s) ?? "";
    gl.deleteShader(s);
    throw new Error(`Shader: ${log}`);
  }
  return s;
}

export class VizRenderer {
  private readonly gl: WebGLRenderingContext;
  private readonly program: WebGLProgram;
  private readonly buffer: WebGLBuffer;
  private readonly texture: WebGLTexture;
  private readonly locations: Record<string, WebGLUniformLocation | null> = {};
  private weights: StateWeights = { ...WEIGHTS_START };
  private levelIn = 0;
  private levelOut = 0;
  private readonly bands = new Float32Array(BAND_COUNT);
  private readonly bandBytes = new Uint8Array(BAND_COUNT);
  private frame = 0;
  private last = 0;
  private time = 0;
  private running = false;
  private readonly onContextLost = (e: Event): void => {
    e.preventDefault();
    this.stop();
  };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly source: SignalSource,
    private readonly options: RendererOptions = {},
  ) {
    const gl = (canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" }) ??
      canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) throw new Error("Brak WebGL");
    this.gl = gl;
    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const p = gl.createProgram();
    if (!p) throw new Error("Brak programu");
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Program: ${gl.getProgramInfoLog(p) ?? ""}`);
    this.program = p;
    gl.useProgram(p);

    const b = gl.createBuffer();
    if (!b) throw new Error("Brak bufora");
    this.buffer = b;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const positionLocation = gl.getAttribLocation(p, "aPos");
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    if (!texture) throw new Error("Brak tekstury");
    this.texture = texture;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, BAND_COUNT, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, this.bandBytes);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    for (const n of ["uRes", "uT", "uMotion", "uIdle", "uListen", "uThink", "uSpeak", "uIn", "uOut", "uBands"]) {
      this.locations[n] = gl.getUniformLocation(p, n);
    }
    gl.uniform1i(this.locations.uBands ?? null, 0);
    canvas.addEventListener("webglcontextlost", this.onContextLost);
  }

  /** Dopasowuje rozmiar bufora do rozmiaru elementu i gęstości pikseli. */
  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, this.options.maxDpr ?? 1.5);
    const w = Math.max(2, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(2, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const step = (ts: number): void => {
      if (!this.running) return;
      const dt = Math.min(0.1, Math.max(0.001, (ts - this.last) / 1000));
      this.last = ts;
      this.draw(dt);
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  /** Jedna klatka (wywoływana pętlą; publiczna dla testów i zrzutów). */
  draw(dt: number): void {
    const gl = this.gl;
    this.time += dt;
    this.weights = stepWeights(this.weights, this.source.state(), dt);
    this.levelIn = smoothLevel(this.levelIn, this.source.inputLevel(), dt);
    this.levelOut = smoothLevel(this.levelOut, this.source.outputLevel(), dt);
    smoothBands(this.bands, this.source.bands(), dt);
    for (let i = 0; i < BAND_COUNT; i += 1)
      this.bandBytes[i] = Math.round(Math.max(0, Math.min(1, this.bands[i] ?? 0)) * 255);
    this.resize();
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BAND_COUNT, 1, gl.LUMINANCE, gl.UNSIGNED_BYTE, this.bandBytes);
    const u = this.locations;
    gl.uniform2f(u.uRes ?? null, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uT ?? null, this.time);
    gl.uniform1f(u.uMotion ?? null, this.options.reducedMotion ? 0.3 : 1);
    gl.uniform1f(u.uIdle ?? null, this.weights.idle);
    gl.uniform1f(u.uListen ?? null, this.weights.listening);
    gl.uniform1f(u.uThink ?? null, this.weights.thinking);
    gl.uniform1f(u.uSpeak ?? null, this.weights.speaking);
    gl.uniform1f(u.uIn ?? null, this.levelIn);
    gl.uniform1f(u.uOut ?? null, this.levelOut);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  destroy(): void {
    this.stop();
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    const gl = this.gl;
    gl.deleteTexture(this.texture);
    gl.deleteBuffer(this.buffer);
    gl.deleteProgram(this.program);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
