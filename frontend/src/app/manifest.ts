import type { MetadataRoute } from "next";

/** Lets phones install LogistiX on the home screen, where it opens without the browser's bars */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "LogistiX – prevoz i selidbe u BiH",
    short_name: "LogistiX",
    description: "Objavi šta treba prevesti ili pronađi ture u svom kraju.",
    lang: "sr-Latn-BA",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#0e2240",
    theme_color: "#0e2240",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      // The X stays inside the circle Android may cut the icon to
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
