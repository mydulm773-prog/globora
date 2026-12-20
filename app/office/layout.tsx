"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function OfficeLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (pathname === "/office/login") {
      setChecking(false);
      return;
    }

    let alive = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      if (!session) router.replace("/office/login");
      else setChecking(false);
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error || !data.session) router.replace("/office/login");
      else setChecking(false);
    });

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, [pathname, router]);

  if (pathname === "/office/login") return <>{children}</>;
  if (checking) {
    return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f5f7fc", color: "#52617d", fontFamily: "Arial, sans-serif" }}>Checking your GLOBORA Office session…</main>;
  }
  return <>{children}</>;
}
