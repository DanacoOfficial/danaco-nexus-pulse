"use client";
import type * as React from "react";
// Konto: logowanie i rejestracja. Wywołuje usługę kont pod /api/auth (w produkcji kieruje tam Caddy).
import { useEffect, useState } from "react";

const BAZA = process.env.NEXUS_ZIKO_PUBLIC_ACCOUNTS_URL ?? "";

interface Uzytkownik {
  email: string;
  nazwa: string;
}

export default function Konto(): React.JSX.Element {
  const [tryb, setTryb] = useState<"login" | "rejestracja">("login");
  const [email, setEmail] = useState("");
  const [nazwa, setNazwa] = useState("");
  const [haslo, setHaslo] = useState("");
  const [komunikat, setKomunikat] = useState("");
  const [uzytkownik, setUzytkownik] = useState<Uzytkownik | null>(null);

  useEffect(() => {
    void fetch(`${BAZA}/api/auth/me`, { credentials: "include" })
      .then((o) => (o.ok ? o.json() : null))
      .then((d) => d && setUzytkownik(d.uzytkownik))
      .catch(() => undefined);
  }, []);

  async function wyslij(): Promise<void> {
    setKomunikat("");
    const sciezka = tryb === "login" ? "/api/auth/login" : "/api/auth/register";
    const odp = await fetch(`${BAZA}${sciezka}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify(tryb === "login" ? { email, haslo } : { email, nazwa, haslo }),
    });
    const dane = await odp.json().catch(() => ({}));
    if (odp.ok) setUzytkownik(dane.uzytkownik);
    else setKomunikat(opisBledu(dane.blad));
  }

  async function wyloguj(): Promise<void> {
    await fetch(`${BAZA}/api/auth/logout`, { method: "POST", credentials: "include" });
    setUzytkownik(null);
  }

  return (
    <main className="nexus-konto-strona">
      <a className="nexus-konto-powrot" href="/">
        ← Nexus Ziko
      </a>
      <div className="nexus-karta">
        {uzytkownik ? (
          <>
            <h1>Cześć, {uzytkownik.nazwa}</h1>
            <p className="nexus-mglisty">Jesteś zalogowany jako {uzytkownik.email}.</p>
            <button className="nexus-glowny" onClick={() => void wyloguj()}>
              Wyloguj
            </button>
          </>
        ) : (
          <>
            <h1>{tryb === "login" ? "Zaloguj się" : "Załóż konto"}</h1>
            <div className="nexus-przelacznik" style={{ marginBottom: "var(--nexus-space-md)" }}>
              <button data-aktywny={tryb === "login"} onClick={() => setTryb("login")}>
                Logowanie
              </button>
              <button data-aktywny={tryb === "rejestracja"} onClick={() => setTryb("rejestracja")}>
                Rejestracja
              </button>
            </div>
            {tryb === "rejestracja" && (
              <input
                placeholder="Imię"
                aria-label="Imię"
                autoComplete="given-name"
                value={nazwa}
                onChange={(e) => setNazwa(e.target.value)}
              />
            )}
            <input
              placeholder="E-mail"
              aria-label="E-mail"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              placeholder="Hasło (min. 8 znaków)"
              aria-label="Hasło (min. 8 znaków)"
              type="password"
              autoComplete={tryb === "login" ? "current-password" : "new-password"}
              value={haslo}
              onChange={(e) => setHaslo(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void wyslij()}
            />
            {komunikat && <p className="nexus-blad">{komunikat}</p>}
            <button className="nexus-glowny" onClick={() => void wyslij()}>
              {tryb === "login" ? "Zaloguj" : "Utwórz konto"}
            </button>
          </>
        )}
      </div>
    </main>
  );
}

function opisBledu(kod: string): string {
  const mapa: Record<string, string> = {
    zle_dane: "Niepoprawny e-mail lub hasło.",
    email_zajety: "Ten e-mail jest już zajęty.",
    slabe_haslo: "Hasło musi mieć co najmniej 8 znaków.",
    niepoprawny_email: "Podaj poprawny adres e-mail.",
    brak_danych: "Uzupełnij pola.",
  };
  return mapa[kod] ?? "Coś poszło nie tak. Spróbuj ponownie.";
}
