"use client";

import { useState } from "react";
import type { IndexRate } from "@/domain/indexes/accumulated";
import type { LeaseContract } from "@/domain/lease/contract";
import type { PriceIndex } from "@/domain/lease/types";
import { Simulation } from "@/features/simulation/Simulation";
import { HomeHeader } from "./HomeHeader";

type Sample = LeaseContract & { slug: string };
export type Rates = Partial<Record<PriceIndex, IndexRate | null>>;

export function Home({ samples, rates }: { samples: [Sample, ...Sample[]]; rates: Rates }) {
  const [slug, setSlug] = useState(samples[0].slug);
  const contract = samples.find((sample) => sample.slug === slug) ?? samples[0];
  const index = contract.rules.adjustment.value?.index;

  return (
    <>
      <HomeHeader options={samples} selected={contract.slug} onSelect={setSlug} />
      <Simulation
        key={contract.slug}
        contract={contract}
        rate={(index === undefined ? null : rates[index]) ?? null}
      />
    </>
  );
}
