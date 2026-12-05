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
