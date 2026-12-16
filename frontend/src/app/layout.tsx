import type { Metadata } from "next";
import { IBM_Plex_Mono, Manrope } from "next/font/google";
import { cookies } from "next/headers";
import { ProgressLine } from "@/components/loading/ProgressLine";
import "./globals.css";

const mainFont = Manrope({
  variable: "--font-main",
  subsets: ["latin", "latin-ext"],
});

// Small technical labels in the home hero
const monoFont = IBM_Plex_Mono({
  variable: "--font-code",
  weight: ["400", "500"],
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: {
    default: "LogistiX – prevoz i selidbe u BiH",
    template: "%s | LogistiX",
  },
  description:
    "Jednostavan način da pronađete prevoz ili ponudite svoje usluge prevoza u Bosni i Hercegovini.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The theme toggle stores its choice in a cookie, so the server renders the right theme and nothing flashes
  const dark = (await cookies()).get("theme")?.value === "dark";
  return (
    <html lang="sr" data-scroll-behavior="smooth" className={`motion-safe:scroll-smooth ${mainFont.variable} ${monoFont.variable} h-full antialiased${dark ? " dark" : ""}`}>
      <body className="min-h-full flex flex-col font-sans">
        <ProgressLine />
        {children}
      </body>
    </html>
  );
}
