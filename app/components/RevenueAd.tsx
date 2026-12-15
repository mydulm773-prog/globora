"use client";

import { useEffect } from "react";
import { supabase } from "../../lib/supabase";

export type RevenueAdItem = {
  id: string;
  title: string;
  description: string | null;
  destination_url: string | null;
  advertiser: string | null;
  placement: string;
};

export function RevenueAd({ ad }: { ad: RevenueAdItem }) {
  useEffect(() => {
    void supabase.rpc("record_globora_ad_impression", { p_campaign_id: ad.id });
  }, [ad.id]);

  return (
    <article className="rounded-xl border border-amber-200 bg-amber-50/60 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
        <span>Sponsored</span>
        {ad.advertiser ? <span className="normal-case font-normal">· {ad.advertiser}</span> : null}
      </div>
      <h2 className="mt-2 text-base font-semibold text-slate-900">{ad.title}</h2>
      {ad.description ? <p className="mt-1 text-sm text-slate-600">{ad.description}</p> : null}
      {ad.destination_url ? (
        <a
          href={ad.destination_url}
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
