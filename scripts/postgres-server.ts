import { createServer, type AddressInfo, type Socket } from "node:net";
import type { PGlite } from "@electric-sql/pglite";

type Turn = { socket: Socket; messages: Uint8Array[] };

const STARTUP_HEADER = 4;
const MESSAGE_HEADER = 5;
const byte = (letter: string) => letter.charCodeAt(0);
/** A consulta só acaba em Sync ou Query. Antes disso, passar a vez mistura as conexões. */
const ENDS_A_TURN = [byte("S"), byte("Q")];
const ROLLBACK = Buffer.from("Q\0\0\0\rROLLBACK\0", "latin1");

/** A resposta termina com o estado da sessão: "I" quer dizer fora de transação. */
const leavesTransactionOpen = (reply: Uint8Array) => reply.at(-6) === byte("Z") && reply.at(-1) !== byte("I");

/**
 * Atende várias conexões com um PGlite, que tem uma sessão só. Cada conexão usa o banco por uma
 * consulta inteira ou, se abriu uma transação, até ela terminar.
 */
export async function startPostgresServer(db: PGlite, port: number) {
  const waiting: Turn[] = [];
  const sockets = new Set<Socket>();
  let inTransaction: Socket | null = null;
  let working = false;

  async function work() {
    if (working) return;
    working = true;
    for (;;) {
      const index = inTransaction ? waiting.findIndex(({ socket }) => socket === inTransaction) : 0;
      const turn = index < 0 ? undefined : waiting.splice(index, 1)[0];
      if (!turn) break;
      let reply: Uint8Array = new Uint8Array();
      try {
        for (const message of turn.messages) {
          reply = await db.execProtocolRaw(message);
          if (!turn.socket.destroyed) turn.socket.write(reply);
        }
      } catch {
        turn.socket.destroy();
      }
      inTransaction = leavesTransactionOpen(reply) ? turn.socket : null;
    }
    working = false;
  }

  function take(socket: Socket, messages: Uint8Array[]) {
    waiting.push({ socket, messages });
    void work();
  }

  const server = createServer((socket) => {
    sockets.add(socket);
    socket.setNoDelay(true);
    let buffer = Buffer.alloc(0);
    let started = false;
    let messages: Uint8Array[] = [];

    socket.on("data", (data) => {
      buffer = Buffer.concat([buffer, data]);
      for (;;) {
        // A primeira mensagem não tem a letra do tipo, só o tamanho.
        if (buffer.length < (started ? MESSAGE_HEADER : STARTUP_HEADER)) return;
        const length = started ? 1 + buffer.readInt32BE(1) : buffer.readInt32BE(0);
        if (buffer.length < length) return;
        const message = new Uint8Array(buffer.subarray(0, length));
        buffer = buffer.subarray(length);
        if (started && message[0] === byte("X")) return void socket.end();
        messages.push(message);
        if (started && !ENDS_A_TURN.includes(message[0] ?? 0)) continue;
        started = true;
        take(socket, messages);
        messages = [];
      }
    });
    socket.on("error", () => socket.destroy());
    socket.on("close", () => {
      sockets.delete(socket);
      take(socket, [ROLLBACK]);
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });

  return {
    port: (server.address() as AddressInfo).port,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) socket.destroy();
      }),
  };
}
