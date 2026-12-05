// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import { defineConfig } from "vitest/config";

// Testy przekrojowe uruchamiają aplikację kont w pamięci (`app.inject`), bez bazy danych i bez sieci.
export default defineConfig({
  root: import.meta.dirname,
  test: {
    environment: "node",
    include: ["integration/**/*.test.ts", "security/**/*.test.ts", "performance/**/*.perf.ts"],
    testTimeout: 30_000,
  },
});
