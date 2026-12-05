// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/components/ui.tsx
// Responsibility:   Shared interface primitives: buttons, cards, badges, fields, menus, skeletons and dialogs.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

"use client";
import type * as React from "react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { initials } from "@/lib/format";
import { useI18n } from "@/state/i18n";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  className = "",
  children,
  disabled,
  ...rest
}: ButtonProps): React.JSX.Element {
  return (
    <button
      type="button"
      className={`nz-button ${className}`}
      data-variant={variant}
      data-size={size}
      data-loading={loading}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <span className="nz-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "secondary",
  children,
  className = "",
}: {
  href: string;
  variant?: ButtonVariant;
  children: React.ReactNode;
  className?: string;
}): React.JSX.Element {
  return (
    <a href={href} className={`nz-button ${className}`} data-variant={variant} data-size="md">
      {children}
    </a>
  );
}

export function IconButton({
  label,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }): React.JSX.Element {
  return (
    <button type="button" className="nz-icon-button" aria-label={label} title={label} {...rest}>
      {children}
    </button>
  );
}

export function Card({
  children,
  className = "",
  as: Tag = "section",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}): React.JSX.Element {
  return <Tag className={`nz-card ${className}`}>{children}</Tag>;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}): React.JSX.Element {
  return (
    <header className="nz-page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="nz-muted">{subtitle}</p>}
      </div>
      {actions && <div className="nz-page-actions">{actions}</div>}
    </header>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: React.ReactNode;
  htmlFor?: string;
}): React.JSX.Element {
  return (
    <div className="nz-field" data-invalid={Boolean(error)}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && !error && <p className="nz-hint">{hint}</p>}
      {error && (
        <p className="nz-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>): React.JSX.Element {
  return <input className="nz-input" {...props} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>): React.JSX.Element {
  return <textarea className="nz-input nz-textarea" {...props} />;
}

export function Switch({
  checked,
  onChange,
  label,
  hint,
  disabled = false,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
}): React.JSX.Element {
  const id = useId();
  return (
    <div className="nz-switch-row">
      <div className="nz-switch-text">
        <label htmlFor={id}>{label}</label>
        {hint && <p className="nz-hint">{hint}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className="nz-switch"
        onClick={() => onChange(!checked)}
      >
        <span className="nz-switch-thumb" />
      </button>
    </div>
  );
}

export interface Option<T extends string> {
  value: T;
  label: string;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  label: string;
}): React.JSX.Element {
  return (
    <div className="nz-segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          data-active={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({
  value,
  tabs,
  onChange,
  label,
}: {
  value: T;
  tabs: readonly Option<T>[];
  onChange: (value: T) => void;
  label: string;
}): React.JSX.Element {
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const index = tabs.findIndex((tab) => tab.value === value);
    if (event.key === "ArrowRight") onChange(tabs[(index + 1) % tabs.length]!.value);
    if (event.key === "ArrowLeft") onChange(tabs[(index - 1 + tabs.length) % tabs.length]!.value);
  };
  return (
    <div className="nz-tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          id={`tab-${tab.value}`}
          aria-selected={tab.value === value}
          aria-controls={`panel-${tab.value}`}
          tabIndex={tab.value === value ? 0 : -1}
          data-active={tab.value === value}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({ id, children }: { id: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className="nz-tabpanel">
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "accent" | "ok" | "warn" | "danger";
}): React.JSX.Element {
  return (
    <span className="nz-badge" data-tone={tone}>
      {children}
    </span>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }): React.JSX.Element {
  return (
    <span className="nz-avatar" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function Kbd({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <kbd className="nz-kbd">{children}</kbd>;
}

export function Spinner({ label }: { label?: string }): React.JSX.Element {
  return (
    <span className="nz-spinner-wrap" role="status">
      <span className="nz-spinner" aria-hidden="true" />
      {label && <span className="nz-muted">{label}</span>}
    </span>
  );
}

export function Skeleton({ lines = 3, className = "" }: { lines?: number; className?: string }): React.JSX.Element {
  return (
    <div className={`nz-skeleton ${className}`} aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} style={{ width: `${95 - ((index * 17) % 40)}%` }} />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text?: string;
  action?: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="nz-empty">
      <svg
        viewBox="0 0 48 48"
        width="44"
        height="44"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <circle cx="24" cy="24" r="17" opacity="0.35" />
        <path d="M16 27c2.5 4 13.5 4 16 0" strokeLinecap="round" />
        <circle cx="18" cy="20" r="1.6" fill="currentColor" />
        <circle cx="30" cy="20" r="1.6" fill="currentColor" />
      </svg>
      <h2>{title}</h2>
      {text && <p className="nz-muted">{text}</p>}
      {action}
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }): React.JSX.Element {
  const { t } = useI18n();
  return (
    <div className="nz-error-note" role="alert">
      <span>{message}</span>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      )}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}): React.JSX.Element | null {
  const { t } = useI18n();
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const previous = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    previous.current = document.activeElement;
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
      if (event.key === "Tab" && dialog.current) {
        const focusable = dialog.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (previous.current instanceof HTMLElement) previous.current.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="nz-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={dialog} className="nz-modal" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="nz-modal-head">
          <h2 id={titleId}>{title}</h2>
          <IconButton label={t("common.close")} onClick={onClose}>
            ×
          </IconButton>
        </div>
        <div className="nz-modal-body">{children}</div>
        {footer && <div className="nz-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel,
  danger = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}): React.JSX.Element | null {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      onClose();
    }
  }, [onConfirm, onClose]);
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button variant={danger ? "danger" : "primary"} loading={busy} onClick={() => void run()}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p>{text}</p>
    </Modal>
  );
}

export function Pagination({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}): React.JSX.Element | null {
  const { t } = useI18n();
  if (pages <= 1) return null;
  return (
    <nav className="nz-pagination" aria-label="pagination">
      <Button size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t("common.previous")}
      </Button>
      <span className="nz-muted">{t("conversations.page", { page, pages })}</span>
      <Button size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        {t("common.next")}
      </Button>
    </nav>
  );
}

export function Menu({
  label,
  ariaLabel,
  children,
  align = "right",
}: {
  label: React.ReactNode;
  ariaLabel?: string;
  children: React.ReactNode;
  align?: "left" | "right";
}): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent): void => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="nz-menu" ref={root}>
      <button
        type="button"
        className="nz-menu-trigger"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {label}
      </button>
      {open && (
        <div className="nz-menu-list" role="menu" data-align={align} onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  children,
  onClick,
  href,
  danger = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
}): React.JSX.Element {
  if (href) {
    return (
      <a role="menuitem" className="nz-menu-item" data-danger={danger} href={href}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" role="menuitem" className="nz-menu-item" data-danger={danger} onClick={onClick}>
      {children}
    </button>
  );
}

export function Meter({ value, max = 4, label }: { value: number; max?: number; label: string }): React.JSX.Element {
  return (
    <div
      className="nz-meter"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
    >
      {Array.from({ length: max }, (_, index) => (
        <span key={index} data-on={index < value} data-level={value} />
      ))}
    </div>
  );
}

export function BarChart({
  data,
  label,
}: {
  data: readonly { day: string; value: number }[];
  label: string;
}): React.JSX.Element {
  const max = Math.max(1, ...data.map((item) => item.value));
  return (
    <div className="nz-bars" role="img" aria-label={label}>
      {data.map((item) => (
        <span
          key={item.day}
          className="nz-bar"
          title={`${item.day}: ${item.value}`}
          style={{ height: `${Math.max(4, (item.value / max) * 100)}%` }}
          data-empty={item.value === 0}
        />
      ))}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
