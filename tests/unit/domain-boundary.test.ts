import { ESLint } from "eslint";
import { beforeAll, expect, test } from "vitest";

const eslint = new ESLint();

async function restrictedImports(source: string) {
  const [result] = await eslint.lintText(`import value from "${source}";\nexport { value };\n`, {
    filePath: "src/domain/lease/probe.ts",
  });
  return result?.messages.filter((message) => message.ruleId === "no-restricted-imports").length;
}

// A primeira leitura da configuração carrega todos os plugins e pode levar segundos.
beforeAll(() => eslint.calculateConfigForFile("src/domain/lease/probe.ts"), 60_000);

test.each(["react", "next/navigation", "zod", "node:crypto", "@/server/db", "../../server/db"])(
  "o domínio não pode importar %s",
  async (source) => {
    expect(await restrictedImports(source)).toBe(1);
  },
);

test.each(["./money", "../text/mask"])("o domínio pode importar %s", async (source) => {
  expect(await restrictedImports(source)).toBe(0);
});
