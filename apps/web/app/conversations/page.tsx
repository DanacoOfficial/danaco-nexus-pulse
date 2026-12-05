// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/conversations/page.tsx
// Responsibility:   Renders the list of saved conversations with search, paging, export and delete using the accounts API.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import { webConfig } from "@/lib/config";
import type * as React from "react";
import { useCallback, useState } from "react";
import { AppShell } from "@/components/app-shell";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorNote,
  Field,
  LinkButton,
  Menu,
  MenuItem,
  Modal,
  PageHeader,
  Pagination,
  Skeleton,
  Tabs,
  TextInput,
} from "@/components/ui";
import { ApiError, api, type ConversationSummary, type MessageHit } from "@/lib/api";
import { formatRelative } from "@/lib/format";
import { messageCountLabel } from "@/lib/i18n/core";
import { useAsync, useDebounced } from "@/lib/use-async";
import { useAuth } from "@/state/auth";
import { useI18n } from "@/state/i18n";
import { useToast } from "@/state/toast";

const PAGE_SIZE = webConfig.ui.listPageSize;

type Tab = "active" | "archived";

function ConversationRow({
  item,
  onChanged,
  onRename,
  onDelete,
}: {
  item: ConversationSummary;
  onChanged: () => void;
  onRename: (item: ConversationSummary) => void;
  onDelete: (item: ConversationSummary) => void;
}): React.JSX.Element {
  const { t, language } = useI18n();
  const toast = useToast();

  const patch = async (
    change: { pinned?: boolean; archived?: boolean },
    message: "conversations.archivedDone" | "conversations.unarchivedDone" | null,
  ): Promise<void> => {
    try {
      await api.updateConversation(item.id, change);
      if (message) toast.show(t(message), "success");
      onChanged();
    } catch {
      toast.show(t("common.error"), "error");
    }
  };

  return (
    <li className="nz-conversation" data-pinned={item.pinned}>
      <a className="nz-conversation-main" href={`/conversations/${item.id}`}>
        <span className="nz-conversation-title">
          {item.pinned && <span className="nz-pin" aria-label={t("conversations.pinned")} />}
          {item.title}
        </span>
        <span className="nz-conversation-preview">{item.preview || "—"}</span>
        <span className="nz-conversation-meta">
          <Badge>{item.mode === "voice" ? t("conversations.voice") : t("conversations.text")}</Badge>
          <span>{messageCountLabel(language, item.messageCount)}</span>
          <span>{t("conversations.updated", { when: formatRelative(item.updatedAt, language) })}</span>
        </span>
      </a>
      <Menu label={<span aria-hidden="true">⋯</span>}>
        <MenuItem href={`/?c=${item.id}`}>{t("conversations.continue")}</MenuItem>
        <MenuItem onClick={() => void patch({ pinned: !item.pinned }, null)}>
          {item.pinned ? t("conversations.unpin") : t("conversations.pin")}
        </MenuItem>
        <MenuItem onClick={() => onRename(item)}>{t("conversations.rename")}</MenuItem>
        <MenuItem
          onClick={() =>
            void patch(
              { archived: !item.archived },
              item.archived ? "conversations.unarchivedDone" : "conversations.archivedDone",
            )
          }
        >
          {item.archived ? t("conversations.unarchive") : t("conversations.archive")}
        </MenuItem>
        <MenuItem danger onClick={() => onDelete(item)}>
          {t("conversations.delete")}
        </MenuItem>
      </Menu>
    </li>
  );
}

function highlight(text: string, query: string): React.ReactNode {
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  if (index < 0 || !query) return text.slice(0, 220);
  const start = Math.max(0, index - 60);
  const end = Math.min(text.length, index + query.length + 140);
  return (
    <>
      {start > 0 ? "…" : ""}
      {text.slice(start, index)}
      <mark>{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length, end)}
      {end < text.length ? "…" : ""}
    </>
  );
}

function Hits({ hits, query }: { hits: readonly MessageHit[]; query: string }): React.JSX.Element | null {
  const { t, language } = useI18n();
  if (hits.length === 0) return null;
  return (
    <section className="nz-hits" aria-label={t("conversations.hits")}>
      <h2>{t("conversations.hits")}</h2>
      <ul>
        {hits.map((hit) => (
          <li key={hit.messageId}>
            <a href={`/conversations/${hit.conversationId}`}>
              <strong>{hit.conversationTitle}</strong>
              <span className="nz-muted">
                {hit.role === "user" ? t("conversations.you") : t("conversations.assistant")} ·{" "}
                {formatRelative(hit.createdAt, language)}
              </span>
              <span className="nz-hit-text">{highlight(hit.text, query)}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ConversationsPage(): React.JSX.Element {
  const { t } = useI18n();
  const { status } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("active");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(query.trim());
  const [renaming, setRenaming] = useState<ConversationSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleting, setDeleting] = useState<ConversationSummary | null>(null);
  const [deletingAll, setDeletingAll] = useState(false);

  const list = useAsync(
    () =>
      api.listConversations({
        q: debounced,
        archived: tab === "archived",
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      }),
    [debounced, tab, page],
    status === "authenticated",
  );
  const hits = useAsync(
    () => (debounced.length >= 2 ? api.searchMessages(debounced, 10) : Promise.resolve({ hits: [] as MessageHit[] })),
    [debounced],
    status === "authenticated",
  );

  const reload = list.reload;
  const startRename = useCallback((item: ConversationSummary) => {
    setRenaming(item);
    setRenameValue(item.title);
  }, []);

  const saveRename = async (): Promise<void> => {
    if (!renaming) return;
    try {
      await api.updateConversation(renaming.id, { title: renameValue });
      toast.show(t("conversations.renamed"), "success");
      setRenaming(null);
      reload();
    } catch {
      toast.show(t("common.error"), "error");
    }
  };

  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (status === "anonymous") {
    return (
      <AppShell>
        <PageHeader title={t("conversations.title")} />
        <EmptyState
          title={t("conversations.signIn")}
          action={
            <LinkButton href="/account" variant="primary">
              {t("nav.login")}
            </LinkButton>
          }
        />
      </AppShell>
    );
  }

  const emptyTitle = debounced
    ? t("conversations.emptySearch", { query: debounced })
    : tab === "archived"
      ? t("conversations.emptyArchive")
      : t("conversations.empty");
  const showHint = !debounced && tab === "active";

  return (
    <AppShell>
      <PageHeader
        title={t("conversations.title")}
        subtitle={t("conversations.subtitle")}
        actions={
          <>
            <LinkButton href="/?new=1" variant="primary">
              {t("nav.newConversation")}
            </LinkButton>
            <Menu label={<span>{t("common.more")}</span>}>
              <MenuItem href={api.exportAllUrl()}>{t("settings.exportAll")}</MenuItem>
              <MenuItem danger onClick={() => setDeletingAll(true)}>
                {t("conversations.deleteAll")}
              </MenuItem>
            </Menu>
          </>
        }
      />

      <div className="nz-toolbar">
        <Tabs
          label={t("conversations.title")}
          value={tab}
          onChange={(value) => {
            setTab(value);
            setPage(1);
          }}
          tabs={[
            { value: "active", label: t("conversations.tabActive") },
            { value: "archived", label: t("conversations.tabArchived") },
          ]}
        />
        <div className="nz-search">
          <TextInput
            type="search"
            value={query}
            placeholder={t("conversations.searchPlaceholder")}
            aria-label={t("conversations.search")}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {list.error && (
        <ErrorNote
          message={
            list.error instanceof ApiError && list.error.status === 0 ? t("common.networkError") : t("common.error")
          }
          onRetry={reload}
        />
      )}
      {list.loading && !list.data && <Skeleton lines={6} />}

      {list.data && list.data.items.length === 0 && (
        <EmptyState
          title={emptyTitle}
          {...(showHint ? { text: t("conversations.emptyHint") } : {})}
          action={
            showHint ? (
              <LinkButton href="/" variant="primary">
                {t("nav.home")}
              </LinkButton>
            ) : undefined
          }
        />
      )}

      {list.data && list.data.items.length > 0 && (
        <Card className="nz-list-card">
          <ul className="nz-conversations" aria-busy={list.loading}>
            {list.data.items.map((item) => (
              <ConversationRow
                key={item.id}
                item={item}
                onChanged={reload}
                onRename={startRename}
                onDelete={setDeleting}
              />
            ))}
          </ul>
        </Card>
      )}

      <Pagination page={page} pages={pages} onChange={setPage} />
      {hits.data && <Hits hits={hits.data.hits} query={debounced} />}

      <Modal
        open={renaming !== null}
        title={t("conversations.rename")}
        onClose={() => setRenaming(null)}
        footer={
          <>
            <Button onClick={() => setRenaming(null)}>{t("common.cancel")}</Button>
            <Button variant="primary" onClick={() => void saveRename()} disabled={!renameValue.trim()}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <Field label={t("conversations.renameLabel")} htmlFor="rename-input">
          <TextInput
            id="rename-input"
            value={renameValue}
            maxLength={webConfig.limits.maxTitleLength}
            autoFocus
            onChange={(event) => setRenameValue(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && void saveRename()}
          />
        </Field>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        danger
        title={t("conversations.delete")}
        text={t("conversations.deleteConfirm", { title: deleting?.title ?? "" })}
        confirmLabel={t("common.delete")}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await api.deleteConversation(deleting.id);
            toast.show(t("conversations.deleted"), "success");
            reload();
          } catch {
            toast.show(t("common.error"), "error");
          }
        }}
      />

      <ConfirmDialog
        open={deletingAll}
        danger
        title={t("conversations.deleteAll")}
        text={t("conversations.deleteAllConfirm")}
        confirmLabel={t("common.delete")}
        onClose={() => setDeletingAll(false)}
        onConfirm={async () => {
          try {
            const result = await api.deleteAllConversations();
            toast.show(t("conversations.deletedAll", { count: result.removed }), "success");
            reload();
          } catch {
            toast.show(t("common.error"), "error");
          }
        }}
      />
    </AppShell>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
