// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/settings/page.tsx
// Responsibility:   Renders user settings (language, theme, voice, silence time, custom instruction) and saves changes through the auth state.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import { webConfig } from "@/lib/config";
import type * as React from "react";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  LinkButton,
  PageHeader,
  Segmented,
  Switch,
  TabPanel,
  Tabs,
  TextArea,
} from "@/components/ui";
import { MAX_INSTRUCTION } from "@/lib/constants";
import { useAuth } from "@/state/auth";
import { useI18n } from "@/state/i18n";
import { useToast } from "@/state/toast";
import { api } from "@/lib/api";

type SettingsTab = "general" | "voice" | "appearance" | "accessibility" | "privacy" | "assistant";

function Row({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="nz-setting">
      <div className="nz-setting-title">{title}</div>
      {children}
    </div>
  );
}

export default function SettingsPage(): React.JSX.Element {
  const { t, language } = useI18n();
  const { settings, updateSettings, resetSettings, status } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<SettingsTab>("general");
  const [confirmReset, setConfirmReset] = useState(false);
  const [instruction, setInstruction] = useState<string | null>(null);

  const text = instruction ?? settings.customInstruction;

  return (
    <AppShell>
      <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />
      {status === "anonymous" && <p className="nz-banner">{t("settings.signInHint")}</p>}

      <Tabs
        label={t("settings.title")}
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "general", label: t("settings.tab.general") },
          { value: "voice", label: t("settings.tab.voice") },
          { value: "assistant", label: t("settings.tab.assistant") },
          { value: "appearance", label: t("settings.tab.appearance") },
          { value: "accessibility", label: t("settings.tab.accessibility") },
          { value: "privacy", label: t("settings.tab.privacy") },
        ]}
      />

      {tab === "general" && (
        <TabPanel id="general">
          <Card>
            <Row title={t("settings.language")}>
              <Segmented
                label={t("settings.language")}
                value={settings.language}
                onChange={(value) => void updateSettings({ language: value })}
                options={[
                  { value: "pl", label: t("settings.language.pl") },
                  { value: "en", label: t("settings.language.en") },
                ]}
              />
            </Row>
            <Row title={t("settings.defaultMode")}>
              <Segmented
                label={t("settings.defaultMode")}
                value={settings.defaultMode}
                onChange={(value) => void updateSettings({ defaultMode: value })}
                options={[
                  { value: "voice", label: t("settings.defaultMode.voice") },
                  { value: "text", label: t("settings.defaultMode.text") },
                ]}
              />
            </Row>
            <Switch
              checked={settings.keyboardShortcuts}
              onChange={(value) => void updateSettings({ keyboardShortcuts: value })}
              label={t("settings.keyboardShortcuts")}
            />
          </Card>
        </TabPanel>
      )}

      {tab === "voice" && (
        <TabPanel id="voice">
          <Card>
            <Row title={t("settings.speechRate")}>
              <Segmented
                label={t("settings.speechRate")}
                value={settings.speechRate}
                onChange={(value) => void updateSettings({ speechRate: value })}
                options={[
                  { value: "slow", label: t("settings.speechRate.slow") },
                  { value: "normal", label: t("settings.speechRate.normal") },
                  { value: "fast", label: t("settings.speechRate.fast") },
                ]}
              />
            </Row>
            <Row title={t("settings.silence")}>
              <div className="nz-range">
                <input
                  type="range"
                  min={webConfig.silence.minMs}
                  max={webConfig.silence.maxMs}
                  step={100}
                  value={settings.silenceMs}
                  aria-label={t("settings.silence")}
                  onChange={(event) => void updateSettings({ silenceMs: Number(event.target.value) })}
                />
                <output>
                  {t("settings.silenceValue", {
                    seconds: (settings.silenceMs / 1000).toLocaleString(language === "pl" ? "pl-PL" : "en-GB", {
                      maximumFractionDigits: 1,
                    }),
                  })}
                </output>
              </div>
              <p className="nz-hint">{t("settings.silenceHint")}</p>
            </Row>
            <Switch
              checked={settings.autoPlayVoice}
              onChange={(value) => void updateSettings({ autoPlayVoice: value })}
              label={t("settings.autoPlayVoice")}
            />
            <Switch
              checked={settings.showTranscript}
              onChange={(value) => void updateSettings({ showTranscript: value })}
              label={t("settings.showTranscript")}
            />
            <Switch
              checked={settings.webSearch}
              onChange={(value) => void updateSettings({ webSearch: value })}
              label={t("settings.webSearch")}
              hint={t("settings.webSearchHint")}
            />
            <Switch
              checked={settings.showSources}
              onChange={(value) => void updateSettings({ showSources: value })}
              label={t("settings.showSources")}
            />
          </Card>
        </TabPanel>
      )}

      {tab === "assistant" && (
        <TabPanel id="assistant">
          <Card>
            <Field
              label={t("settings.customInstruction")}
              hint={t("settings.customInstructionHint")}
              htmlFor="custom-instruction"
            >
              <TextArea
                id="custom-instruction"
                rows={6}
                maxLength={MAX_INSTRUCTION}
                value={text}
                onChange={(event) => setInstruction(event.target.value)}
                onBlur={() => {
                  if (instruction !== null && instruction !== settings.customInstruction)
                    void updateSettings({ customInstruction: instruction.trim() }).then(() =>
                      toast.show(t("common.saved"), "success"),
                    );
                }}
              />
            </Field>
            <p className="nz-hint nz-counter">
              {t("settings.customInstructionCount", { count: text.length, max: MAX_INSTRUCTION })}
            </p>
          </Card>
        </TabPanel>
      )}

      {tab === "appearance" && (
        <TabPanel id="appearance">
          <Card>
            <Row title={t("settings.theme")}>
              <Segmented
                label={t("settings.theme")}
                value={settings.theme}
                onChange={(value) => void updateSettings({ theme: value })}
                options={[
                  { value: "dark", label: t("settings.theme.dark") },
                  { value: "light", label: t("settings.theme.light") },
                  { value: "system", label: t("settings.theme.system") },
                ]}
              />
            </Row>
            <Switch
              checked={settings.introAnimation}
              onChange={(value) => void updateSettings({ introAnimation: value })}
              label={t("settings.introAnimation")}
            />
            <Switch
              checked={settings.reducedMotion}
              onChange={(value) => void updateSettings({ reducedMotion: value })}
              label={t("settings.reducedMotion")}
              hint={t("settings.reducedMotionHint")}
            />
          </Card>
        </TabPanel>
      )}

      {tab === "accessibility" && (
        <TabPanel id="accessibility">
          <Card>
            <Switch
              checked={settings.largeText}
              onChange={(value) => void updateSettings({ largeText: value })}
              label={t("settings.largeText")}
            />
            <Switch
              checked={settings.highContrast}
              onChange={(value) => void updateSettings({ highContrast: value })}
              label={t("settings.highContrast")}
            />
            <Switch
              checked={settings.reducedMotion}
              onChange={(value) => void updateSettings({ reducedMotion: value })}
              label={t("settings.reducedMotion")}
              hint={t("settings.reducedMotionHint")}
            />
            <Switch
              checked={settings.keyboardShortcuts}
              onChange={(value) => void updateSettings({ keyboardShortcuts: value })}
              label={t("settings.keyboardShortcuts")}
            />
          </Card>
        </TabPanel>
      )}

      {tab === "privacy" && (
        <TabPanel id="privacy">
          <Card>
            <Switch
              checked={settings.saveHistory}
              onChange={(value) => void updateSettings({ saveHistory: value })}
              label={t("settings.saveHistory")}
              hint={t("settings.saveHistoryHint")}
            />
            <Switch
              checked={settings.webSearch}
              onChange={(value) => void updateSettings({ webSearch: value })}
              label={t("settings.webSearch")}
              hint={t("settings.webSearchHint")}
            />
          </Card>
          {status === "authenticated" && (
            <Card>
              <h2>{t("settings.dataTitle")}</h2>
              <p className="nz-muted">{t("settings.exportAllHint")}</p>
              <div className="nz-actions">
                <LinkButton href={api.exportAllUrl()}>{t("settings.exportAll")}</LinkButton>
                <LinkButton href="/account">{t("settings.openAccount")}</LinkButton>
              </div>
            </Card>
          )}
        </TabPanel>
      )}

      <div className="nz-actions nz-reset">
        <Button variant="ghost" onClick={() => setConfirmReset(true)}>
          {t("settings.reset")}
        </Button>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title={t("settings.reset")}
        text={t("settings.resetConfirm")}
        confirmLabel={t("common.confirm")}
        onClose={() => setConfirmReset(false)}
        onConfirm={async () => {
          await resetSettings();
          setInstruction(null);
          toast.show(t("settings.resetDone"), "success");
        }}
      />
    </AppShell>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
