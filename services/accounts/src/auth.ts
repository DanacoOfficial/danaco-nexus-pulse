// services/accounts — logika kont: rejestracja, logowanie, sesje. Hasła haszowane scrypt (node:crypto, bez zależności).
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { config } from "./config.js";
import { zapytaj } from "./db.js";

const scryptAsync = promisify(scrypt);
const DLUGOSC_KLUCZA = 64;

export interface Uzytkownik {
  id: string;
  email: string;
  nazwa: string;
  utworzono: string;
}

export async function zahaszuj(haslo: string): Promise<string> {
  const sol = randomBytes(16);
  const klucz = (await scryptAsync(haslo, sol, DLUGOSC_KLUCZA)) as Buffer;
  return `scrypt$${sol.toString("hex")}$${klucz.toString("hex")}`;
}

export async function sprawdzHaslo(haslo: string, zapisane: string): Promise<boolean> {
  const [schemat, solHex, kluczHex] = zapisane.split("$");
  if (schemat !== "scrypt" || !solHex || !kluczHex) return false;
  const klucz = Buffer.from(kluczHex, "hex");
  const wyliczony = (await scryptAsync(haslo, Buffer.from(solHex, "hex"), klucz.length)) as Buffer;
  return klucz.length === wyliczony.length && timingSafeEqual(klucz, wyliczony);
}

export async function zarejestruj(email: string, nazwa: string, haslo: string): Promise<Uzytkownik> {
  const emailN = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailN)) throw new Error("niepoprawny_email");
  if (haslo.length < 8) throw new Error("slabe_haslo");
  const hasz = await zahaszuj(haslo);
  try {
    const wynik = await zapytaj<Uzytkownik & { haslo_hash: string }>(
      `insert into konta (id, email, nazwa, haslo_hash)
       values ($1, $2, $3, $4)
       returning id, email, nazwa, to_char(utworzono, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as utworzono`,
      [randomUUID(), emailN, nazwa.trim() || emailN.split("@")[0], hasz],
    );
    return wynik.rows[0]!;
  } catch (e) {
    if (String((e as { code?: string }).code) === "23505") throw new Error("email_zajety");
    throw e;
  }
}

export async function zaloguj(email: string, haslo: string): Promise<Uzytkownik> {
  const wynik = await zapytaj<Uzytkownik & { haslo_hash: string }>(
    `select id, email, nazwa, haslo_hash,
            to_char(utworzono, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as utworzono
     from konta where email = $1`,
    [email.trim().toLowerCase()],
  );
  const konto = wynik.rows[0];
  if (!konto || !(await sprawdzHaslo(haslo, konto.haslo_hash))) throw new Error("zle_dane");
  return { id: konto.id, email: konto.email, nazwa: konto.nazwa, utworzono: konto.utworzono };
}

export async function utworzSesje(uzytkownikId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const wygasa = new Date(Date.now() + config.sesja.ttlGodziny * 3600 * 1000);
  await zapytaj("insert into sesje (token, konto_id, wygasa) values ($1, $2, $3)", [
    token,
    uzytkownikId,
    wygasa.toISOString(),
  ]);
  return token;
}

export async function uzytkownikZSesji(token: string | undefined): Promise<Uzytkownik | null> {
  if (!token) return null;
  const wynik = await zapytaj<Uzytkownik>(
    `select k.id, k.email, k.nazwa,
            to_char(k.utworzono, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as utworzono
     from sesje s join konta k on k.id = s.konto_id
     where s.token = $1 and s.wygasa > now()`,
    [token],
  );
  return wynik.rows[0] ?? null;
}

export async function usunSesje(token: string | undefined): Promise<void> {
  if (!token) return;
  await zapytaj("delete from sesje where token = $1", [token]);
}
