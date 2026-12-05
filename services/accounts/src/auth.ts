// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/auth.ts
// Responsibility:   Password hashing and verification, registration, login and session creation and lookup against the accounts database.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/accounts — logika kont: rejestracja, logowanie, sesje. Hasła haszowane scrypt (node:crypto, bez zależności).
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { config } from "./config.js";
import { ask } from "./db.js";

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

export async function hash(password: string): Promise<string> {
  const sol = randomBytes(16);
  const key = (await scryptAsync(password, sol, KEY_LENGTH)) as Buffer;
  return `scrypt$${sol.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, saved: string): Promise<boolean> {
  const [scheme, solHex, keyHex] = saved.split("$");
  if (scheme !== "scrypt" || !solHex || !keyHex) return false;
  const key = Buffer.from(keyHex, "hex");
  const derived = (await scryptAsync(password, Buffer.from(solHex, "hex"), key.length)) as Buffer;
  return key.length === derived.length && timingSafeEqual(key, derived);
}

export async function register(email: string, name: string, password: string): Promise<AuthUser> {
  const emailN = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailN)) throw new Error("invalid_email");
  if (password.length < config.limits.passwordMinLength) throw new Error("weak_password");
  const passwordHash = await hash(password);
  try {
    const result = await ask<AuthUser & { password_hash: string }>(
      `insert into accounts (id, email, name, password_hash)
       values ($1, $2, $3, $4)
       returning id, email, name, to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at`,
      [randomUUID(), emailN, name.trim() || emailN.split("@")[0], passwordHash],
    );
    return result.rows[0]!;
  } catch (e) {
    if (String((e as { code?: string }).code) === "23505") throw new Error("email_taken");
    throw e;
  }
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const result = await ask<AuthUser & { password_hash: string }>(
    `select id, email, name, password_hash,
            to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
     from accounts where email = $1`,
    [email.trim().toLowerCase()],
  );
  const account = result.rows[0];
  if (!account || !(await verifyPassword(password, account.password_hash))) throw new Error("invalid_credentials");
  return { id: account.id, email: account.email, name: account.name, created_at: account.created_at };
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expires_at = new Date(Date.now() + config.session.ttlHours * 3600 * 1000);
  await ask("insert into sessions (token, account_id, expires_at) values ($1, $2, $3)", [
    token,
    userId,
    expires_at.toISOString(),
  ]);
  return token;
}

export async function userFromSession(token: string | undefined): Promise<AuthUser | null> {
  if (!token) return null;
  const result = await ask<AuthUser>(
    `select k.id, k.email, k.name,
            to_char(k.created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
     from sessions s join accounts k on k.id = s.account_id
     where s.token = $1 and s.expires_at > now()`,
    [token],
  );
  return result.rows[0] ?? null;
}

export async function deleteSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await ask("delete from sessions where token = $1", [token]);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
