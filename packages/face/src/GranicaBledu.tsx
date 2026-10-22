// @nexus-ziko/face — granica błędu React dla sceny 3D: wyjątek w twarzy (TalkingHead, model, shader) nie wywraca strony
// („Application error”), tylko podmienia fragment na zapas (twarz glTF albo nic — interfejs rozmowy działa dalej).
import { Component, type ErrorInfo, type ReactNode } from "react";

export interface WlasciwosciGranicy {
  children: ReactNode;
  /** co pokazać po błędzie (domyślnie nic) */
  zapas?: ReactNode;
  /** nazwa w dzienniku konsoli */
  nazwa?: string;
}

export class GranicaBledu extends Component<WlasciwosciGranicy, { blad: unknown }> {
  override state: { blad: unknown } = { blad: null };

  static getDerivedStateFromError(blad: unknown): { blad: unknown } {
    return { blad: blad ?? new Error("nieznany błąd") };
  }

  override componentDidCatch(blad: unknown, info: ErrorInfo): void {
    console.warn(`Nexus Ziko: błąd w ${this.props.nazwa ?? "scenie 3D"} — przejście na zapas`, blad, info.componentStack);
  }

  override render(): ReactNode {
    return this.state.blad ? (this.props.zapas ?? null) : this.props.children;
  }
}
