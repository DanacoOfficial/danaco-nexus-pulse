"use client";
import type * as React from "react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { GranicaBledu } from "@nexus-ziko/face";
import { stanySwiatla } from "@nexus-ziko/ui";
import type { StanAsystenta, UstawieniaRozmowy } from "@nexus-ziko/contracts";
import { AnimacjaWejscia } from "@/components/AnimacjaWejscia";
import { ShortcutsDialog, UserMenu } from "@/components/AppShell";
import { Markdown } from "@/components/Markdown";
import { Onboarding } from "@/components/Onboarding";
import { SceneTwarz } from "@/components/SceneTwarz";
import { api } from "@/lib/api";
import type { MessageKey } from "@/lib/i18n/core";
import { ShortcutMatcher } from "@/lib/shortcuts";
import { useRozmowa } from "@/lib/useRozmowa";
import { useAuth } from "@/state/auth";
import { useI18n } from "@/state/i18n";
import { useToast } from "@/state/toast";

const STATUS_LABEL: Record<StanAsystenta, MessageKey> = {
  bezczynny: "status.ready",
  nasluch: "status.listening",
  myslenie: "status.thinking",
  mowa: "status.speaking",
};

const INTRO_FLAG = process.env.NEXT_PUBLIC_NEXUS_ZIKO_INTRO !== "false";

interface Entry {
  conversationId: string | null;
  fresh: boolean;
}

function readEntry(): Entry {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("c");
  return { conversationId: id && /^[0-9a-f-]{36}$/i.test(id) ? id : null, fresh: params.has("new") };
}

export default function HomePage(): React.JSX.Element {
  const { t } = useI18n();
  const { status, user, settings, updateSettings } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [mode, setMode] = useState<"glos" | "tekst">("glos");
  const [text, setText] = useState("");
  const [introDone, setIntroDone] = useState(!INTRO_FLAG);
  // wprowadzenie nie zasłania twarzy przy pierwszej wizycie; otwiera je Pomoc (adres z ?wprowadzenie)
  const [introRequested, setIntroRequested] = useState(false);
  useEffect(() => {
    setIntroRequested(new URLSearchParams(window.location.search).has("wprowadzenie"));
  }, []);
  const [helpOpen, setHelpOpen] = useState(false);
  const [rated, setRated] = useState<Record<number, 1 | -1>>({});
  const scroll = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const modeInitialised = useRef(false);

  useEffect(() => {
    setEntry(readEntry());
  }, []);

  useEffect(() => {
    if (status === "loading" || modeInitialised.current) return;
    modeInitialised.current = true;
    setMode(settings.defaultMode === "text" ? "tekst" : "glos");
    if (!settings.introAnimation) setIntroDone(true);
  }, [status, settings.defaultMode, settings.introAnimation]);

  const conversationSettings = useMemo<UstawieniaRozmowy>(
    () => ({
      customInstruction: settings.customInstruction,
      webSearch: settings.webSearch,
      saveHistory: settings.saveHistory && status === "authenticated",
      speechRate: settings.speechRate,
    }),
    [settings.customInstruction, settings.webSearch, settings.saveHistory, settings.speechRate, status],
  );

  const r = useRozmowa({
    ready: status !== "loading" && entry !== null,
    settings: conversationSettings,
    conversationId: entry?.conversationId ?? null,
    mode,
    gender: settings.assistantGender,
  });

  useEffect(() => {
    const s = stanySwiatla[r.stan];
    const root = document.documentElement;
    root.style.setProperty("--nexus-state-color", s.kolor);
    root.style.setProperty("--nexus-state-intensity", String(s.intensywnosc));
  }, [r.stan]);

  useEffect(() => {
    scroll.current?.scrollTo({ top: scroll.current.scrollHeight, behavior: "smooth" });
  }, [r.wiadomosci]);

  const matcher = useMemo(() => new ShortcutMatcher(), []);
  useEffect(() => {
    if (!settings.keyboardShortcuts) return;
    const onKey = (event: KeyboardEvent): void => {
      const id = matcher.match({ key: event.key, ctrlKey: event.ctrlKey, metaKey: event.metaKey, altKey: event.altKey, shiftKey: event.shiftKey, target: event.target as HTMLElement | null });
      if (id === "focus-input") {
        event.preventDefault();
        setMode("tekst");
        setTimeout(() => input.current?.focus(), 0);
      } else if (id === "toggle-mic" && mode === "glos") {
        event.preventDefault();
        micClick();
      } else if (id === "new-conversation") startNew();
      else if (id === "open-history") router.push("/conversations");
      else if (id === "open-settings") router.push("/settings");
      else if (id === "show-help") setHelpOpen(true);
      else if (id === "escape" && r.stan === "mowa") r.przerwij();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [matcher, settings.keyboardShortcuts, mode, r.stan, r.slucha]);

  const hint = useMemo(() => {
    if (r.komunikat && !r.slucha && r.stan === "bezczynny") return r.komunikat;
    if (r.slucha) return t("home.hint.listening");
    if (r.stan === "mowa") return t("home.hint.speaking");
    if (r.stan === "myslenie") return t("home.hint.thinking");
    return t("home.hint.default");
  }, [r.slucha, r.stan, r.komunikat, t]);

  function micClick(): void {
    if (r.stan === "mowa") {
      r.przerwij();
      return;
    }
    if (r.slucha) r.zatrzymajSluchanie();
    else void r.startSluchania();
  }

  function send(): void {
    r.wyslijTekst(text);
    setText("");
  }

  function startNew(): void {
    r.nowaRozmowa();
    setRated({});
    if (window.location.search) window.history.replaceState(null, "", "/");
  }

  async function rate(index: number, rating: 1 | -1): Promise<void> {
    setRated((current) => ({ ...current, [index]: rating }));
    try {
      await api.sendFeedback({ rating, ...(r.conversationId ? { conversationId: r.conversationId } : {}) });
      toast.show(t("home.feedback.thanks"), "success");
    } catch {
      setRated((current) => {
        const next = { ...current };
        delete next[index];
        return next;
      });
    }
  }

  const showOnboarding = introRequested && introDone;
  const saveState = status !== "authenticated" ? "anonymous" : r.conversationId ? "saved" : settings.saveHistory ? "pending" : "off";

  return (
    <>
      {r.plecGotowa && (
        <GranicaBledu nazwa="scenie 3D">
          <SceneTwarz stan={r.stan} plec={r.plec} poziomUstRef={r.poziomUstRef} sygnaly={r.sygnaly} emocja={r.emocja} />
        </GranicaBledu>
      )}
      <div className="nexus-aura" />
      {!introDone && <AnimacjaWejscia onKoniec={() => setIntroDone(true)} />}

      <div className="nexus-powloka">
        <header className="nexus-gora">
          <div className="nexus-marka">
            <img src="/ikony/sygnet.svg" alt="" width={28} height={28} />
            <span className="nexus-marka-tekst">
              nexus <b>ziko</b>
            </span>
          </div>
          <div className="nexus-gora-prawa">
            <div className="nexus-przelacznik nexus-przelacznik--maly" role="radiogroup" aria-label={t("home.genderLabel")}>
              <button
                data-aktywny={r.plec === "m"}
                onClick={() => {
                  r.ustawPlec("m");
                  void updateSettings({ assistantGender: "m" });
                }}
                role="radio"
                aria-checked={r.plec === "m"}
              >
                {t("home.genderMale")}
              </button>
              <button
                data-aktywny={r.plec === "k"}
                onClick={() => {
                  r.ustawPlec("k");
                  void updateSettings({ assistantGender: "k" });
                }}
                role="radio"
                aria-checked={r.plec === "k"}
              >
                {t("home.genderFemale")}
              </button>
            </div>
            <span className="nexus-stan-znacznik" aria-live="polite">
              <i className="nexus-stan-kropka" />
              {r.polaczony ? t(STATUS_LABEL[r.stan]) : t("status.connecting")}
            </span>
            <button type="button" className="nexus-ikona-przycisk" onClick={startNew} aria-label={t("nav.newConversation")} title={t("nav.newConversation")}>
              +
            </button>
            <a className="nexus-konto" href="/conversations">
              {t("nav.conversations")}
            </a>
            <div className="nexus-uzytkownik">
              <UserMenu />
            </div>
          </div>
        </header>

        <div className="nexus-status-zapisu" data-stan={saveState} role="status">
          {saveState === "saved" && t("home.saved")}
          {saveState === "off" && t("home.notSaved")}
          {saveState === "anonymous" && user === null && status === "anonymous" && <a href="/konto">{t("home.signInToSave")}</a>}
        </div>

        <footer className="nexus-dol">
          <div className="nexus-przelacznik" role="tablist" aria-label={t("nav.home")}>
            {r.funkcje.glos && (
              <button data-aktywny={mode === "glos"} onClick={() => setMode("glos")} role="tab" aria-selected={mode === "glos"}>
                {t("home.modeVoice")}
              </button>
            )}
            {r.funkcje.tekst && (
              <button data-aktywny={mode === "tekst"} onClick={() => setMode("tekst")} role="tab" aria-selected={mode === "tekst"}>
                {t("home.modeText")}
              </button>
            )}
          </div>

          {r.wiadomosci.length > 0 && (mode === "tekst" || settings.showTranscript) && (
            <div className="nexus-rozmowa" ref={scroll} aria-live="polite">
              {r.wiadomosci.map((w, i) => (
                <div key={i} className="nexus-bania" data-rola={w.rola}>
                  {w.rola === "asystent" ? <Markdown text={w.tresc} /> : w.tresc}
                  {settings.showSources && w.zrodla && w.zrodla.length > 0 && (
                    <div className="nexus-zrodla">
                      {t("home.sources")}:{" "}
                      {w.zrodla.map((z, j) => (
                        <span key={j}>
                          <a href={z.url} target="_blank" rel="noreferrer noopener">
                            {z.tytul || z.url}
                          </a>
                          {j < w.zrodla!.length - 1 ? ", " : ""}
                        </span>
                      ))}
                    </div>
                  )}
                  {w.rola === "asystent" && r.stan === "bezczynny" && (
                    <div className="nexus-oceny" role="group" aria-label={t("home.feedback.up")}>
                      <button type="button" data-aktywny={rated[i] === 1} disabled={rated[i] !== undefined} onClick={() => void rate(i, 1)} aria-label={t("home.feedback.up")} title={t("home.feedback.up")}>
                        ▲
                      </button>
                      <button type="button" data-aktywny={rated[i] === -1} disabled={rated[i] !== undefined} onClick={() => void rate(i, -1)} aria-label={t("home.feedback.down")} title={t("home.feedback.down")}>
                        ▼
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {r.transkrypcja && settings.showTranscript && <div className="nexus-podpowiedz">„{r.transkrypcja}"</div>}

          {mode === "glos" ? (
            <>
              <button className="nexus-mikrofon" data-slucha={r.slucha} onClick={micClick} aria-label={r.slucha ? t("home.micStop") : t("home.micStart")}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
                </svg>
              </button>
              <div className="nexus-podpowiedz">{hint}</div>
            </>
          ) : (
            <div className="nexus-tekst">
              <input
                ref={input}
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && send()}
                placeholder={t("home.textPlaceholder")}
                aria-label={t("home.textLabel")}
                maxLength={4000}
              />
              <button onClick={send}>{t("home.send")}</button>
            </div>
          )}
        </footer>
      </div>

      <Onboarding open={showOnboarding} onFinish={() => {
          setIntroRequested(false);
          window.history.replaceState(null, "", "/");
          void updateSettings({ onboardingDone: true });
        }} />
      <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  );
}
