import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const mainFont = Inter({
  variable: "--font-main",
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: {
    default: "LogistiX – prevoz i selidbe u BiH",
    template: "%s | LogistiX",
  },
  description:
    "Jednostavan način da pronađete prevoz ili ponudite svoje usluge prevoza u Bosni i Hercegovini.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sr" className={`${mainFont.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
