import type { MetadataRoute } from "next";
import { APP_NAME, TAGLINE } from "@/shared/constants";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_NAME} — online photo booth`,
    short_name: APP_NAME,
    description: TAGLINE,
    start_url: "/",
    display: "standalone",
    background_color: "#f1ede2",
    theme_color: "#f1ede2",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
