import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const hostname = request.nextUrl.hostname.toLowerCase();

  // The shared repository serves separate Vercel products. Keep the Din
  // production hostname rooted at the Din experience without changing Book
  // or the standalone GLOBORA Search host.
  const isDinHost =
    hostname === "globoradin.vercel.app" ||
    hostname.startsWith("globoradin-");

  if (isDinHost && request.nextUrl.pathname === "/") {
    const destination = request.nextUrl.clone();
    destination.pathname = "/din";
    return NextResponse.rewrite(destination);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/"],
};
