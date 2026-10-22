// @nexus-ziko/face — bezpieczne zwolnienie awatara TalkingHead. `dispose()` wywołane, zanim `showAvatar` skończy
// wczytywanie (brak kości), rzuca TypeError w `stopAnimation → setPoseFromTemplate`; w sprzątaniu efektu React taki
// wyjątek wywracał całą aplikację („Application error” po przełączeniu płci w trakcie wczytywania). Czysta logika.

export interface ZwalnialnyAwatar {
  armature?: unknown;
  dispose(): void;
  stop?(): void;
  audioCtx?: { state?: string; close?: () => Promise<void> };
}

/**
 * Zwalnia awatar bez wyjątków: wczytany (`wczytany` i jest armatura) — `dispose()`; niewczytany — tylko `stop()`
 * (pętla), a pełne zwolnienie robi kod czekający na koniec wczytywania. Po pełnym zwolnieniu zamyka własny AudioContext
 * TalkingHead (inaczej każda zmiana płci zostawia otwarty kontekst). Zwraca true przy pełnym zwolnieniu.
 */
export function zwolnijAwatar(h: ZwalnialnyAwatar | null | undefined, wczytany: boolean, log?: (blad: unknown) => void): boolean {
  if (!h) return false;
  let pelne = false;
  try {
    if (wczytany && h.armature) {
      h.dispose();
      pelne = true;
    } else {
      h.stop?.();
    }
  } catch (blad) {
    log?.(blad);
  }
  // kontekst dźwięku zamykany dopiero po pełnym zwolnieniu: awatar w trakcie wczytywania jeszcze go wznowi (start())
  // i zawiesi (dispose()), a zamknięty kontekst odrzuca te wywołania („Cannot resume a closed AudioContext”)
  try {
    if (pelne && h.audioCtx && h.audioCtx.state !== "closed") void h.audioCtx.close?.().catch(() => undefined);
  } catch (blad) {
    log?.(blad);
  }
  return pelne;
}
