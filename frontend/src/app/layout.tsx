import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Manrope } from "next/font/google";
import { cookies } from "next/headers";
import { getT } from "@/lib/i18n/server";
import { LangProvider } from "@/lib/i18n/client";
import { ENGLISH } from "@/lib/i18n/en";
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

export const viewport: Viewport = { themeColor: "#0e2240" };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    // Share images need a full address; the same variable Better Auth uses
    metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
    title: {
      default: t("LogistiX – prevoz i selidbe u BiH"),
      template: "%s | LogistiX",
    },
    description: t("Jednostavan način da pronađete prevoz ili ponudite svoje usluge prevoza u Bosni i Hercegovini."),
    openGraph: { siteName: "LogistiX", type: "website", locale: t.lang === "en" ? "en_GB" : "sr_BA" },
    twitter: { card: "summary_large_image" },
    appleWebApp: { title: "LogistiX" },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The theme toggle stores its choice in a cookie, so the server renders the right theme and nothing flashes
  const t = await getT();
  const dark = (await cookies()).get("theme")?.value === "dark";
  return (
    <html lang={t.lang} data-scroll-behavior="smooth" className={`motion-safe:scroll-smooth ${mainFont.variable} ${monoFont.variable} h-full antialiased${dark ? " dark" : ""}`}>
      <body className="min-h-full flex flex-col font-sans">
        <LangProvider lang={t.lang} english={t.lang === "en" ? ENGLISH : null}>
          <ProgressLine />
          {children}
        </LangProvider>
      </body>
    </html>
  );
}
