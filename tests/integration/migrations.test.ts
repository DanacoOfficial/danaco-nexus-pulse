// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/integration/migrations.test.ts
// Responsibility:   Compares SHA-256 sums of databases/migrations/*.sql with the manifest databases/migrations-checksums.tsv and fails on any changed, missing or unlisted migration.
// Dependencies:     vitest, node:crypto, node:fs
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const MIGRATIONS = `${ROOT}databases/migrations/`;
const MANIFEST = `${ROOT}databases/migrations-checksums.tsv`;
const NAME = /^\d{3}_[a-z0-9_]+\.sql$/;

type Sums = ReadonlyMap<string, string>;

function sha256(content: Buffer | string): string {
  return createHash("sha256").update(content).digest("hex");
}

/** Wiersze wykazu: nazwa i suma; puste wiersze i komentarze (#) są pomijane. */
function parseManifest(text: string): Map<string, string> {
  const sums = new Map<string, string>();
  for (const line of text.split("\n")) {
    if (line.trim() === "" || line.startsWith("#")) continue;
    const [name, sum, ...rest] = line.split("\t");
    if (!name || !sum || rest.length > 0 || !/^[0-9a-f]{64}$/.test(sum))
      throw new Error(`niepoprawny wiersz wykazu migracji: ${line}`);
    if (sums.has(name)) throw new Error(`migracja ${name} jest w wykazie dwa razy`);
    sums.set(name, sum);
  }
  return sums;
}

/** Porównuje sumy plików z wykazem; zwraca czytelną listę problemów (pustą, gdy wszystko się zgadza). */
function compare(actual: Sums, manifest: Sums): string[] {
  const problems: string[] = [];
  for (const [name, sum] of actual) {
    const expected = manifest.get(name);
    if (expected === undefined) problems.push(`nowa migracja ${name} wymaga dopisania do wykazu: ${name}\t${sum}`);
    else if (expected !== sum)
      problems.push(
        `zmieniona zastosowana migracja ${name}: suma ${sum} zamiast ${expected}; przywróć treść z main i dodaj zmianę nową migracją`,
      );
  }
  for (const name of manifest.keys()) {
    if (!actual.has(name)) problems.push(`migracja ${name} z wykazu nie istnieje w databases/migrations`);
  }
  return problems;
}

function actualSums(): Map<string, string> {
  const sums = new Map<string, string>();
  for (const name of readdirSync(MIGRATIONS).sort()) {
    if (!name.endsWith(".sql")) continue;
    sums.set(name, sha256(readFileSync(MIGRATIONS + name)));
  }
  return sums;
}

describe("sumy kontrolne migracji", () => {
  const actual = actualSums();
  const manifest = parseManifest(readFileSync(MANIFEST, "utf8"));

  it("pliki migracji zgadzają się z wykazem bajt w bajt", () => {
    expect(compare(actual, manifest)).toEqual([]);
  });

  it("nazwy migracji mają numer, opis i rozszerzenie .sql, a numery są kolejne", () => {
    const names = [...actual.keys()];
    expect(names.filter((name) => !NAME.test(name))).toEqual([]);
    expect(names.map((name) => Number(name.slice(0, 3)))).toEqual(names.map((_, index) => index + 1));
  });

  it("zmiana jednego bajtu zastosowanej migracji oblewa porównanie", () => {
    const [name, original] = [...actual.entries()][0] as [string, string];
    const changed = new Map(actual);
    changed.set(name, sha256(Buffer.concat([readFileSync(MIGRATIONS + name), Buffer.from(" ")])));
    const problems = compare(changed, manifest);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(`zmieniona zastosowana migracja ${name}`);
    expect(problems[0]).toContain(original);
  });

  it("nagłówek dopisany do migracji zmienia sumę (dlatego migracje są wyłączone z nagłówków)", () => {
    const [name] = [...actual.keys()] as [string];
    const withHeader = sha256(`-- Copyright (c) 2026 Danaco Official\n${readFileSync(MIGRATIONS + name, "utf8")}`);
    expect(withHeader).not.toBe(actual.get(name));
  });

  it("nowa migracja bez wiersza w wykazie oblewa porównanie", () => {
    const extended = new Map(actual);
    extended.set("003_nowa.sql", sha256("select 1;\n"));
    const problems = compare(extended, manifest);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("nowa migracja 003_nowa.sql wymaga dopisania do wykazu");
  });

  it("usunięta migracja z wykazu oblewa porównanie", () => {
    const [first] = [...actual.keys()] as [string];
    const shrunk = new Map(actual);
    shrunk.delete(first);
    expect(compare(shrunk, manifest)).toEqual([`migracja ${first} z wykazu nie istnieje w databases/migrations`]);
  });

  it("wykaz odrzuca niepoprawny wiersz i powtórzoną nazwę", () => {
    expect(() => parseManifest("001_a.sql\tnie-suma\n")).toThrow(/niepoprawny wiersz/);
    const sum = "a".repeat(64);
    expect(() => parseManifest(`001_a.sql\t${sum}\n001_a.sql\t${sum}\n`)).toThrow(/dwa razy/);
    expect(parseManifest(`# komentarz\n\n001_a.sql\t${sum}\n`).get("001_a.sql")).toBe(sum);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
