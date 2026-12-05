// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/vitest.config.ts
// Responsibility:   Vitest configuration of the accounts package: sets the required variables for tests.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Plik ustawia wartości zmiennych wymaganych przez config.ts na czas testów (adresy lokalne, plik sekretu z katalogu tests/fixtures).
export default defineConfig({
  test: {
    env: {
      DANACO_NEXUS_PULSE_ACCOUNTS_PORT: "9081",
      DANACO_NEXUS_PULSE_DB_HOST: "127.0.0.1",
      DANACO_NEXUS_PULSE_SESSION_SECRET_FILE: fileURLToPath(
        new URL("../../tests/fixtures/session-secret.txt", import.meta.url),
      ),
    },
  },
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
