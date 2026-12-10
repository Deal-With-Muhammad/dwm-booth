"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Booth } from "@/components/booth";
import { Wordmark } from "@/components/marks";
import { AccountButton } from "@/components/sign-in";

/** `?s=ABCD` means someone sent you a link to their booth. */
export function BoothRoute() {
  const params = useSearchParams();
  const code = params.get("s") ?? undefined;
  // `?demo=1` swaps the camera for a test pattern. See src/booth/demo-camera.ts.
  const demo = params.get("demo") === "1";
  return (
    <>
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-5 sm:px-6">
        <Link href="/" className="text-xl">
          <Wordmark />
        </Link>
        <nav className="flex items-center gap-4">
          <Link href="/privacy" className="label hover:text-ink">
            {/* The question is the point, but it does not fit a phone. */}
            <span className="hidden sm:inline">Where do the photos go?</span>
            <span className="sm:hidden">Privacy</span>
          </Link>
          <AccountButton />
        </nav>
      </header>
      <Booth joinCode={code ? code.toUpperCase() : undefined} demo={demo} />
    </>
  );
}
