// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/components/account-panels.tsx
// Responsibility:   Account panels (profile, security, sessions, usage, danger zone) that read and change account data through the API client.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import { webConfig } from "@/lib/config";
import type * as React from "react";
import { useState } from "react";
import { api, ApiError, type ActivityEvent, type SessionInfo } from "@/lib/api";
import { USAGE_DAYS } from "@/lib/constants";
import { describeUserAgent, fillDays, formatDate, formatDateTime, formatNumber, formatRelative } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n/core";
import { useAsync } from "@/lib/use-async";
import { useAuth } from "@/state/auth";
import { useI18n } from "@/state/i18n";
import { useToast } from "@/state/toast";
import { PasswordStrength } from "./auth-form";
import { BarChart, Badge, Button, Card, ConfirmDialog, ErrorNote, Field, Skeleton, TextInput } from "./ui";

export function ProfilePanel(): React.JSX.Element | null {
  const { t, language } = useI18n();
  const { user, setUserName } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? "");
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const save = async (): Promise<void> => {
    setBusy(true);
    try {
      const result = await api.updateName(name);
      setUserName(result.name);
      setName(result.name);
      toast.show(t("account.nameSaved"), "success");
    } catch {
      toast.show(t("common.error"), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <h2>{t("account.hello", { name: user.name })}</h2>
      <dl className="nz-facts">
        <div>
          <dt>{t("account.email")}</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>{t("account.role")}</dt>
          <dd>
            <Badge tone={user.role === "admin" ? "accent" : "neutral"}>
              {user.role === "admin" ? t("account.role.admin") : t("account.role.user")}
            </Badge>
          </dd>
        </div>
        <div>
          <dt>{t("account.created")}</dt>
          <dd>{formatDate(user.createdAt, language)}</dd>
        </div>
        <div>
          <dt>{t("account.lastLogin")}</dt>
          <dd>{user.lastLoginAt ? formatDateTime(user.lastLoginAt, language) : "—"}</dd>
        </div>
      </dl>
      <form
        className="nz-inline-form"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <Field label={t("account.name")} htmlFor="profile-name">
          <TextInput
            id="profile-name"
            value={name}
            maxLength={webConfig.limits.maxNameLength}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Button type="submit" variant="primary" loading={busy} disabled={!name.trim() || name.trim() === user.name}>
          {t("common.save")}
        </Button>
      </form>
    </Card>
  );
}

export function SecurityPanel(): React.JSX.Element | null {
  const { t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const submit = async (): Promise<void> => {
    setError(null);
    if (next !== repeat) {
      setError(t("account.password.mismatch"));
      return;
    }
    setBusy(true);
    try {
      await api.changePassword(current, next);
      toast.show(t("account.password.changed"), "success");
      setCurrent("");
      setNext("");
      setRepeat("");
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "wrong_password") setError(t("account.password.wrong"));
      else if (cause instanceof ApiError && cause.code === "weak_password") setError(t("auth.error.weak_password"));
      else setError(t(cause instanceof ApiError && cause.status === 0 ? "common.networkError" : "common.error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <h2>{t("account.password.title")}</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Field label={t("account.password.current")} htmlFor="pw-current">
          <TextInput
            id="pw-current"
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
        </Field>
        <Field label={t("account.password.new")} htmlFor="pw-new">
          <TextInput
            id="pw-new"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
          />
        </Field>
        <PasswordStrength password={next} email={user.email} />
        <Field label={t("account.password.repeat")} htmlFor="pw-repeat" error={error ?? undefined}>
          <TextInput
            id="pw-repeat"
            type="password"
            autoComplete="new-password"
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
          />
        </Field>
        <Button type="submit" variant="primary" loading={busy} disabled={!current || !next || !repeat}>
          {t("account.password.submit")}
        </Button>
      </form>
    </Card>
  );
}

function SessionRow({
  session,
  onRevoke,
}: {
  session: SessionInfo;
  onRevoke: (id: string) => void;
}): React.JSX.Element {
  const { t, language } = useI18n();
  return (
    <li className="nz-session">
      <div>
        <strong>{describeUserAgent(session.userAgent) || t("account.sessions.unknownDevice")}</strong>
        {session.current && <Badge tone="ok">{t("account.sessions.current")}</Badge>}
        <p className="nz-muted">
          {session.ip ? `${session.ip} · ` : ""}
          {t("account.sessions.lastActive", { when: formatRelative(session.lastActiveAt, language) })}
        </p>
      </div>
      {!session.current && (
        <Button size="sm" onClick={() => onRevoke(session.id)}>
          {t("account.sessions.revoke")}
        </Button>
      )}
    </li>
  );
}

export function SessionsPanel(): React.JSX.Element {
  const { t } = useI18n();
  const toast = useToast();
  const sessions = useAsync(() => api.sessions(), []);

  const revoke = async (id: string): Promise<void> => {
    try {
      await api.revokeSession(id);
      toast.show(t("account.sessions.revoked"), "success");
      sessions.reload();
    } catch {
      toast.show(t("common.error"), "error");
    }
  };

  const revokeOthers = async (): Promise<void> => {
    try {
      const result = await api.revokeOtherSessions();
      toast.show(t("account.sessions.revokedOthers", { count: result.revoked }), "success");
      sessions.reload();
    } catch {
      toast.show(t("common.error"), "error");
    }
  };

  const list = sessions.data?.sessions ?? [];
  return (
    <Card>
      <h2>{t("account.sessions.title")}</h2>
      <p className="nz-muted">{t("account.sessions.subtitle")}</p>
      {sessions.loading && !sessions.data && <Skeleton lines={3} />}
      {sessions.error && <ErrorNote message={t("common.error")} onRetry={sessions.reload} />}
      <ul className="nz-sessions">
        {list.map((session) => (
          <SessionRow key={session.id} session={session} onRevoke={(id) => void revoke(id)} />
        ))}
      </ul>
      {list.filter((session) => !session.current).length > 0 && (
        <Button variant="danger" onClick={() => void revokeOthers()}>
          {t("account.sessions.revokeOthers")}
        </Button>
      )}
    </Card>
  );
}

function eventLabel(t: (key: MessageKey) => string, event: ActivityEvent): string {
  const key = `account.event.${event.event}` as MessageKey;
  const label = t(key);
  return label === key ? event.event : label;
}

export function UsagePanel(): React.JSX.Element {
  const { t, language } = useI18n();
  const usage = useAsync(() => api.usage(USAGE_DAYS), []);
  const events = useAsync(() => api.activity({ limit: webConfig.ui.activityPageSize }), []);
  const today = new Date().toISOString().slice(0, 10);
  const series = fillDays(
    (usage.data?.days ?? []).map((day) => ({ day: day.day, value: day.messages })),
    USAGE_DAYS,
    today,
  );
  const overview = usage.data?.overview;
  const stats: { label: MessageKey; value: number }[] = overview
    ? [
        { label: "account.usage.conversations", value: overview.conversations },
        { label: "account.usage.messages", value: overview.messages },
        { label: "account.usage.pinned", value: overview.pinned },
        { label: "account.usage.archived", value: overview.archived },
      ]
    : [];

  return (
    <>
      <Card>
        <h2>{t("account.usage.title")}</h2>
        {usage.loading && !usage.data && <Skeleton lines={4} />}
        {usage.error && <ErrorNote message={t("common.error")} onRetry={usage.reload} />}
        {overview && (
          <>
            <ul className="nz-stats">
              {stats.map((stat) => (
                <li key={stat.label}>
                  <strong>{formatNumber(stat.value, language)}</strong>
                  <span className="nz-muted">{t(stat.label)}</span>
                </li>
              ))}
            </ul>
            <h3>{t("account.usage.last30")}</h3>
            {series.some((entry) => entry.value > 0) ? (
              <BarChart data={series} label={t("account.usage.last30")} />
            ) : (
              <p className="nz-muted">{t("account.usage.noData")}</p>
            )}
          </>
        )}
      </Card>
      <Card>
        <h2>{t("account.usage.events")}</h2>
        {events.loading && !events.data && <Skeleton lines={4} />}
        <ul className="nz-events">
          {(events.data?.events ?? []).map((event) => (
            <li key={event.id}>
              <span>{eventLabel(t, event)}</span>
              <time className="nz-muted" dateTime={event.createdAt}>
                {formatDateTime(event.createdAt, language)}
              </time>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

export function DangerPanel({ onDeleted }: { onDeleted: () => void }): React.JSX.Element {
  const { t } = useI18n();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <Card>
        <h2>{t("settings.dataTitle")}</h2>
        <p className="nz-muted">{t("settings.exportAllHint")}</p>
        <a className="nz-button" data-variant="secondary" data-size="md" href={api.exportAllUrl()}>
          {t("settings.exportAll")}
        </a>
      </Card>
      <Card className="nz-danger-card">
        <h2>{t("account.danger.title")}</h2>
        <p>{t("account.danger.text")}</p>
        <Field label={t("account.danger.passwordLabel")} htmlFor="danger-password" error={error ?? undefined}>
          <TextInput
            id="danger-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Button variant="danger" disabled={!password} onClick={() => setConfirm(true)}>
          {t("account.danger.submit")}
        </Button>
      </Card>
      <ConfirmDialog
        open={confirm}
        danger
        title={t("account.danger.title")}
        text={t("account.danger.text")}
        confirmLabel={t("account.danger.submit")}
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          try {
            await api.deleteAccount(password);
            toast.show(t("account.danger.done"), "success");
            onDeleted();
          } catch (cause) {
            setError(
              cause instanceof ApiError && cause.code === "wrong_password"
                ? t("account.danger.wrong")
                : t("common.error"),
            );
          }
        }}
      />
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
