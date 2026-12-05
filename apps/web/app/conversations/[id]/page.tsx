// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/conversations/[id]/page.tsx
// Responsibility:   Renders one saved conversation: messages with sources, rename, export and delete actions against the accounts API.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import { webConfig } from "@/lib/config";
import type * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Markdown } from "@/components/markdown";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorNote,
  LinkButton,
  Menu,
  MenuItem,
  Modal,
  PageHeader,
  Skeleton,
  TextInput,
  Field,
} from "@/components/ui";
import { ApiError, api, type StoredMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { messageCountLabel } from "@/lib/i18n/core";
import { stripMarkdown } from "@/lib/markdown";
import { useAsync } from "@/lib/use-async";
import { useAuth } from "@/state/auth";
import { useI18n } from "@/state/i18n";
import { useToast } from "@/state/toast";

function MessageView({ message }: { message: StoredMessage }): React.JSX.Element {
  const { t, language } = useI18n();
  const toast = useToast();
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(stripMarkdown(message.text));
      toast.show(t("common.copied"), "success");
    } catch {
      toast.show(t("common.error"), "error");
    }
  };
  return (
    <article className="nz-message" data-role={message.role} id={`m-${message.id}`}>
      <header>
        <strong>{message.role === "user" ? t("conversations.you") : t("conversations.assistant")}</strong>
        <time dateTime={message.createdAt}>{formatDateTime(message.createdAt, language)}</time>
        <button type="button" className="nz-link-button" onClick={() => void copy()}>
          {t("common.copy")}
        </button>
      </header>
      {message.role === "assistant" ? <Markdown text={message.text} /> : <p className="nz-user-text">{message.text}</p>}
      {message.sources.length > 0 && (
        <p className="nz-sources">
          {t("home.sources")}:{" "}
          {message.sources.map((source, index) => (
            <span key={source.url}>
              <a href={source.url} target="_blank" rel="noreferrer noopener">
                {source.title || source.url}
              </a>
              {index < message.sources.length - 1 ? ", " : ""}
            </span>
          ))}
        </p>
      )}
    </article>
  );
}

export default function ConversationPage(): React.JSX.Element {
  const { t, language } = useI18n();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { status } = useAuth();
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState("");
  const [deleting, setDeleting] = useState(false);
  const conversation = useAsync(
    (signal) => api.getConversation(params.id, signal),
    [params.id],
    status === "authenticated",
  );
  const item = conversation.data?.conversation ?? null;

  if (status === "anonymous") {
    return (
      <AppShell>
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

  const notFound = conversation.error instanceof ApiError && conversation.error.status === 404;

  const update = async (change: { title?: string; pinned?: boolean; archived?: boolean }): Promise<void> => {
    try {
      await api.updateConversation(params.id, change);
      conversation.reload();
    } catch {
      toast.show(t("common.error"), "error");
    }
  };

  return (
    <AppShell>
      <PageHeader
        title={item?.title ?? t("common.loading")}
        {...(item
          ? {
              subtitle: `${messageCountLabel(language, item.messageCount)} · ${formatDateTime(item.createdAt, language)}`,
            }
          : {})}
        actions={
          item ? (
            <>
              <LinkButton href={`/?c=${item.id}`} variant="primary">
                {t("conversations.continue")}
              </LinkButton>
              <Menu label={<span>{t("conversations.export")}</span>}>
                <MenuItem href={api.exportUrl(item.id, "markdown")}>{t("conversations.exportMarkdown")}</MenuItem>
                <MenuItem href={api.exportUrl(item.id, "text")}>{t("conversations.exportText")}</MenuItem>
                <MenuItem href={api.exportUrl(item.id, "json")}>{t("conversations.exportJson")}</MenuItem>
              </Menu>
              <Menu label={<span>{t("common.more")}</span>}>
                <MenuItem
                  onClick={() => {
                    setTitle(item.title);
                    setRenaming(true);
                  }}
                >
                  {t("conversations.rename")}
                </MenuItem>
                <MenuItem onClick={() => void update({ pinned: !item.pinned })}>
                  {item.pinned ? t("conversations.unpin") : t("conversations.pin")}
                </MenuItem>
                <MenuItem onClick={() => void update({ archived: !item.archived })}>
                  {item.archived ? t("conversations.unarchive") : t("conversations.archive")}
                </MenuItem>
                <MenuItem danger onClick={() => setDeleting(true)}>
                  {t("conversations.delete")}
                </MenuItem>
              </Menu>
            </>
          ) : undefined
        }
      />
      <nav className="nz-breadcrumb" aria-label="breadcrumb">
        <a href="/conversations">← {t("conversations.title")}</a>
        {item && <Badge>{item.mode === "voice" ? t("conversations.voice") : t("conversations.text")}</Badge>}
        {item?.archived && <Badge tone="warn">{t("conversations.tabArchived")}</Badge>}
        {item?.pinned && <Badge tone="accent">{t("conversations.pinned")}</Badge>}
      </nav>

      {conversation.loading && !item && <Skeleton lines={8} />}
      {notFound && (
        <EmptyState
          title={t("conversations.notFound")}
          action={<LinkButton href="/conversations">{t("conversations.title")}</LinkButton>}
        />
      )}
      {conversation.error && !notFound && <ErrorNote message={t("common.error")} onRetry={conversation.reload} />}

      {item && (
        <Card className="nz-thread">
          {item.messages.length === 0 && <p className="nz-muted">{t("conversations.empty")}</p>}
          {item.messages.map((message) => (
            <MessageView key={message.id} message={message} />
          ))}
        </Card>
      )}

      <Modal
        open={renaming}
        title={t("conversations.rename")}
        onClose={() => setRenaming(false)}
        footer={
          <>
            <Button onClick={() => setRenaming(false)}>{t("common.cancel")}</Button>
            <Button
              variant="primary"
              disabled={!title.trim()}
              onClick={() => {
                void update({ title }).then(() => setRenaming(false));
              }}
            >
              {t("common.save")}
            </Button>
          </>
        }
      >
        <Field label={t("conversations.renameLabel")} htmlFor="title-input">
          <TextInput
            id="title-input"
            value={title}
            maxLength={webConfig.limits.maxTitleLength}
            autoFocus
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
      </Modal>

      <ConfirmDialog
        open={deleting}
        danger
        title={t("conversations.delete")}
        text={t("conversations.deleteConfirm", { title: item?.title ?? "" })}
        confirmLabel={t("common.delete")}
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          try {
            await api.deleteConversation(params.id);
            toast.show(t("conversations.deleted"), "success");
            router.push("/conversations");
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
