import { Suspense } from "react";
import type { Metadata } from "next";
import { BoothRoute } from "./booth-route";

export const metadata: Metadata = {
  title: "The booth",
  description: "Your camera opens inside the frame. Press the button, pull faces, keep the picture. Nothing is uploaded.",
  robots: { index: false },
};

export default function BoothPage() {
  return (
    <main>
      <Suspense fallback={<div className="fixed inset-0 bg-[#141414]" />}>
        <BoothRoute />
      </Suspense>
    </main>
  );
}
