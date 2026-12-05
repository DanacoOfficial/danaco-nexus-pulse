// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/viz/src/state.ts
// Responsibility:   Pure visualizer logic: state weights and frame-rate independent smoothing of levels and bands; no WebGL, unit tested.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// Czysta logika wizualizatora: wagi stanów, wygładzanie poziomów i pasm (bez WebGL, testowalna).

export type VizState = "idle" | "listening" | "thinking" | "speaking";

/** Wagi stanów (suma 1) określają płynne przejścia kolorów i kształtów między stanami. */
export interface StateWeights {
  idle: number;
  listening: number;
  thinking: number;
  speaking: number;
}

export const WEIGHTS_START: StateWeights = { idle: 1, listening: 0, thinking: 0, speaking: 0 };

/** Przybliża wartość do celu ze stałą czasową (sekundy); niezależne od liczby klatek na sekundę. */
export function approach(current: number, target: number, dt: number, timeConstant: number): number {
  const k = 1 - Math.exp(-dt / Math.max(1e-4, timeConstant));
  return current + (target - current) * k;
}

/** Wykonuje jeden krok wygładzania wag stanów w stronę stanu docelowego. */
export function stepWeights(weights: StateWeights, target: VizState, dt: number, timeConstant = 0.18): StateWeights {
  return {
    idle: approach(weights.idle, target === "idle" ? 1 : 0, dt, timeConstant),
    listening: approach(weights.listening, target === "listening" ? 1 : 0, dt, timeConstant),
    thinking: approach(weights.thinking, target === "thinking" ? 1 : 0, dt, timeConstant),
    speaking: approach(weights.speaking, target === "speaking" ? 1 : 0, dt, timeConstant),
  };
}

/** Zwraca poziom z szybkim narastaniem i wolniejszym opadaniem (odczucie „żywego” głosu). */
export function smoothLevel(current: number, target: number, dt: number): number {
  return approach(current, Math.max(0, Math.min(1, target)), dt, target > current ? 0.04 : 0.22);
}

/** Wygładza tablicę pasm w miejscu (tak samo jak poziom). */
export function smoothBands(current: Float32Array, target: ArrayLike<number>, dt: number): void {
  for (let i = 0; i < current.length; i += 1) current[i] = smoothLevel(current[i] ?? 0, target[i] ?? 0, dt);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
