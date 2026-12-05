// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/vitest.config.ts
// Responsibility:   Vitest configuration of the API package: sets the required variables for tests.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import { defineConfig } from "vitest/config";

// Plik ustawia wartości zmiennych wymaganych przez config.ts na czas testów (adresy lokalne, bez sieci).
export default defineConfig({
  test: {
    env: {
      DANACO_NEXUS_PULSE_API_PORT: "9080",
      DANACO_NEXUS_PULSE_ACCOUNTS_URL: "http://127.0.0.1:9081",
    },
  },
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
