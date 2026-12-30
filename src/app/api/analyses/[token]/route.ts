import { handleDelete } from "@/server/analyses/handle-analysis";
import { getDatabase } from "@/server/db/client";

export async function DELETE(_request: Request, { params }: RouteContext<"/api/analyses/[token]">) {
  const { token } = await params;
  return handleDelete(token, getDatabase());
}
