// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/typescript/src/index.ts
// Responsibility:   Package entry point re-exporting the environment reader, shared variables and server helpers.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// @nexus-pulse/core — wspólna konfiguracja i odczyt zmiennych środowiskowych dla całego monorepo.
// Zasada: zero kodu sztywnego. Wartości biorą się ze zmiennych DANACO_NEXUS_PULSE_* czytanych wyłącznie przez
// EnvironmentReader w module konfiguracji składnika; sekrety z plików wskazanych zmiennymi *_FILE.
// Punkt wejścia dla usług Node. Aplikacja web importuje `@nexus-pulse/core/environment` (bez node:fs).

export {
  ConfigurationError,
  ENVIRONMENT_PREFIX,
  EnvironmentReader,
  inspectConfiguration,
  readConfiguration,
  type Declaration,
  type EnvironmentSource,
  type SecretFiles,
  type Specification,
} from "./environment.js";
export { DEFAULT_STAGE, STAGES, readServiceFeatures, readStage, readVersion, type Stage } from "./configuration.js";
export { NODE_SECRET_FILES, inspectServiceConfiguration, readServiceConfiguration } from "./server.js";

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
