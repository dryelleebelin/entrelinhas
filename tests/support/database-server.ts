import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

/** Banco dos testes de navegador: vive na memória, começa vazio e some no fim. */
const db = new PGlite();
await migrate(drizzle({ client: db }), { migrationsFolder: "src/server/db/migrations" });
// Cada parte do servidor do Next abre a própria reserva de conexões, e o que passa do limite é derrubado.
await new PGLiteSocketServer({ db, port: Number(process.argv[2]), maxConnections: 50 }).start();
