"use client";
import type * as React from "react";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

export type ToastKind = "info" | "success" | "error";

interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
}

interface ToastValue {
  show: (text: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastValue | null>(null);
const LIFETIME_MS = 4200;

export function ToastProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => setItems((current) => current.filter((item) => item.id !== id)), []);

  const show = useCallback(
    (text: string, kind: ToastKind = "info") => {
      counter.current += 1;
      const id = counter.current;
      setItems((current) => [...current.slice(-3), { id, kind, text }]);
      setTimeout(() => dismiss(id), LIFETIME_MS);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="nz-toasts" role="status" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className="nz-toast" data-kind={item.kind}>
            <span>{item.text}</span>
            <button type="button" className="nz-toast-close" onClick={() => dismiss(item.id)} aria-label="×">
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastValue {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast poza ToastProvider");
  return value;
}
