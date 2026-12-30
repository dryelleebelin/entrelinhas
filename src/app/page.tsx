import { Home } from "@/features/home/Home";
import { getDatabase } from "@/server/db/client";
import { loadSampleContracts } from "@/server/db/sample-contracts";
import { getIndexRate } from "@/server/indexes/index-rate";

/** A página é estática e se refaz a cada 6 horas, para acompanhar o índice do mês. */
export const revalidate = 21600;

export default async function HomePage() {
  const db = getDatabase();
  const [[first, ...others], ipca, igpm] = await Promise.all([
    loadSampleContracts(db),
    getIndexRate("IPCA", { db }),
    getIndexRate("IGP-M", { db }),
  ]);
  if (!first) throw new Error("Nenhum contrato de exemplo disponível");

  return <Home samples={[first, ...others]} rates={{ IPCA: ipca, "IGP-M": igpm }} />;
}
