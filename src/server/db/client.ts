import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema";

/** Serve para a Neon, para o Postgres do CI e para o PGlite dos testes. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

let database: Database | undefined;

/** `null` quando não há banco configurado: a página inicial continua funcionando sem ele. */
export function getDatabase(): Database | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;
  database ??= drizzle({
    client: new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5_000 }),
    schema,
  });
  return database;
}
