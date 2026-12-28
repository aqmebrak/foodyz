import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Foodyz",
    short_name: "Foodyz",
    description: "Recipes, food at home and flan map.",
    start_url: "/recipes",
    scope: "/",
    lang: "en",
    categories: ["food", "lifestyle"],
    display: "standalone",
    background_color: "#FBFCFA",
    theme_color: "#FBFCFA",
    shortcuts: [
      {
        name: "What can we cook",
        url: "/recipes?home=1",
        icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Inventory",
        url: "/inventory",
        icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "New recipe",
        url: "/recipes/new",
        icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }],
      },
    ],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
