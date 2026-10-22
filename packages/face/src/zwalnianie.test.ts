import { describe, expect, it, vi } from "vitest";
import { zwolnijAwatar } from "./zwalnianie";

function awatar(armature: unknown, disposeRzuca = false) {
  return {
    armature,
    dispose: vi.fn(() => {
      // jak TalkingHead.dispose przed końcem showAvatar: stopAnimation → setPoseFromTemplate → undefined.clone()
      if (disposeRzuca) throw new TypeError("Cannot read properties of undefined (reading 'clone')");
    }),
    stop: vi.fn(),
    audioCtx: { state: "running", close: vi.fn(async () => undefined) },
  };
}

describe("zwolnienie awatara TalkingHead (zmiana płci w trakcie wczytywania)", () => {
  it("niewczytany: bez dispose (który by rzucił) i bez zamykania dźwięku — tylko stop", () => {
    const h = awatar(null, true);
    expect(() => zwolnijAwatar(h, false)).not.toThrow();
    expect(h.dispose).not.toHaveBeenCalled();
    expect(h.stop).toHaveBeenCalledOnce();
    // kontekst jeszcze potrzebny: koniec wczytywania wywoła start() (resume), a pełne zwolnienie — suspend()
    expect(h.audioCtx.close).not.toHaveBeenCalled();
  });

  it("wczytany: pełne dispose i zamknięcie dźwięku", () => {
    const h = awatar({});
    expect(zwolnijAwatar(h, true)).toBe(true);
    expect(h.dispose).toHaveBeenCalledOnce();
    expect(h.audioCtx.close).toHaveBeenCalledOnce();
  });

  it("wyjątek w dispose nie wychodzi na zewnątrz (trafia do dziennika)", () => {
    const h = awatar({}, true);
    const log = vi.fn();
    expect(() => zwolnijAwatar(h, true, log)).not.toThrow();
    expect(log).toHaveBeenCalledOnce();
  });

  it("brak awatara: nic się nie dzieje", () => {
    expect(zwolnijAwatar(null, true)).toBe(false);
  });
});
