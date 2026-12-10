import { Suspense } from "react";
import type { Metadata } from "next";
import { BoothRoute } from "./booth-route";

export const metadata: Metadata = {
  title: "The booth",
  description: "Four poses, a countdown, and a strip you can keep. Nothing is uploaded.",
  robots: { index: false },
};

export default function BoothPage() {
  return (
    <main>
      <Suspense fallback={<div className="p-10 text-center font-mono text-sm text-ink-soft">Warming up the booth…</div>}>
        <BoothRoute />
      </Suspense>
    </main>
  );
}
