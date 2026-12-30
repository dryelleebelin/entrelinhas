import "server-only";
import { prepareSharedAnalysis } from "@/domain/lease/shared-analysis";
import { checkContractText } from "@/domain/text/contract-text";
import type { Database } from "@/server/db/client";
import { sharedAnalysisSchema } from "@/server/lease-schema";
import { logError } from "@/server/log";
import { deleteAnalysis, MAX_ANALYSES_PER_DAY, saveAnalysis } from "./analyses";

/** O contrato mais longo aceito, com os trechos das regras, cabe com folga. */
const MAX_BODY_BYTES = 350_000;
const NO_STORE = { "cache-control": "no-store" };

const fail = (status: number) => new Response(null, { status, headers: NO_STORE });

function parseJson(content: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

export async function handleCreate(request: Request, db: Database | null): Promise<Response> {
  // Um formulário de outro site não consegue mandar JSON sem o navegador pedir licença antes.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail(415);
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return fail(413);
  // O cabeçalho pode faltar ou mentir.
  const content = await request.text();
  if (Buffer.byteLength(content) > MAX_BODY_BYTES) return fail(413);

  const body = sharedAnalysisSchema.safeParse(parseJson(content));
  if (!body.success || !checkContractText(body.data.text).ok) return fail(400);
  if (db === null) return fail(503);

  try {
    // O navegador já mascarou. Aqui é a garantia: nada chega ao banco sem passar por isto.
    const { analysis } = prepareSharedAnalysis(body.data);
    const saved = await saveAnalysis(db, analysis, { now: new Date(), perDay: MAX_ANALYSES_PER_DAY });
    if (!saved.ok) return fail(429);
    return Response.json(
      { token: saved.token, expiresAt: saved.expiresAt.toISOString() },
      { status: 201, headers: NO_STORE },
    );
  } catch (error) {
    logError("analise-gravar", error);
    return fail(503);
  }
}

/** Se o link já não existe, o resultado que a pessoa quer é o mesmo: nada guardado. */
export async function handleDelete(token: string, db: Database | null): Promise<Response> {
  if (db === null) return fail(503);
  try {
    await deleteAnalysis(db, token);
    return fail(204);
  } catch (error) {
    logError("analise-apagar", error);
    return fail(503);
  }
}
