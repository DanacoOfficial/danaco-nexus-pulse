// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/vitest.config.mts
// Responsibility:   Vitest configuration of the cross-cutting tests: root directory, included files, timeout and required variables.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { defineConfig } from "vitest/config";

// Testy przekrojowe uruchamiają aplikację kont w pamięci (`app.inject`), bez bazy danych i bez sieci.
export default defineConfig({
  root: import.meta.dirname,
  test: {
    environment: "node",
    env: {
      DANACO_NEXUS_PULSE_API_PORT: "9080",
      DANACO_NEXUS_PULSE_ACCOUNTS_URL: "http://127.0.0.1:9081",
      DANACO_NEXUS_PULSE_ACCOUNTS_PORT: "9081",
      DANACO_NEXUS_PULSE_DB_HOST: "127.0.0.1",
      DANACO_NEXUS_PULSE_SESSION_SECRET_FILE: new URL("./fixtures/session-secret.txt", import.meta.url).pathname,
    },
    include: ["integration/**/*.test.ts", "security/**/*.test.ts", "performance/**/*.perf.ts"],
    testTimeout: 30_000,
  },
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
