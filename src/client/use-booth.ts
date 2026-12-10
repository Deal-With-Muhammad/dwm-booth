"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TIMING } from "@/shared/constants";
import { cameraError, cameraSupported, grabFrame, listCameras, startCamera, stopStream, type CameraInfo } from "@/booth/camera";
import { demoStream } from "@/booth/demo-camera";
import { layoutOrThrow, shotsIn, type LayoutId } from "@/booth/layouts";
import type { CellContent, Shot } from "@/booth/render";

/** Where the booth is in its routine. */
export type Phase = "idle" | "counting" | "flash" | "holding" | "done";

export interface BoothState {
  phase: Phase;
  /** 3, 2, 1 — or 0 when nothing is being counted. */
  count: number;
  /** Which shot we are on, counting from 0. */
  index: number;
  shots: (Shot | null)[];
  cameras: CameraInfo[];
  deviceId: string | null;
  error: string | null;
  ready: boolean;
}

export interface UseBooth extends BoothState {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  stream: MediaStream | null;
  shotCount: number;
  /** Runs the whole routine: count, flash, capture, repeat. */
  start: () => void;
  /** Throws the strip away and goes back to the start. */
  reset: () => void;
  /** Replaces one shot by taking it again on its own. */
  retakeOne: (index: number) => void;
  chooseCamera: (deviceId: string) => void;
  /** Asks for the camera again, after the person has allowed it in their browser. */
  retryCamera: () => void;
  /** Called with every frame the moment it is captured. Used to pass it to a linked partner. */
  onCapture: (fn: ((index: number, frame: Shot) => void) | null) => void;
}

/**
 * The booth itself.
 *
 * It owns the camera, the countdown and the frames. Every frame it produces
 * stays in this page: the hook hands them out, it never sends them anywhere.
 */
export function useBooth(layoutId: LayoutId, opts: { autoStartAt?: number; demo?: boolean } = {}): UseBooth {
  const layout = useMemo(() => layoutOrThrow(layoutId), [layoutId]);
  const total = shotsIn(layout);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameras, setCameras] = useState<CameraInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  /** Bumped to ask for the camera again without reloading the page. */
  const [attempt, setAttempt] = useState(0);

  const [phase, setPhase] = useState<Phase>("idle");
  const [count, setCount] = useState(0);
  const [index, setIndex] = useState(0);
  const [shots, setShots] = useState<(Shot | null)[]>(() => Array(total).fill(null));

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const captureHandler = useRef<((index: number, frame: Shot) => void) | null>(null);
  /** Set while retaking a single shot, so the routine stops after one. */
  const onlyOne = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  // ---------- the camera ----------

  useEffect(() => {
    let cancelled = false;
    let started: MediaStream | null = null;

    if (!opts.demo && !cameraSupported()) {
      setError(cameraError(new Error("unsupported")));
      return;
    }
    setReady(false);

    (async () => {
      try {
        const s = opts.demo ? demoStream() : await startCamera(deviceId ? { deviceId } : {});
        if (cancelled) {
          stopStream(s);
          return;
        }
        started = s;
        setStream(s);
        setError(null);
        setCameras(opts.demo ? [] : await listCameras());
      } catch (e) {
        if (!cancelled) setError(cameraError(e));
      }
    })();

    return () => {
      cancelled = true;
      stopStream(started);
    };
  }, [deviceId, attempt, opts.demo]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;
    video.srcObject = stream;

    const onReady = () => {
      // A frame with no size yet is a camera that has not warmed up.
      if (video.videoWidth > 0 && video.videoHeight > 0) setReady(true);
    };

    // The stream can be running before this effect attaches a listener — a
    // quick camera fires loadedmetadata first and the booth would then wait
    // for an event that already happened. So check the state as well.
    onReady();
    const events = ["loadedmetadata", "loadeddata", "canplay", "playing", "resize"] as const;
    for (const name of events) video.addEventListener(name, onReady);

    void video.play().catch(() => {
      /* some browsers need a tap; the Start button is that tap */
    });

    return () => {
      for (const name of events) video.removeEventListener(name, onReady);
    };
  }, [stream]);

  // The number of windows changes with the layout.
  useEffect(() => {
    setShots((prev) => {
      const next = Array<Shot | null>(total).fill(null);
      for (let i = 0; i < Math.min(prev.length, total); i++) next[i] = prev[i] ?? null;
      return next;
    });
    setIndex((i) => Math.min(i, total - 1));
  }, [total]);

  useEffect(() => clearTimers, [clearTimers]);

  // ---------- the routine ----------

  const capture = useCallback(
    async (at: number) => {
      const video = videoRef.current;
      if (!video) return;
      setPhase("flash");
      try {
        const frame = await grabFrame(video);
        setShots((prev) => {
          const next = [...prev];
          next[at] = frame as Shot;
          return next;
        });
        captureHandler.current?.(at, frame as Shot);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't take that one. Try again.");
      }
    },
    [],
  );

  const runFrom = useCallback(
    (from: number) => {
      clearTimers();
      const single = onlyOne.current;
      const last = single ?? total - 1;

      const step = (at: number) => {
        setIndex(at);
        setPhase("counting");
        let n = TIMING.countdown;
        setCount(n);
        const tick = () => {
          n -= 1;
          if (n > 0) {
            setCount(n);
            later(tick, 1000);
            return;
          }
          setCount(0);
          void capture(at);
          later(() => {
            setPhase("holding");
            later(() => {
              if (at >= last) {
                onlyOne.current = null;
                setPhase("done");
                return;
              }
              step(at + 1);
            }, TIMING.review);
          }, TIMING.flash);
        };
        later(tick, 1000);
      };

      step(from);
    },
    [capture, clearTimers, later, total],
  );

  const start = useCallback(() => {
    if (!ready) return;
    onlyOne.current = null;
    setShots(Array(total).fill(null));
    runFrom(0);
  }, [ready, runFrom, total]);

  const retakeOne = useCallback(
    (at: number) => {
      if (!ready) return;
      onlyOne.current = at;
      runFrom(at);
    },
    [ready, runFrom],
  );

  const reset = useCallback(() => {
    clearTimers();
    onlyOne.current = null;
    setShots(Array(total).fill(null));
    setIndex(0);
    setCount(0);
    setPhase("idle");
  }, [clearTimers, total]);

  // A linked partner's host can start both booths at once.
  useEffect(() => {
    if (!opts.autoStartAt || !ready) return;
    start();
    // Only ever fires once per instruction from the other side.
  }, [opts.autoStartAt, ready, start]);

  const onCapture = useCallback((fn: ((index: number, frame: Shot) => void) | null) => {
    captureHandler.current = fn;
  }, []);

  return {
    phase,
    count,
    index,
    shots,
    cameras,
    deviceId,
    error,
    ready,
    videoRef,
    stream,
    shotCount: total,
    start,
    reset,
    retakeOne,
    chooseCamera: setDeviceId,
    retryCamera: () => {
      setError(null);
      setAttempt((n) => n + 1);
    },
    onCapture,
  };
}

/** Turns the booth's own frames into what the strip renderer wants to draw. */
export function asCells(shots: (Shot | null)[]): CellContent[] {
  return shots;
}
