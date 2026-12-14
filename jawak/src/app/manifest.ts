import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "جوّك | JAWAK",
    short_name: "جوّك",
    description: "جوّك يحدد وين تروح — طقس الخليج وأفضل وقت للطلعة والأماكن القريبة",
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "ar",
    background_color: "#f7fafc",
    theme_color: "#0b2545",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
