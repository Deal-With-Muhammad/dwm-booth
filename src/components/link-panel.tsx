"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, toast } from "@heroui/react";
import QRCode from "qrcode";
import { link, useLink } from "@/client/link";
import { SITE_URL } from "@/shared/constants";
import { Star } from "./marks";

/**
 * The long-distance half of the booth.
 *
 * One of you opens a booth and sends the other a link. From then on the two
 * browsers talk to each other directly: you see each other live, you count
 * down together, and each photograph travels straight from the camera that
 * took it to the other person's screen. Our server only made the introduction.
 */
export function LinkPanel({ joinCode, stream }: { joinCode?: string; stream: MediaStream | null }) {
  const net = useLink();
  const [code, setCode] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const joined = useRef(false);

  const url = code ? `${typeof location !== "undefined" ? location.origin : SITE_URL}/booth?s=${code}` : null;

  // Someone followed a link: join as soon as the camera is ready.
  useEffect(() => {
    if (!joinCode || !stream || joined.current) return;
    joined.current = true;
    setCode(joinCode.toUpperCase());
    void link.join(joinCode, stream);
  }, [joinCode, stream]);

  useEffect(() => {
    if (!url) {
      setQr(null);
      return;
    }
    let live = true;
    void QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#121110", light: "#fbf9f3" } })
      .then((d) => live && setQr(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [url]);

  const open = useCallback(async () => {
    if (!stream) {
      toast.danger("Let the camera start first, then open a booth.");
      return;
    }
    setOpening(true);
    try {
      const fresh = await link.open();
      setCode(fresh);
      joined.current = true;
      await link.join(fresh, stream);
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Couldn't open a booth.");
    } finally {
      setOpening(false);
    }
  }, [stream]);

  const copy = useCallback(async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.danger("Couldn't copy. Select the link and copy it by hand.");
    }
  }, [url]);

  const sendIt = useCallback(async () => {
    if (!url) return;
    if (navigator.share) {
      await navigator.share({ title: "Let's take photos", text: "Jump in the booth with me", url }).catch(() => {});
    } else {
      await copy();
    }
  }, [url, copy]);

  // ---------- nothing started yet ----------

  if (net.status === "idle" || net.status === "ended") {
    return (
      <div className="card-print p-4">
        <div className="flex items-start gap-3">
          <Star className="mt-0.5 shrink-0 text-pink" size={16} />
          <div className="min-w-0 flex-1">
            <h2 className="display text-base">Not in the same room?</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Open a booth, send them the link, and you both appear on the same strip — one of you on each
              side of every frame. The photos go straight between your two browsers.
            </p>
            <Button size="sm" className="btn-print mt-3 bg-ink text-paper hover:bg-pink" onPress={open} isDisabled={opening || !stream}>
              {opening ? "Opening…" : "Open a booth"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- open, waiting for them ----------

  if (net.status === "connecting" || (net.status === "waiting" && !net.peerPresent)) {
    return (
      <div className="card-print p-4">
        <h2 className="display text-base">Send them this</h2>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={`QR code for the booth link, code ${code}`} className="size-24 border-2 border-ink" />
          )}
          <div className="min-w-0 flex-1">
            <p className="label">Code</p>
            <p className="display text-4xl tracking-[0.1em]">{code}</p>
            <p className="mt-1 truncate font-mono text-[11px] text-ink-soft">{url}</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Button size="sm" className="btn-print bg-ink text-paper hover:bg-pink" onPress={sendIt}>Send the link</Button>
          <Button size="sm" variant="secondary" className="btn-print bg-sheet text-ink" onPress={copy}>Copy</Button>
          <Button size="sm" variant="ghost" onPress={() => link.leave()}>Cancel</Button>
        </div>
        <p className="mt-3 font-mono text-[11px] text-ink-soft">
          Waiting for them to open it. The booth closes itself if nobody comes.
        </p>
      </div>
    );
  }

  // ---------- both in ----------

  return (
    <div className="card-print p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="display text-base">
            {!net.peerPresent ? "They left" : net.peerName ? `${net.peerName} is in` : "They're in"}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-ink-soft">
            {net.connected
              ? net.relayed
                ? "Connected through a relay. Your photos are still end-to-end encrypted and are not stored."
                : "Connected directly, browser to browser. Nothing passes through our servers."
              : "Finding a path between you…"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${net.connected ? "bg-mint" : "bg-sun"}`} aria-hidden />
          <Button size="sm" variant="ghost" onPress={() => link.leave()}>Leave</Button>
        </div>
      </div>

      {net.isHost && (
        <div className="mt-3 flex items-center gap-2">
          <span className="label">On the strip</span>
          {(["split", "alternate"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => link.setSettings({ ...net.settings, pairing: p })}
              aria-pressed={net.settings.pairing === p}
              className={`border-2 px-2 py-1 font-mono text-[10px] uppercase tracking-wider transition ${
                net.settings.pairing === p ? "border-ink bg-ink text-paper" : "border-ink/20 bg-sheet text-ink-soft hover:border-ink"
              }`}
            >
              {p === "split" ? "Side by side" : "Taking turns"}
            </button>
          ))}
        </div>
      )}

      {net.error && <p className="mt-2 font-mono text-[11px] text-pink">{net.error}</p>}
    </div>
  );
}
