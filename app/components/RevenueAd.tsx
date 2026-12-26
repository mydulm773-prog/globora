"use client";

import { useEffect, useRef } from "react";
import { supabase } from "../../lib/supabase";

export type RevenueAdItem = {
  id: string;
  title: string;
  description: string | null;
  destination_url: string | null;
  advertiser: string | null;
  placement: string;
};

function safeDestination(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function RevenueAd({ ad }: { ad: RevenueAdItem }) {
  const impressionRecorded = useRef(false);
  const destination = safeDestination(ad.destination_url);

  useEffect(() => {
    if (impressionRecorded.current) return;
    impressionRecorded.current = true;
    void supabase.rpc("record_globora_ad_impression", { p_campaign_id: ad.id });
  }, [ad.id]);

  return (
    <article className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
        <span aria-label="Sponsored advertisement">Sponsored · বিজ্ঞাপন</span>
        {ad.advertiser ? <span className="normal-case font-normal">· {ad.advertiser}</span> : null}
      </div>
      <h2 className="mt-2 text-base font-semibold text-slate-900">{ad.title}</h2>
      {ad.description ? <p className="mt-1 text-sm text-slate-600">{ad.description}</p> : null}
      {destination ? (
        <a
          href={destination}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => {
            void supabase.rpc("record_globora_ad_click", { p_campaign_id: ad.id });
          }}
          className="mt-3 inline-flex rounded-lg bg-amber-700 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-800"
        >
          Visit sponsor
        </a>
      ) : null}
    </article>
  );
}
