import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Log Stok Sana Sini",
    short_name: "Sana Sini",
    description: "Pencatatan stok harian Bar dan Kitchen",
    start_url: "/",
    display: "standalone",
    background_color: "#ececea",
    theme_color: "#005455",
    // shortcut: SVG only; add 192/512 PNG icons if an Android device refuses to install.
    icons: [{ src: "/brand-mark.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
