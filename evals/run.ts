import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { RULE_KEYS, type RuleKey } from "../src/domain/lease/types";
import { readContract } from "../src/domain/reader/read-contract";
import { joinWrappedLines } from "../src/domain/text/wrapped-lines";
import { compareRule, summarize, type Expected, type Outcome } from "./compare";

const SETS = ["principal", "reserva"] as const;
const MARKS: Record<Outcome, string> = { right: "certo", left: "deixado", wrong: "ERRADO" };

const args = process.argv.slice(2);
const chosen = SETS.filter((name) => args.includes(name));
const showDetails = args.includes("--detalhes");
const percent = (part: number, whole: number) => `${((100 * part) / whole).toFixed(1).replace(".", ",")}%`;

let failed = false;
for (const set of chosen.length > 0 ? chosen : SETS) {
  const folder = join(import.meta.dirname, set);
  const files = readdirSync(folder).filter((file) => file.endsWith(".txt"));
  if (files.length === 0) throw new Error(`Nenhum contrato em ${folder}`);
  const results = files.flatMap((file) => {
    const contract = basename(file, ".txt");
    const text = readFileSync(join(folder, file), "utf8");
    const { expected } = JSON.parse(readFileSync(join(folder, `${contract}.json`), "utf8")) as {
      expected: Record<RuleKey, Expected>;
    };
    const rules = readContract(joinWrappedLines(text));
    return RULE_KEYS.map((rule) => ({
      contract,
      rule,
      read: rules[rule],
      expected: expected[rule],
      ...compareRule(rule, rules[rule], expected[rule]),
    }));
  });

  const total = summarize(results);
  console.log(`\nConjunto ${set}: ${files.length} contratos, ${results.length} campos`);
  console.table(
    Object.fromEntries(
      RULE_KEYS.map((rule) => {
        const { right, left, wrong } = summarize(results.filter((result) => result.rule === rule));
        return [rule, { certos: right, "deixados para a pessoa": left, errados: wrong }];
      }),
    ),
  );
  console.log(`Campos certos: ${total.right} de ${results.length} (${percent(total.right, results.length)})`);
  console.log(`Deixados para a pessoa preencher: ${total.left}`);
  console.log(`Errados sem aviso: ${total.wrong}, sendo ${total.wrongMoney} em dinheiro`);
  console.log(`Cláusula apontada certa: ${percent(total.rightClause, total.located)} dos valores certos`);

  if (showDetails) {
    for (const { contract, rule, outcome, read, expected } of results.filter(
      (r) => r.outcome !== "right" || r.sameClause === false,
    )) {
      console.log(`\n[${outcome === "right" ? "cláusula" : MARKS[outcome]}] ${contract} / ${rule}`);
      console.log(`  esperado: ${JSON.stringify(expected)}`);
      console.log(`  lido:     ${JSON.stringify(read.value)} (${read.number}) ${read.excerpt ?? ""}`);
    }
  }
  failed ||= total.right / results.length < 0.95 || total.wrongMoney > 0;
}
console.log(`\nMeta: 95% dos campos certos e nenhum valor em dinheiro errado sem aviso. Custo: R$ 0,00.`);
process.exitCode = failed ? 1 : 0;
