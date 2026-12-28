import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GLOBORA — Beyond Boundaries",
  description: "Discover the GLOBORA ecosystem: search, browse, connect, create and explore new possibilities.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
