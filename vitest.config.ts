import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Fora do Next, "server-only" sempre lança erro. Aqui ele não faz nada.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    // Preparar o Postgres em memória leva alguns segundos com a máquina ocupada.
    hookTimeout: 60_000,
    environment: "node",
    include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts", "evals/*.test.ts", "scripts/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/domain/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/**/fixtures.ts"],
      reporter: ["text", "html"],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
