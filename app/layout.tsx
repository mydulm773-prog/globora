import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GLOBORA — Connect Beyond Borders",
  description: "A world without limits. Share moments, discover people and connect globally.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
