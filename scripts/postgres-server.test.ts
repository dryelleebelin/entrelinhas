import type { Socket } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { Client } from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startPostgresServer } from "./postgres-server";

let db: PGlite;
let server: Awaited<ReturnType<typeof startPostgresServer>>;

beforeAll(async () => {
  db = new PGlite();
  await db.exec("create table notes (body text)");
  server = await startPostgresServer(db, 0);
});

afterAll(async () => {
  await server.close();
  await db.close();
});

const open = async () => {
  const client = new Client({ host: "127.0.0.1", port: server.port, user: "postgres", database: "postgres" });
  await client.connect();
  return client;
};
const socketOf = (client: Client) =>
  (client as unknown as { connection: { stream: Socket } }).connection.stream;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test("uma consulta que chega em pedaços não se mistura com a de outra conexão", async () => {
  const [slow, fast] = await Promise.all([open(), open()]);
  const stream = socketOf(slow);
  const write = stream.write.bind(stream);
  const pieces: Buffer[] = [];
  stream.write = ((piece: Buffer) => pieces.push(Buffer.from(piece)) > 0) as typeof stream.write;
  const answer = slow.query("select $1::int as a", [1]);
  await pause(50);
  stream.write = write;

  const bytes = Buffer.concat(pieces);
  const firstMessage = 1 + bytes.readInt32BE(1);
  write(bytes.subarray(0, firstMessage));
  await pause(100);
  const other = await fast.query("select $1::int as a, $2::text as b", [2, "x"]);
  write(bytes.subarray(firstMessage));

  expect(other.rows).toEqual([{ a: 2, b: "x" }]);
  expect((await answer).rows).toEqual([{ a: 1 }]);
  await Promise.all([slow.end(), fast.end()]);
});

test("enquanto uma transação está aberta, as outras conexões esperam", async () => {
  const [writer, reader] = await Promise.all([open(), open()]);
  await writer.query("begin");
  await writer.query("insert into notes values ($1)", ["rascunho"]);
  const count = reader.query("select count(*)::int as total from notes");
  await pause(50);
  await writer.query("rollback");
  expect((await count).rows).toEqual([{ total: 0 }]);
  await Promise.all([writer.end(), reader.end()]);
});

test("se a conexão cai no meio da transação, ela é desfeita e a fila anda", async () => {
  const [broken, reader] = await Promise.all([open(), open()]);
  broken.on("error", () => undefined);
  await broken.query("begin");
  await broken.query("insert into notes values ('perdida')");
  const count = reader.query("select count(*)::int as total from notes");
  socketOf(broken).destroy();
  expect((await count).rows).toEqual([{ total: 0 }]);
  await reader.end();
});

test("um erro de SQL não trava a conexão, e textos grandes chegam inteiros", async () => {
  const client = await open();
  await expect(client.query("select * from nao_existe where a = $1", [1])).rejects.toMatchObject({
    code: "42P01",
  });
  const long = "á".repeat(200_000);
  expect((await client.query("select $1::text as body", [long])).rows).toEqual([{ body: long }]);
  await client.end();
});

test("dez conexões ao mesmo tempo recebem cada uma a própria resposta", async () => {
  const clients = await Promise.all(Array.from({ length: 10 }, open));
  const answers = await Promise.all(
    clients.map((client, index) => client.query("select $1::int as a", [index])),
  );
  expect(answers.map(({ rows }) => rows[0].a)).toEqual(clients.map((_, index) => index));
  await Promise.all(clients.map((client) => client.end()));
});
