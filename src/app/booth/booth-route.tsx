"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Booth } from "@/components/booth";
import { Wordmark } from "@/components/wordmark";
import { AccountButton } from "@/components/sign-in";

/** `?s=ABCD` means someone sent you a link to their booth. */
export function BoothRoute() {
  const params = useSearchParams();
  const code = params.get("s") ?? undefined;
  // `?demo=1` swaps the camera for a test pattern. See src/booth/demo-camera.ts.
  const demo = params.get("demo") === "1";
  return (
    <>
      <header className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between px-6">
        <Link href="/">
          <Wordmark />
        </Link>
        <nav className="flex items-center gap-4">
          <Link href="/privacy" className="nav-link">Privacy</Link>
          <AccountButton />
        </nav>
      </header>
      <Booth joinCode={code ? code.toUpperCase() : undefined} demo={demo} />
    </>
  );
}
