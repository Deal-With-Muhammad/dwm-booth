"use client";

import { useSearchParams } from "next/navigation";
import { Booth } from "@/components/booth";

/**
 * `?f=cat` starts in that frame. `?s=ABCD` joins somebody's booth.
 * `?far=1` starts by making a link to send.
 * `?demo=friends` plays sample people instead of the camera, for filming.
 */
export function BoothRoute() {
  const q = useSearchParams();
  return <Booth startFrame={q.get("f")} joinCode={q.get("s")?.toUpperCase() ?? null} demo={q.get("demo")} openFar={q.get("far") === "1"} />;
}
