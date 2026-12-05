// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/page.tsx
// Responsibility:   Conversation screen: connects to the API, records or accepts text, shows the visualizer, answers, sources and controls.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl
"use client";
import type * as React from "react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { lightStates } from "@nexus-pulse/ui";
import type { AssistantState, ConversationSettings } from "@nexus-pulse/contracts";
import { BrandMark } from "@/components/brand-mark";
import { EntryAnimation } from "@/components/entry-animation";
import { ShortcutsDialog, UserMenu } from "@/components/app-shell";
import { Markdown } from "@/components/markdown";
import { Onboarding } from "@/components/onboarding";
import { VoiceOrb } from "@/components/voice-orb";
import { api } from "@/lib/api";
import type { MessageKey } from "@/lib/i18n/core";
import { webConfig } from "@/lib/config";
import { ShortcutMatcher } from "@/lib/shortcuts";
import { useConversation } from "@/lib/use-conversation";
import { useAuth } from "@/state/auth";
import { useI18n } from "@/state/i18n";
import { useToast } from "@/state/toast";

const STATUS_LABEL: Record<AssistantState, MessageKey> = {
  idle: "status.ready",
  listening: "status.listening",
  thinking: "status.thinking",
  speaking: "status.speaking",
};

const INTRO_FLAG = webConfig.features.introAnimation;

interface Entry {
  conversationId: string | null;
  fresh: boolean;
}

function readEntry(): Entry {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("c");
  return { conversationId: id && /^[0-9a-f-]{36}$/i.test(id) ? id : null, fresh: params.has("new") };
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function MicIcon(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <rect x="9" y="3" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
    </svg>
  );
}

function StopIcon(): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6.5" y="6.5" width="11" height="11" rx="2.4" />
    </svg>
  );
}

export default function HomePage(): React.JSX.Element {
  const { t } = useI18n();
  const { status, settings, updateSettings } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [mode, setMode] = useState<"voice" | "text">("voice");
  const [text, setText] = useState("");
  const [introDone, setIntroDone] = useState(!INTRO_FLAG);
  // Wprowadzenie nie zasłania wizualizatora przy pierwszej wizycie, a otwiera je Pomoc (adres z parametrem ?intro).
  const [introRequested, setIntroRequested] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [rated, setRated] = useState<Record<number, 1 | -1>>({});
  const [seconds, setSeconds] = useState(0);
  const scroll = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const modeInitialised = useRef(false);

  useEffect(() => {
    setIntroRequested(new URLSearchParams(window.location.search).has("intro"));
    setEntry(readEntry());
  }, []);

  useEffect(() => {
    if (status === "loading" || modeInitialised.current) return;
    modeInitialised.current = true;
    setMode(settings.defaultMode === "text" ? "text" : "voice");
    if (!settings.introAnimation) setIntroDone(true);
  }, [status, settings.defaultMode, settings.introAnimation]);

  const conversationSettings = useMemo<ConversationSettings>(
    () => ({
      customInstruction: settings.customInstruction,
      webSearch: settings.webSearch,
      saveHistory: settings.saveHistory && status === "authenticated",
      speechRate: settings.speechRate,
    }),
    [settings.customInstruction, settings.webSearch, settings.saveHistory, settings.speechRate, status],
  );

  const c = useConversation({
    ready: status !== "loading" && entry !== null,
    settings: conversationSettings,
    conversationId: entry?.conversationId ?? null,
    mode,
  });

  // Sygnatura świetlna stanu obowiązuje dla całej strony: tła, obwódek i przycisków.
  useEffect(() => {
    const s = lightStates[c.state];
    const root = document.documentElement;
    root.style.setProperty("--nexus-state-color", s.color);
    root.style.setProperty("--nexus-state-intensity", String(s.intensity));
    root.dataset.pulseState = c.state;
  }, [c.state]);

  // Licznik pokazuje czas nagrywania, na przykład REC 00:07.
  useEffect(() => {
    if (!c.listening) {
      setSeconds(0);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250);
    return () => window.clearInterval(timer);
  }, [c.listening]);

  useEffect(() => {
    scroll.current?.scrollTo({ top: scroll.current.scrollHeight, behavior: "smooth" });
  }, [c.messages]);

  const matcher = useMemo(() => new ShortcutMatcher(), []);
  useEffect(() => {
    if (!settings.keyboardShortcuts) return;
    const onKey = (event: KeyboardEvent): void => {
      const id = matcher.match({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        target: event.target as HTMLElement | null,
      });
      if (id === "focus-input") {
        event.preventDefault();
        setMode("text");
        setTimeout(() => input.current?.focus(), 0);
      } else if (id === "toggle-mic" && mode === "voice") {
        event.preventDefault();
        micClick();
      } else if (id === "new-conversation") startNew();
      else if (id === "open-history") router.push("/conversations");
      else if (id === "open-settings") router.push("/settings");
      else if (id === "show-help") setHelpOpen(true);
      else if (id === "escape" && c.state === "speaking") c.interrupt();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [matcher, settings.keyboardShortcuts, mode, c.state, c.listening]);

  const hint = useMemo(() => {
    if (c.notice && !c.listening && c.state === "idle") return c.notice;
    if (c.listening) return t("home.hint.listening");
    if (c.state === "speaking") return t("home.hint.speaking");
    if (c.state === "thinking") return t("home.hint.thinking");
    return t("home.hint.default");
  }, [c.listening, c.state, c.notice, t]);

  function micClick(): void {
    if (c.state === "speaking") {
      c.interrupt();
      return;
    }
    if (c.listening) c.stopListening();
    else void c.startListening();
  }

  function send(): void {
    c.sendText(text);
    setText("");
  }

  function startNew(): void {
    c.newConversation();
    setRated({});
    if (window.location.search) window.history.replaceState(null, "", "/");
  }

  async function rate(index: number, rating: 1 | -1): Promise<void> {
    setRated((current) => ({ ...current, [index]: rating }));
    try {
      await api.sendFeedback({ rating, ...(c.conversationId ? { conversationId: c.conversationId } : {}) });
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
  const saveState =
    status !== "authenticated" ? "anonymous" : c.conversationId ? "saved" : settings.saveHistory ? "pending" : "off";
  const showPanel = c.messages.length > 0 && (mode === "text" || settings.showTranscript);
  const active = c.listening || c.state === "speaking";

  return (
    <>
      <VoiceOrb state={c.state} signals={c.signals} />
      {!introDone && <EntryAnimation onDone={() => setIntroDone(true)} />}

      <div className="pulse-shell">
        <header className="pulse-top">
          <a className="pulse-brand" href="/" aria-label={t("app.name")}>
            <BrandMark size={30} />
            <span className="pulse-brand-text">
              nexus <b>pulse</b>
            </span>
          </a>
          <div className="pulse-top-right">
            <span className="pulse-chip" data-state={c.state} aria-live="polite">
              <i className="pulse-chip-dot" />
              {c.connected ? t(STATUS_LABEL[c.state]) : t("status.connecting")}
            </span>
            <button
              type="button"
              className="pulse-icon-button"
              onClick={startNew}
              aria-label={t("nav.newConversation")}
              title={t("nav.newConversation")}
            >
              +
            </button>
            <a className="pulse-link" href="/conversations">
              {t("nav.conversations")}
            </a>
            <div className="pulse-user">
              <UserMenu />
            </div>
          </div>
        </header>

        <div className="pulse-save" data-state={saveState} role="status">
          {saveState === "saved" && t("home.saved")}
          {saveState === "off" && t("home.notSaved")}
        </div>

        <section className="pulse-status" aria-live="polite" data-active={active}>
          <div className="pulse-rec" data-on={c.listening} aria-hidden={!c.listening}>
            <i />
            <span>REC</span>
            <time>{formatTimer(seconds)}</time>
          </div>
          <h1 className="pulse-title">{c.connected ? t(STATUS_LABEL[c.state]) : t("status.connecting")}</h1>
          <p className="pulse-hint">{hint}</p>
          {c.transcript && settings.showTranscript && <p className="pulse-live">„{c.transcript}"</p>}
        </section>

        <footer className="pulse-dock">
          {showPanel && (
            <div className="pulse-thread" ref={scroll} aria-live="polite">
              {c.messages.map((w, i) => (
                <div key={i} className="pulse-bubble" data-role={w.role}>
                  {w.role === "assistant" ? <Markdown text={w.text} /> : w.text}
                  {settings.showSources && w.sources && w.sources.length > 0 && (
                    <div className="pulse-sources">
                      {t("home.sources")}:{" "}
                      {w.sources.map((z, j) => (
                        <span key={j}>
                          <a href={z.url} target="_blank" rel="noreferrer noopener">
                            {z.title || z.url}
                          </a>
                          {j < w.sources!.length - 1 ? ", " : ""}
                        </span>
                      ))}
                    </div>
                  )}
                  {w.role === "assistant" && c.state === "idle" && (
                    <div className="pulse-rate" role="group" aria-label={t("home.feedback.up")}>
                      <button
                        type="button"
                        data-active={rated[i] === 1}
                        disabled={rated[i] !== undefined}
                        onClick={() => void rate(i, 1)}
                        aria-label={t("home.feedback.up")}
                        title={t("home.feedback.up")}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        data-active={rated[i] === -1}
                        disabled={rated[i] !== undefined}
                        onClick={() => void rate(i, -1)}
                        aria-label={t("home.feedback.down")}
                        title={t("home.feedback.down")}
                      >
                        ▼
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="pulse-controls">
            {c.features.voice && c.features.text && (
              <div className="pulse-segment" role="tablist" aria-label={t("nav.home")}>
                <button
                  role="tab"
                  data-active={mode === "voice"}
                  aria-selected={mode === "voice"}
                  onClick={() => setMode("voice")}
                >
                  {t("home.modeVoice")}
                </button>
                <button
                  role="tab"
                  data-active={mode === "text"}
                  aria-selected={mode === "text"}
                  onClick={() => setMode("text")}
                >
                  {t("home.modeText")}
                </button>
              </div>
            )}

            {mode === "voice" ? (
              <button
                className="pulse-rec-button"
                data-state={c.listening ? "recording" : c.state === "speaking" ? "speaking" : "idle"}
                onClick={micClick}
                aria-label={
                  c.listening
                    ? t("home.micStop")
                    : c.state === "speaking"
                      ? t("home.hint.speaking")
                      : t("home.micStart")
                }
              >
                <span className="pulse-rec-ring" aria-hidden="true" />
                <span className="pulse-rec-core" aria-hidden="true">
                  {c.listening || c.state === "speaking" ? <StopIcon /> : <MicIcon />}
                </span>
              </button>
            ) : (
              <div className="pulse-text">
                <input
                  ref={input}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => event.key === "Enter" && send()}
                  placeholder={t("home.textPlaceholder")}
                  aria-label={t("home.textLabel")}
                  maxLength={c.limits.maxTextLength ?? undefined}
                />
                <button onClick={send}>{t("home.send")}</button>
              </div>
            )}
          </div>
        </footer>
      </div>

      <Onboarding
        open={showOnboarding}
        onFinish={() => {
          setIntroRequested(false);
          window.history.replaceState(null, "", "/");
          void updateSettings({ onboardingDone: true });
        }}
      />
      <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
