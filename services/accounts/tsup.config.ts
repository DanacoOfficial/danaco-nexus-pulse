// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/tsup.config.ts
// Responsibility:   Bundles the accounts service entry point to dist for the release, inlining workspace packages.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { defineConfig } from "tsup";

// Pakiety workspace (źródła TypeScript) wchodzą do dist; zależności z rejestru zostają zewnętrzne (node_modules z pnpm deploy).
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  outDir: "dist",
  noExternal: [/^@nexus-pulse\//],
  clean: true,
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
