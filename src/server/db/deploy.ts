import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { seedSampleContracts } from "./sample-contracts";
import * as schema from "./schema";

/** Roda antes do build na Vercel. Migrar pede conexão direta, e a Neon informa as duas. */
const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
const environment = process.env.VERCEL_ENV ?? "production";

async function prepareDatabase() {
  if (environment !== "production") return "Banco não alterado: esta não é a publicação principal.";
  if (!connectionString) return "Sem banco ligado: o site sobe, mas sem o link privado.";
  const client = new Pool({ connectionString, max: 1 });
  const db = drizzle({ client, schema });
  try {
    await migrate(db, { migrationsFolder: "src/server/db/migrations" });
    await seedSampleContracts(db);
  } finally {
    await client.end();
  }
  return "Banco pronto: migrações aplicadas e exemplos gravados.";
}

process.stdout.write(`${await prepareDatabase()}\n`);
