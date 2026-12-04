import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Search Animal",
    short_name: "SearchAnimal",
    description: "Plataforma comunitaria para reunir mascotas perdidas y encontradas",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFBF5",
    theme_color: "#F97316",
    orientation: "portrait",
    icons: [
      {
        src: "/logo.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/logo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}