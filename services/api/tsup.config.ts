import { defineConfig } from "tsup";

// Pakiety workspace (źródła TypeScript) wchodzą do dist; zależności z rejestru zostają zewnętrzne (node_modules z pnpm deploy).
export default defineConfig({
  entry: ["src/server.ts"],
  format: ["esm"],
  outDir: "dist",
  noExternal: [/^@nexus-pulse\//],
  clean: true,
});
