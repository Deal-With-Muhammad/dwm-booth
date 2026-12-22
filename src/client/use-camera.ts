"use client";

import { useCallback, useEffect, useState } from "react";
import { cameraError, cameraSupported, demoStream, startCamera, stopStream } from "@/booth/camera";

/** The camera: asking for it, saying plainly why it did not start, and letting go of it. */
export function useCamera(demo: string | null) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [attempt, setAttempt] = useState(0);
  const [two, setTwo] = useState(false);

  useEffect(() => {
    let dropped = false;
    let mine: MediaStream | null = null;
    setError(null);
    (async () => {
      try {
        if (!demo && !cameraSupported()) throw new Error("unsupported");
        const s = demo ? await demoStream(demo) : await startCamera({ facing });
        if (dropped) return stopStream(s);
        mine = s;
        setStream(s);
        const inputs = demo ? [] : await navigator.mediaDevices.enumerateDevices().catch(() => []);
        // Only phones have a front and a back; a second webcam is not something to flip to.
        if (!dropped) setTwo(inputs.filter((d) => d.kind === "videoinput").length > 1 && matchMedia("(pointer: coarse)").matches);
      } catch (e) {
        if (!dropped) {
          setStream(null);
          setError(cameraError(e));
        }
      }
    })();
    return () => {
      dropped = true;
      stopStream(mine);
    };
  }, [demo, facing, attempt]);

  return {
    stream,
    error,
    mirrored: facing === "user",
    canTurn: two,
    turn: useCallback(() => setFacing((f) => (f === "user" ? "environment" : "user")), []),
    retry: useCallback(() => setAttempt((n) => n + 1), []),
  };
}
