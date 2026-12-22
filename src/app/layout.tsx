import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { APP_NAME, SITE_URL, TAGLINE } from "@/shared/constants";
import { Providers } from "./providers";
import "./globals.css";

const face = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-face", display: "swap" });

const description =
  "A free online photo booth where your camera opens inside the frame: a washing machine, a vending machine, a goldfish bowl, a cat asleep on your prints. Shoot alone, together, or with someone in another city. Nothing is uploaded.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${APP_NAME}: a photo booth inside almost anything`, template: `%s · ${APP_NAME}` },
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
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "People in the doors of two washing machines, at four windows of a brick building, and in two goldfish bowls" }],
    type: "website",
    url: SITE_URL,
    siteName: APP_NAME,
    title: `${APP_NAME}: a photo booth inside almost anything`,
    description,
  },
  twitter: { card: "summary_large_image", title: `${APP_NAME}: ${TAGLINE}`, description },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={face.variable}
    >
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
