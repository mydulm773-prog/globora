import Link from "next/link";

export const metadata = {
  title: "Affiliate Disclosure | GLOBORA",
  description: "How GLOBORA identifies affiliate links and commissions.",
};

export default function AffiliateDisclosurePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-5 py-12 text-slate-900">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
        <Link href="/" className="font-bold text-blue-700">GLOBORA</Link>
        <p className="mt-8 text-xs font-bold uppercase tracking-widest text-blue-700">Transparency</p>
        <h1 className="mt-2 text-3xl font-bold">Affiliate Disclosure</h1>
        <p className="mt-4 leading-7 text-slate-600">Some links shown on GLOBORA may be affiliate links. If you follow one and later make an eligible purchase or complete an eligible action, GLOBORA may receive a commission from the partner.</p>
        <h2 className="mt-8 text-xl font-semibold">How we identify these links</h2>
        <p className="mt-2 leading-7 text-slate-600">Affiliate recommendations must be visibly identified as affiliate or partner links. The partner name and any material commission information supplied to us should be shown where available. A normal link is not an endorsement or a guarantee about a partner.</p>
        <h2 className="mt-8 text-xl font-semibold">Does it cost you more?</h2>
        <p className="mt-2 leading-7 text-slate-600">A partner sets its own prices and terms. An affiliate commission should not add a separate fee to your purchase, but prices, delivery charges, eligibility and return rules are controlled by the partner.</p>
        <h2 className="mt-8 text-xl font-semibold">Independent decisions</h2>
        <p className="mt-2 leading-7 text-slate-600">You are free to compare alternatives and buy directly from a seller. GLOBORA does not guarantee product quality, availability, delivery, refunds or partner service. Check the seller&apos;s current terms before purchasing.</p>
        <h2 className="mt-8 text-xl font-semibold">Questions or corrections</h2>
        <p className="mt-2 leading-7 text-slate-600">For a question about a specific link, use the GLOBORA contact channel displayed on the live service. Do not send payment details or passwords in a message.</p>
        <p className="mt-10 text-xs text-slate-500">This page explains GLOBORA&apos;s intended disclosure practice. It is not legal or financial advice.</p>
        <div className="mt-8 border-t pt-5 text-sm"><Link href="/advertise" className="text-blue-700 hover:underline">Advertising information</Link><span className="mx-3 text-slate-300">·</span><Link href="/monetize" className="text-blue-700 hover:underline">Earn with GLOBORA</Link></div>
      </article>
    </main>
  );
}
