import { sampleContract } from "@/features/simulation/sample-contract";
import { Simulation } from "@/features/simulation/Simulation";
import { SiteHeader } from "@/features/site/SiteHeader";

export default function HomePage() {
  return (
    <>
      <SiteHeader contractLabel={sampleContract.label} />
      <Simulation contract={sampleContract} />
    </>
  );
}
