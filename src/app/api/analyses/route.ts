import { handleCreate } from "@/server/analyses/handle-analysis";
import { getDatabase } from "@/server/db/client";

export const POST = (request: Request) => handleCreate(request, getDatabase());
