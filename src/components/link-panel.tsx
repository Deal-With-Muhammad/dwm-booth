"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, toast } from "@heroui/react";
import QRCode from "qrcode";
import { link, useLink } from "@/client/link";
import { SITE_URL } from "@/shared/constants";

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
      <div className="panel p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="h-section">Not in the same room?</h2>
            <p className="mt-1 text-[15px] text-ink-2">
              Open a booth, send them the link, and you both appear on the same strip — one of you on each
              side of every frame. The photos go straight between your two browsers.
            </p>
            <Button size="sm" className="btn mt-3" onPress={open} isDisabled={opening || !stream}>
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
      <div className="panel p-4">
        <h2 className="h-section">Send them this</h2>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={`QR code for the booth link, code ${code}`} className="size-24 rounded-[2px]" />
          )}
          <div className="min-w-0 flex-1">
            <p className="meta">Code</p>
            <p className="display text-[44px] tracking-[0.04em]">{code}</p>
            <p className="mt-1 truncate meta text-ink-2">{url}</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Button size="sm" className="btn" onPress={sendIt}>Send the link</Button>
          <Button size="sm" variant="secondary" className="btn-quiet" onPress={copy}>Copy</Button>
          <Button size="sm" variant="ghost" onPress={() => link.leave()}>Cancel</Button>
        </div>
        <p className="mt-3 meta text-ink-2">
          Waiting for them to open it. The booth closes itself if nobody comes.
        </p>
      </div>
    );
  }

  // ---------- both in ----------

  return (
    <div className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="h-section">
            {!net.peerPresent ? "They left" : net.peerName ? `${net.peerName} is in` : "They're in"}
          </p>
          <p className="mt-0.5 meta text-ink-2">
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
          <span className="text-[13px] text-ink-2">On the strip</span>
          {(["split", "alternate"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => link.setSettings({ ...net.settings, pairing: p })}
              aria-pressed={net.settings.pairing === p}
              className={`rounded-[2px] border px-2.5 py-1 text-[13px] transition ${
                net.settings.pairing === p ? "border-transparent bg-ink text-cabin" : "border-[var(--hairline)] text-ink-2 hover:text-ink"
              }`}
            >
              {p === "split" ? "Side by side" : "Taking turns"}
            </button>
          ))}
        </div>
      )}

      {net.error && <p className="meta mt-2 text-m">{net.error}</p>}
    </div>
  );
}
