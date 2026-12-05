// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/admin/page.tsx
// Responsibility:   Renders the administrator page: overview statistics, account list with search and blocking, and recent feedback from the accounts API.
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
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorNote,
  PageHeader,
  Pagination,
  Skeleton,
  TextInput,
} from "@/components/ui";
import { ApiError, api, type AdminAccountRow } from "@/lib/api";
import { formatDate, formatNumber, formatRelative } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n/core";
import { useAsync, useDebounced } from "@/lib/use-async";
import { useAuth } from "@/state/auth";
import { useI18n } from "@/state/i18n";
import { useToast } from "@/state/toast";

const PAGE_SIZE = webConfig.ui.listPageSize;

function Overview(): React.JSX.Element {
  const { t, language } = useI18n();
  const overview = useAsync(() => api.adminOverview(), []);
  const data = overview.data?.overview;
  const items: { label: MessageKey; value: number }[] = data
    ? [
        { label: "admin.overview.accounts", value: data.accounts },
        { label: "admin.overview.accountsWeek", value: data.accountsLast7Days },
        { label: "admin.overview.sessions", value: data.activeSessions },
        { label: "admin.overview.conversations", value: data.conversations },
        { label: "admin.overview.messages", value: data.messages },
        { label: "admin.overview.messagesDay", value: data.messagesLast24Hours },
        { label: "admin.overview.positive", value: data.feedbackPositive },
        { label: "admin.overview.negative", value: data.feedbackNegative },
        { label: "admin.overview.blocked", value: data.blockedAccounts },
      ]
    : [];
  if (overview.loading && !data) return <Skeleton lines={3} />;
  if (overview.error) return <ErrorNote message={t("common.error")} onRetry={overview.reload} />;
  return (
    <ul className="nz-stats nz-stats-wide">
      {items.map((item) => (
        <li key={item.label}>
          <strong>{formatNumber(item.value, language)}</strong>
          <span className="nz-muted">{t(item.label)}</span>
        </li>
      ))}
    </ul>
  );
}

function Accounts(): React.JSX.Element {
  const { t, language } = useI18n();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<AdminAccountRow | null>(null);
  const debounced = useDebounced(query.trim());
  const accounts = useAsync(
    () => api.adminAccounts({ q: debounced, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }),
    [debounced, page],
  );

  const toggle = async (row: AdminAccountRow, blocked: boolean): Promise<void> => {
    try {
      await api.adminSetBlocked(row.id, blocked);
      accounts.reload();
    } catch {
      toast.show(t("common.error"), "error");
    }
  };

  const pages = Math.max(1, Math.ceil((accounts.data?.total ?? 0) / PAGE_SIZE));
  return (
    <Card>
      <h2>{t("admin.accounts.title")}</h2>
      <TextInput
        type="search"
        value={query}
        placeholder={t("admin.accounts.search")}
        aria-label={t("admin.accounts.search")}
        onChange={(event) => {
          setQuery(event.target.value);
          setPage(1);
        }}
      />
      {accounts.loading && !accounts.data && <Skeleton lines={5} />}
      {accounts.error && <ErrorNote message={t("common.error")} onRetry={accounts.reload} />}
      <div className="nz-table-wrap">
        <table className="nz-table">
          <thead>
            <tr>
              <th>{t("auth.email")}</th>
              <th>{t("auth.name")}</th>
              <th>{t("account.created")}</th>
              <th>{t("account.lastLogin")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(accounts.data?.items ?? []).map((row) => (
              <tr key={row.id}>
                <td>
                  {row.email} {row.role === "admin" && <Badge tone="accent">admin</Badge>}{" "}
                  {row.blocked && <Badge tone="danger">{t("admin.accounts.blocked")}</Badge>}
                </td>
                <td>{row.name}</td>
                <td>{formatDate(row.createdAt, language)}</td>
                <td>{row.lastLoginAt ? formatRelative(row.lastLoginAt, language) : "—"}</td>
                <td className="nz-table-actions">
                  <span className="nz-muted">{t("admin.accounts.conversations", { count: row.conversations })}</span>
                  {row.role !== "admin" &&
                    (row.blocked ? (
                      <Button size="sm" onClick={() => void toggle(row, false)}>
                        {t("admin.accounts.unblock")}
                      </Button>
                    ) : (
                      <Button size="sm" variant="danger" onClick={() => setTarget(row)}>
                        {t("admin.accounts.block")}
                      </Button>
                    ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {accounts.data && accounts.data.items.length === 0 && (
        <EmptyState title={t("conversations.emptySearch", { query: debounced })} />
      )}
      <Pagination page={page} pages={pages} onChange={setPage} />
      <ConfirmDialog
        open={target !== null}
        danger
        title={t("admin.accounts.block")}
        text={t("admin.accounts.blockConfirm", { email: target?.email ?? "" })}
        confirmLabel={t("admin.accounts.block")}
        onClose={() => setTarget(null)}
        onConfirm={async () => {
          if (target) await toggle(target, true);
        }}
      />
    </Card>
  );
}

function FeedbackList(): React.JSX.Element {
  const { t, language } = useI18n();
  const feedback = useAsync(() => api.adminFeedback({ limit: PAGE_SIZE }), []);
  const items = feedback.data?.items ?? [];
  return (
    <Card>
      <h2>{t("admin.feedback.title")}</h2>
      {feedback.loading && !feedback.data && <Skeleton lines={3} />}
      {feedback.data && items.length === 0 && <p className="nz-muted">{t("admin.feedback.empty")}</p>}
      <ul className="nz-events">
        {items.map((item) => (
          <li key={item.id}>
            <span>
              <Badge tone={item.rating > 0 ? "ok" : item.rating < 0 ? "danger" : "neutral"}>
                {item.rating > 0 ? "+1" : item.rating < 0 ? "−1" : "0"}
              </Badge>{" "}
              {item.comment}
            </span>
            <time className="nz-muted" dateTime={item.createdAt}>
              {formatRelative(item.createdAt, language)}
            </time>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function AdminPage(): React.JSX.Element {
  const { t } = useI18n();
  const { user, status } = useAuth();
  const toast = useToast();

  if (status === "loading") {
    return (
      <AppShell wide>
        <Skeleton lines={5} />
      </AppShell>
    );
  }
  if (!user || user.role !== "admin") {
    return (
      <AppShell>
        <EmptyState title={t("admin.forbidden")} />
      </AppShell>
    );
  }

  const purge = async (): Promise<void> => {
    try {
      const result = await api.adminPurge();
      toast.show(t("admin.purgeDone", result.removed), "success");
    } catch (error) {
      toast.show(t(error instanceof ApiError && error.status === 403 ? "admin.forbidden" : "common.error"), "error");
    }
  };

  return (
    <AppShell wide>
      <PageHeader
        title={t("admin.title")}
        subtitle={t("admin.subtitle")}
        actions={<Button onClick={() => void purge()}>{t("admin.purge")}</Button>}
      />
      <Overview />
      <Accounts />
      <FeedbackList />
    </AppShell>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
