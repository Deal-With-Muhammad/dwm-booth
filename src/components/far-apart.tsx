"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Modal, toast } from "@heroui/react";
import QRCode from "qrcode";
import { link, useLink } from "@/client/link";

/**
 * Shooting with somebody in another place.
 *
 * One of you sends a link. From then on the two browsers talk to each other
 * directly, and each photograph goes straight from the camera that took it to
 * the other person's screen. Our server only makes the introduction.
 */
export function FarApart({ open, onOpenChange, joinCode, stream, remote }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  joinCode: string | null;
  stream: MediaStream | null;
  remote: MediaStream | null;
}) {
  const net = useLink();
  const [qr, setQr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const joined = useRef(false);
  const url = net.code && typeof location !== "undefined" ? `${location.origin}/booth?s=${net.code}` : null;

  // They followed a link: go in as soon as there is a camera to bring.
  useEffect(() => {
    if (!joinCode || !stream || joined.current) return;
    joined.current = true;
    void (async () => {
      try {
        const room = await link.peek(joinCode);
        if (!room.ok) throw new Error(room.error ?? "That link has finished. Ask them for a new one.");
        if (room.full) throw new Error("There are already two people in that booth.");
        await link.join(joinCode, stream);
      } catch (e) {
        toast.danger(e instanceof Error ? e.message : "Couldn't join them. Try the link again.");
      }
    })();
  }, [joinCode, stream]);

  useEffect(() => {
    if (!url) return setQr(null);
    let live = true;
    void QRCode.toDataURL(url, { margin: 0, width: 320, color: { dark: "#161616", light: "#ffffff" } }).then((d) => live && setQr(d)).catch(() => {});
    return () => {
      live = false;
    };
  }, [url]);

  // Get out of the way the moment they arrive.
  const there = net.peerPresent;
  const was = useRef(false);
  useEffect(() => {
    if (there && !was.current) {
      onOpenChange(false);
      toast.success(net.isHost ? "They're here" : "You're in. They press the button.");
    }
    if (!there && was.current) toast.warning("They left the booth");
    was.current = there;
  }, [there, net.isHost, onOpenChange]);

  useEffect(() => {
    if (net.error) toast.danger(net.error);
  }, [net.error]);

  const begin = useCallback(async () => {
    if (!stream) return;
    setBusy(true);
    try {
      await link.join(await link.open(), stream);
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Couldn't open a booth. Try again.");
    } finally {
      setBusy(false);
    }
  }, [stream]);

  // Opening the sheet is asking for a link, so have one ready.
  useEffect(() => {
    if (open && !busy && stream && (net.status === "idle" || net.status === "ended")) void begin();
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.danger("Couldn't copy it. Press and hold the link instead.");
    }
  };
  const send = async () => {
    if (!url) return;
    if (navigator.share) await navigator.share({ text: "Take photos with me", url }).catch(() => {});
    else await copy();
  };

  return (
    <Modal.Backdrop isOpen={open} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" size="sm">
        <Modal.Dialog aria-label="Shoot with someone far away" className="sheet">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="pr-9 text-[22px] font-extrabold leading-tight">{there && net.connected ? "You're both in" : "Shoot with someone far away"}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            {there ? (
              <p className="text-[15px] leading-snug text-[#555]">
                {!net.connected || !remote
                  ? "Connecting your two cameras…"
                  : net.relayed
                    ? "Connected through a relay, because one of your networks doesn't allow a direct line. It passes on encrypted data it can't read, and keeps nothing."
                    : "Connected directly. Your photos go from their browser to yours and nowhere else."}
              </p>
            ) : (
              <>
                <p className="text-[15px] leading-snug text-[#555]">Send them this link. When they open it you&apos;ll see each other, and both cameras go off together.</p>
                <div className="mt-4 flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {qr ? <img src={qr} alt="QR code for the link" className="size-[104px]" /> : <span className="block size-[104px] bg-[#efefef]" />}
                  <div className="min-w-0">
                    <p className="text-ink text-[34px] font-extrabold leading-none tracking-[0.06em]">{net.code ?? "····"}</p>
                    <p className="mt-2 break-all text-[13px] text-[#666]">{url ?? (stream ? "Making a link…" : "Let the camera start first.")}</p>
                  </div>
                </div>
              </>
            )}
          </Modal.Body>
          <Modal.Footer className="flex gap-2">
            {there ? (
              <Button className="btn-line flex-1" onPress={() => { link.leave(); onOpenChange(false); }}>Leave them</Button>
            ) : (
              <>
                <Button className="btn-line" isDisabled={!url} onPress={copy}>Copy</Button>
                <Button className="btn-red flex-1" isDisabled={!url || busy} onPress={send}>Send the link</Button>
              </>
            )}
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
