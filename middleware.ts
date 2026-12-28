import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase();

  // Keep the Book entry route intact.
  if (host === "globorabook.vercel.app" && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/book/account";
    return NextResponse.redirect(url);
  }

  // The Din Vercel project shares this repository, but its root must open Din.
  const isDinHost =
    host === "globoradin.vercel.app" ||
    Boolean(host?.startsWith("globoradin-") && host.endsWith(".vercel.app"));

  if (isDinHost && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/din";
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = { matcher: ["/"] };
