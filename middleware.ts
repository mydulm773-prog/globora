import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase();
  if (host === "globorabook.vercel.app" && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/book/account";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/"] };
