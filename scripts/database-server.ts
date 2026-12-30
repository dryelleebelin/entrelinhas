import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { startPostgresServer } from "./postgres-server";

/** Com uma pasta, guarda os dados nela. Sem pasta, vive na memória e já nasce migrado, para os testes. */
const [port, folder] = process.argv.slice(2);
if (folder) mkdirSync(folder, { recursive: true });
const db = new PGlite(folder);
if (!folder) await migrate(drizzle({ client: db }), { migrationsFolder: "src/server/db/migrations" });
const server = await startPostgresServer(db, Number(port));
process.stdout.write(`Banco pronto: DATABASE_URL=postgres://postgres@127.0.0.1:${server.port}/postgres\n`);
