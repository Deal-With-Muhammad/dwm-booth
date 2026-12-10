import type { Metadata, Viewport } from "next";
import { Archivo, Archivo_Black, Courier_Prime, Caveat, Instrument_Serif } from "next/font/google";
import { APP_NAME, SITE_URL, TAGLINE } from "@/shared/constants";
import { Providers } from "./providers";
import "./globals.css";

// Heavy condensed caps for the shouting, a typewriter for the small print.
const body = Archivo({ subsets: ["latin"], variable: "--font-body", display: "swap" });
const display = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--font-display-face", display: "swap" });
const mono = Courier_Prime({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-mono-face", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-serif-face", display: "swap" });
const script = Caveat({ subsets: ["latin"], variable: "--font-script-face", display: "swap" });

const description =
  "A photo booth that works in your browser. Four poses, one printed strip, fifty designs. Shoot together in one room, or link up from two cities — your photos go straight between your two browsers and never touch our servers.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${APP_NAME} — online photo booth for two`, template: `%s · ${APP_NAME}` },
  description,
  applicationName: APP_NAME,
  alternates: { canonical: "/" },
  keywords: [
    "online photo booth",
    "photo strip maker",
    "4 cut photo booth",
    "long distance photo booth",
    "couple photo booth online",
    "webcam photo strip",
  ],
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: APP_NAME,
    title: `${APP_NAME} — online photo booth for two`,
    description,
  },
  twitter: { card: "summary_large_image", title: `${APP_NAME} — ${TAGLINE}`, description },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f1ede2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${body.variable} ${display.variable} ${mono.variable} ${serif.variable} ${script.variable}`}
    >
      <body className="bg-paper text-ink font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
