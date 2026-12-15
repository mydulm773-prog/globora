import Link from "next/link";

export const metadata = {
  title: "Advertising Standards | GLOBORA",
  description: "GLOBORA advertising review, sponsored placement and advertiser standards.",
};

const rules = [
  ["Clear identification", "Paid placements must be clearly labelled as Sponsored or Advertisement and kept distinguishable from organic search results and editorial content."],
  ["Honest claims", "Ads must not use fabricated reviews, misleading prices, false urgency, impersonation, hidden fees or unsupported performance claims."],
  ["Safe destinations", "Advertiser websites and landing pages are reviewed for relevance, basic functionality and consistency with the submitted creative."],
  ["Restricted content", "GLOBORA may reject content involving illegal goods or services, scams, deceptive financial offers, malware, privacy-invasive products, or other unsafe or age-inappropriate promotions."],
  ["Review and payment", "Submitting an enquiry does not guarantee approval or publication. Campaigns are scheduled only after written approval, agreed terms and verified payment arrangements."],
  ["Measurement", "Any available impression or click figures are estimates of activity, not proof of unique people, sales or business outcomes. GLOBORA does not guarantee reach, clicks, conversions or revenue."],
];

export default function AdvertisingStandardsPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-5 py-12 text-slate-900">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
        <Link href="/" className="font-bold text-blue-700">GLOBORA</Link>
        <p className="mt-8 text-xs font-bold uppercase tracking-widest text-blue-700">Trust and safety</p>
        <h1 className="mt-2 text-3xl font-bold">Advertising Standards</h1>
        <p className="mt-4 leading-7 text-slate-600">These standards describe how GLOBORA intends to review paid search placements, homepage display ads and business promotions. They apply to advertiser submissions and published promotional content.</p>
        <div className="mt-8 space-y-6">
          {rules.map(([title, description], index) => (
            <section key={title}>
              <h2 className="text-lg font-semibold">{index + 1}. {title}</h2>
              <p className="mt-2 leading-7 text-slate-600">{description}</p>
            </section>
          ))}
        </div>
        <h2 className="mt-8 text-xl font-semibold">Reporting an advertisement</h2>
        <p className="mt-2 leading-7 text-slate-600">If an advertisement appears deceptive, unsafe or incorrectly labelled, stop interacting with it and use the contact channel displayed on the live GLOBORA service to report the page and explain the concern. Do not include passwords, one-time codes or payment credentials.</p>
        <p className="mt-8 text-xs text-slate-500">These are operational standards, not a complete contract or legal policy. Applicable law and any signed campaign agreement take precedence.</p>
        <div className="mt-8 border-t pt-5 text-sm"><Link href="/advertise" className="text-blue-700 hover:underline">Advertise with GLOBORA</Link><span className="mx-3 text-slate-300">·</span><Link href="/affiliate-disclosure" className="text-blue-700 hover:underline">Affiliate disclosure</Link></div>
      </article>
    </main>
  );
}
