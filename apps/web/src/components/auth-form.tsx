// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/components/auth-form.tsx
// Responsibility:   Login and registration form with password strength feedback; maps API errors to translated messages.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import { webConfig } from "@/lib/config";
import type * as React from "react";
import { useEffect, useState } from "react";
import { ApiError, api, type PasswordReport } from "@/lib/api";
import type { MessageKey } from "@/lib/i18n/core";
import { useDebounced } from "@/lib/use-async";
import { useAuth } from "@/state/auth";
import { useI18n } from "@/state/i18n";
import { Button, Card, Field, Meter, Segmented, TextInput } from "./ui";

export function authErrorKey(error: unknown): MessageKey {
  if (error instanceof ApiError) {
    if (error.status === 0) return "common.networkError";
    const key = `auth.error.${error.code}` as MessageKey;
    return ((): MessageKey => {
      const known: readonly string[] = [
        "auth.error.invalid_credentials",
        "auth.error.email_taken",
        "auth.error.weak_password",
        "auth.error.invalid_email",
        "auth.error.missing_data",
        "auth.error.too_many_attempts",
        "auth.error.too_many_requests",
        "auth.error.account_blocked",
      ];
      return known.includes(key) ? key : error.status === 429 ? "common.rateLimited" : "common.error";
    })();
  }
  return "common.error";
}

export function PasswordStrength({ password, email }: { password: string; email: string }): React.JSX.Element | null {
  const { t } = useI18n();
  const debounced = useDebounced(password, webConfig.ui.passwordCheckDebounceMs);
  const [report, setReport] = useState<PasswordReport | null>(null);

  useEffect(() => {
    if (!debounced) {
      setReport(null);
      return;
    }
    let active = true;
    api
      .checkPassword(debounced, email)
      .then((result) => active && setReport(result))
      .catch(() => active && setReport(null));
    return () => {
      active = false;
    };
  }, [debounced, email]);

  if (!password || !report) return null;
  return (
    <div className="nz-strength">
      <Meter value={report.score} label={t(`auth.strength.${report.score}` as MessageKey)} />
      <span className="nz-muted">{t(`auth.strength.${report.score}` as MessageKey)}</span>
      {report.problems.length > 0 && (
        <ul>
          {report.problems.map((problem) => (
            <li key={problem}>{t(`auth.problem.${problem}` as MessageKey)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AuthForm({ onDone }: { onDone?: () => void }): React.JSX.Element {
  const { t } = useI18n();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (): Promise<void> => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      if (mode === "login") await login(email, password);
      else await register(email, name, password);
      onDone?.();
    } catch (cause) {
      setError(authErrorKey(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="nz-auth">
      <h1>{mode === "login" ? t("auth.login.title") : t("auth.register.title")}</h1>
      <p className="nz-muted">{t("auth.benefits")}</p>
      <Segmented
        label={t("nav.account")}
        value={mode}
        onChange={(value) => {
          setMode(value);
          setError(null);
        }}
        options={[
          { value: "login", label: t("auth.tab.login") },
          { value: "register", label: t("auth.tab.register") },
        ]}
      />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        noValidate
      >
        {mode === "register" && (
          <Field label={t("auth.name")} htmlFor="auth-name">
            <TextInput
              id="auth-name"
              autoComplete="given-name"
              value={name}
              maxLength={webConfig.limits.maxNameLength}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
        )}
        <Field label={t("auth.email")} htmlFor="auth-email">
          <TextInput
            id="auth-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field
          label={t("auth.password")}
          hint={mode === "register" ? t("auth.passwordHint") : undefined}
          htmlFor="auth-password"
        >
          <TextInput
            id="auth-password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        {mode === "register" && <PasswordStrength password={password} email={email} />}
        {error && (
          <p className="nz-error" role="alert">
            {t(error)}
          </p>
        )}
        <Button type="submit" variant="primary" loading={busy} className="nz-wide">
          {mode === "login" ? t("auth.login.submit") : t("auth.register.submit")}
        </Button>
      </form>
      <a className="nz-link" href="/">
        {t("auth.continueWithout")}
      </a>
    </Card>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
