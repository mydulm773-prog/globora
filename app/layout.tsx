import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GLOBORA Search — Search Anything",
  description: "Discover the World. Search Everything. Search the web in Bangla and English with GLOBORA.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
