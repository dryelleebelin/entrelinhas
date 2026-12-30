import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const outsideDomain = {
  regex: "^(?!\\.{1,2}/)",
  message: "O domínio não importa nada de fora dele: só caminhos relativos dentro de src/domain.",
};
const leavesDomain = {
  regex: "^\\.\\./\\.\\./",
  message: "Este caminho sai de src/domain.",
};

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "no-console": "error",
    },
  },
  {
    files: ["src/domain/**/*.ts"],
    ignores: ["src/domain/**/*.test.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [outsideDomain, leavesDomain] }],
    },
  },
  // A avaliação é um comando de terminal: o relatório sai pelo console.
  { files: ["evals/**/*.ts"], rules: { "no-console": "off" } },
  globalIgnores([
    ".next/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "referencia/**",
    "next-env.d.ts",
  ]),
]);
