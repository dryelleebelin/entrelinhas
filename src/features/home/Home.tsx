"use client";

import { useState } from "react";
import { rateFor, type PublishedRates } from "@/domain/indexes/accumulated";
import type { LeaseContract } from "@/domain/lease/contract";
import { Simulation } from "@/features/simulation/Simulation";
import { HomeHeader } from "./HomeHeader";

type Sample = LeaseContract & { slug: string };

export function Home({ samples, rates }: { samples: [Sample, ...Sample[]]; rates: PublishedRates }) {
  const [slug, setSlug] = useState(samples[0].slug);
  const contract = samples.find((sample) => sample.slug === slug) ?? samples[0];

  return (
    <>
      <HomeHeader options={samples} selected={contract.slug} onSelect={setSlug} />
      <Simulation
        key={contract.slug}
        contract={contract}
        rate={rateFor(rates, contract.rules.adjustment.value?.index)}
      />
    </>
  );
}
