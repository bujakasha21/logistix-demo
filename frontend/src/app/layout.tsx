import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

const mainFont = Manrope({
  variable: "--font-main",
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

// Runs before the page paints, so a saved dark theme never flashes light first
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="sr" className={`${mainFont.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
