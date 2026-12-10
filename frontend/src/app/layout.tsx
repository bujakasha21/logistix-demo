import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";

// One family, two widths: wide for headings, normal for text
const mainFont = Archivo({
  variable: "--font-main",
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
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
