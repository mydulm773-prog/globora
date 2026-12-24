"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../../lib/supabase";

export default function BookAdminHome() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setAllowed(data.user?.app_metadata?.role === "admin");
    });
  }, []);
  if (allowed === null) return <main className="p-6">Checking administrator access…</main>;
  if (!allowed) return <main className="p-6"><p>Administrator access required.</p><Link href="/book">Back to Book</Link></main>;
  return <main className="min-h-screen bg-slate-50 p-4 text-slate-900"><div className="mx-auto max-w-3xl space-y-4">
    <header className="rounded-2xl border bg-white p-5"><Link href="/book" className="text-sm text-blue-700">← GLOBORA Book</Link><h1 className="mt-2 text-2xl font-bold">GLOBORA Book Admin</h1><p className="mt-1 text-sm text-slate-600">Administrative tools with role-based access.</p></header>
    <Link href="/book/admin/activity" className="block rounded-2xl border bg-white p-5 hover:border-blue-400"><h2 className="font-bold">User Activity & Audit</h2><p className="mt-1 text-sm text-slate-600">Review account creation and public social actions. Private messages and sensitive personal data are excluded.</p></Link>
    <Link href="/book/admin/payments" className="block rounded-2xl border bg-white p-5 hover:border-blue-400"><h2 className="font-bold">Individual Payments & Creator Payout Register</h2><p className="mt-1 text-sm text-slate-600">Administrative payment records and payout allocation queue.</p></Link>
  </div></main>;
}
