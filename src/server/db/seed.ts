import { getDatabase } from "./client";
import { seedSampleContracts } from "./sample-contracts";

async function seed() {
  const db = getDatabase();
  if (db === null) throw new Error("Defina DATABASE_URL antes de carregar os exemplos.");
  await seedSampleContracts(db);
  process.stdout.write("Contratos de exemplo gravados.\n");
}

seed().then(
  () => process.exit(0),
  (error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : "Falha ao gravar os exemplos"}\n`);
    process.exit(1);
  },
);
