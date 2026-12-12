import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";

// Figma DS3 specifies Proxima Nova (not on Google Fonts); Figtree is the stand-in used in the Figma file too.
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Log Stok Sana Sini",
  description: "Pencatatan stok harian Bar dan Kitchen",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${figtree.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
