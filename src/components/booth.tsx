"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Modal, Switch, toast } from "@heroui/react";
import { layoutOrThrow, shotsIn, type LayoutId } from "@/booth/layouts";
import { filterOrDefault } from "@/booth/filters";
import { templateOrDefault } from "@/templates/templates";
import { renderStrip, stripToBlob, type CellContent, type Shot } from "@/booth/render";
import { bytesToFrame, frameToBytes } from "@/booth/camera";
import { useBooth } from "@/client/use-booth";
import { link, useLink } from "@/client/link";
import { account, hasPlus, useAccount } from "@/client/account";
import { APP_NAME, SITE_URL } from "@/shared/constants";
import { Stage } from "./stage";
import { Strip } from "./strip";
import { CaptionField, FilterPicker, LayoutPicker, TemplatePicker } from "./pickers";
import { Star } from "./marks";
import { LinkPanel } from "./link-panel";

/**
 * Where a look at the paid designs is remembered on this device.
 *
 * This is the stand-in until card payments exist. The real answer lives on the
 * account (`user.plus`), which is why signing in is offered first: a flag in
 * one browser cannot follow anyone to their phone.
 */
const PLUS_KEY = "booth.plus.preview";
const PRICE = "$4";

export function Booth({ joinCode, demo }: { joinCode?: string; demo?: boolean }) {
  const [layoutId, setLayoutId] = useState<LayoutId>("strip-4");
  const [templateId, setTemplateId] = useState("two-cities");
  const [filterId, setFilterId] = useState("film");
  const [caption, setCaption] = useState("");
  const [mirrorPrint, setMirrorPrint] = useState(false);
  const [previewUnlock, setPreviewUnlock] = useState(false);
  const [showPay, setShowPay] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Changing this tells the booth to start, when the other side said so. */
  const [remoteStart, setRemoteStart] = useState(0);
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [theirShots, setTheirShots] = useState<(Shot | null)[]>([]);

  const layout = useMemo(() => layoutOrThrow(layoutId), [layoutId]);
  const template = useMemo(() => templateOrDefault(templateId), [templateId]);
  const filter = useMemo(() => filterOrDefault(filterId), [filterId]);
  const total = shotsIn(layout);

  const booth = useBooth(layoutId, { autoStartAt: remoteStart, demo });
  const net = useLink();
  const linked = net.status === "live" || net.status === "waiting";
  const canDrive = !linked || net.isHost;

  const me = useAccount();
  // Paid for, or looking at what paying would give you.
  const unlocked = hasPlus(me) || previewUnlock;

  useEffect(() => {
    setPreviewUnlock(typeof localStorage !== "undefined" && localStorage.getItem(PLUS_KEY) === "1");
  }, []);

  // Picking a design suggests the look it was drawn against, once.
  const touchedFilter = useRef(false);
  useEffect(() => {
    if (!touchedFilter.current && template.suggestedFilter) setFilterId(template.suggestedFilter);
  }, [template]);

  // ---------- two people, one strip ----------

  useEffect(() => {
    link.on({
      onRemoteStream: setRemote,
      onRetake: () => booth.reset(),
      // The countdown starts when the instruction arrives rather than at a
      // wall-clock time: two devices rarely agree on the clock, but they do
      // agree on "now", and three seconds of counting hides the rest.
      onShoot: () => setRemoteStart(Date.now()),
      onShot: (index, bytes) => {
        void bytesToFrame(bytes).then((frame) => {
          setTheirShots((prev) => {
            const next = [...prev];
            next[index] = frame as Shot;
            return next;
          });
        });
      },
    });
  }, [booth]);

  // Every frame we take goes straight to them, over the direct connection.
  useEffect(() => {
    booth.onCapture((index, frame) => {
      if (!linked) return;
      void frameToBytes(frame).then((bytes) => link.sendShot(index, bytes)).catch(() => {});
    });
    return () => booth.onCapture(null);
  }, [booth, linked]);

  // The host's choices are everybody's choices.
  useEffect(() => {
    if (!linked || !net.isHost) return;
    link.setSettings({ layout: layoutId, template: templateId, filter: filterId, pairing: net.settings.pairing });
  }, [linked, net.isHost, net.settings.pairing, layoutId, templateId, filterId]);

  useEffect(() => {
    if (!linked || net.isHost) return;
    setLayoutId(net.settings.layout as LayoutId);
    setTemplateId(net.settings.template);
    setFilterId(net.settings.filter);
  }, [linked, net.isHost, net.settings]);

  useEffect(() => {
    setTheirShots(Array(total).fill(null));
  }, [total]);

  /** What actually goes in each window. */
  const cells: CellContent[] = useMemo(() => {
    if (!linked) return booth.shots;
    const pairing = net.settings.pairing;
    if (pairing === "alternate") {
      // Taking turns: the host has the odd windows, the guest the even ones.
      return Array.from({ length: total }, (_, i) => {
        const mineTurn = net.isHost ? i % 2 === 0 : i % 2 === 1;
        return mineTurn ? booth.shots[i] ?? null : theirShots[i] ?? null;
      });
    }
    // Side by side: the host is always on the left, so both of you end up with
    // the same strip rather than mirror images of each other's.
    return Array.from({ length: total }, (_, i) => ({
      a: (net.isHost ? booth.shots[i] : theirShots[i]) ?? null,
      b: (net.isHost ? theirShots[i] : booth.shots[i]) ?? null,
      split: "vertical" as const,
    }));
  }, [linked, net.isHost, net.settings.pairing, booth.shots, theirShots, total]);

  const anyShots = cells.some((c) => (c && "split" in c ? c.a || c.b : c));
  const locked = (template.premium || filter.premium) && !unlocked;

  // ---------- finishing ----------

  const download = useCallback(async () => {
    setBusy(true);
    try {
      const canvas = document.createElement("canvas");
      renderStrip(canvas, {
        layout,
        template,
        filter,
        shots: cells,
        width: 1600,
        mirror: mirrorPrint,
        caption,
        code: net.code ?? undefined,
        watermark: locked ? `${APP_NAME}\npreview` : undefined,
      });
      const blob = await stripToBlob(canvas, "image/png");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `booth-${template.id}-${Date.now()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 20_000);
      toast.success("Saved to your downloads");
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Couldn't save the strip.");
    } finally {
      setBusy(false);
    }
  }, [layout, template, filter, cells, mirrorPrint, caption, net.code, locked]);

  const share = useCallback(async () => {
    setBusy(true);
    try {
      const canvas = document.createElement("canvas");
      renderStrip(canvas, {
        layout, template, filter, shots: cells, width: 1600,
        mirror: mirrorPrint, caption, code: net.code ?? undefined,
        watermark: locked ? `${APP_NAME}\npreview` : undefined,
      });
      const blob = await stripToBlob(canvas, "image/png");
      const file = new File([blob], "booth.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `Made at ${SITE_URL}` });
      } else {
        await download();
      }
    } catch {
      /* the person closed the share sheet */
    } finally {
      setBusy(false);
    }
  }, [layout, template, filter, cells, mirrorPrint, caption, net.code, locked, download]);

  const shoot = () => {
    if (linked && net.isHost) link.startShoot(total);
    if (linked && !net.isHost) return;
    booth.start();
  };

  const startOver = () => {
    booth.reset();
    setTheirShots(Array(total).fill(null));
    if (linked && net.isHost) link.retake();
  };

  // ---------- the screen ----------

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        {/* ---- the camera ---- */}
        <div className="space-y-4">
          {booth.error ? (
            <div className="card-print p-5">
              <p className="display text-lg">Camera trouble</p>
              <p className="mt-2 text-sm text-ink-soft">{booth.error}</p>
              <Button size="sm" className="btn-print mt-4 bg-ink text-paper hover:bg-pink" onPress={booth.retryCamera}>
                Try again
              </Button>
            </div>
          ) : (
            <Stage
              videoRef={booth.videoRef}
              phase={booth.phase}
              count={booth.count}
              index={booth.index}
              total={total}
              filter={filter}
              remote={remote}
              partnerName={net.peerName}
            />
          )}

          <div className="flex flex-wrap items-center gap-2">
            {booth.phase === "done" || anyShots ? (
              <Button variant="secondary" className="btn-print bg-sheet text-ink" onPress={startOver} isDisabled={busy}>
                Start over
              </Button>
            ) : null}

            <Button
              className="btn-print bg-ink text-paper hover:bg-pink"
              onPress={shoot}
              isDisabled={!booth.ready || booth.phase === "counting" || booth.phase === "flash" || !canDrive}
            >
              {booth.phase === "done" ? "Shoot again" : linked && !net.isHost ? "They press go" : `Take ${total} ${total === 1 ? "shot" : "shots"}`}
            </Button>

            {booth.cameras.length > 1 && (
              <select
                aria-label="Which camera"
                value={booth.deviceId ?? ""}
                onChange={(e) => booth.chooseCamera(e.target.value)}
                className="border-2 border-ink/20 bg-sheet px-2 py-1.5 font-mono text-[11px]"
              >
                <option value="">Default camera</option>
                {booth.cameras.map((c) => (
                  <option key={c.deviceId} value={c.deviceId}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <LinkPanel joinCode={joinCode} stream={booth.stream} />
        </div>

        {/* ---- the strip ---- */}
        <div className="lg:sticky lg:top-6">
          <div className="card-print p-3">
            <Strip
              layout={layout}
              template={template}
              filter={filter}
              shots={cells}
              mirror={mirrorPrint}
              caption={caption}
              code={net.code ?? undefined}
              watermark={locked ? `${APP_NAME}\npreview` : undefined}
              width={760}
              fit
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button className="btn-print bg-ink text-paper hover:bg-pink" onPress={share} isDisabled={!anyShots || busy}>
              Share
            </Button>
            <Button variant="secondary" className="btn-print bg-sheet text-ink" onPress={download} isDisabled={!anyShots || busy}>
              Download
            </Button>
            {locked && (
              <Button variant="ghost" className="text-pink" onPress={() => setShowPay(true)}>
                Unlock for {PRICE}
              </Button>
            )}
          </div>
          {locked && (
            <p className="mt-2 font-mono text-[11px] text-ink-soft">
              This design is a paid one, so the download carries a watermark until it is unlocked.
            </p>
          )}
        </div>
      </div>

      {/* ---- the design controls ---- */}
      <div className="mt-10 space-y-8">
        <section>
          <h2 className="label mb-2">How many poses</h2>
          <LayoutPicker value={layoutId} onChange={setLayoutId} disabled={!canDrive} />
        </section>

        <section>
          <h2 className="label mb-2">The look</h2>
          <FilterPicker
            value={filterId}
            onChange={(id) => {
              touchedFilter.current = true;
              setFilterId(id);
            }}
            unlocked={unlocked}
            onWantPremium={() => setShowPay(true)}
          />
        </section>

        <section>
          <div className="mb-2 flex items-end justify-between gap-4">
            <h2 className="label">The paper</h2>
            <span className="font-mono text-[10px] text-ink-faint">50 designs</span>
          </div>
          <TemplatePicker
            value={templateId}
            onChange={setTemplateId}
            layout={layout}
            filter={filter}
            shots={cells}
            unlocked={unlocked}
            onWantPremium={() => setShowPay(true)}
          />
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <CaptionField value={caption} onChange={setCaption} />
          <div className="flex items-end">
            <Switch isSelected={mirrorPrint} onChange={setMirrorPrint}>
              <span className="text-sm">Print it mirrored, like the preview</span>
            </Switch>
          </div>
        </section>
      </div>

      <PayWall open={showPay} onClose={() => setShowPay(false)} onUnlocked={() => setPreviewUnlock(true)} />
    </div>
  );
}

function PayWall({ open, onClose, onUnlocked }: { open: boolean; onClose: () => void; onUnlocked: () => void }) {
  const me = useAccount();
  const signedIn = me.user !== null && me.user !== false;

  return (
    <Modal.Backdrop isOpen={open} onOpenChange={(v) => !v && onClose()} variant="blur">
      <Modal.Container placement="center" size="sm">
        <Modal.Dialog aria-label="Booth Plus" className="card-print">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="display flex items-center gap-2 text-xl">
              <Star className="text-pink" size={18} />
              Booth Plus
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <p className="display text-4xl">{PRICE}</p>
            <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-ink-soft">
              Paid once. Not a subscription.
            </p>
            <ul className="mt-4 space-y-1.5 text-sm">
              <li className="flex gap-2"><Star size={12} className="mt-1 shrink-0 text-pink" />All 50 designs, including the 12 paid ones</li>
              <li className="flex gap-2"><Star size={12} className="mt-1 shrink-0 text-pink" />Every filter</li>
              <li className="flex gap-2"><Star size={12} className="mt-1 shrink-0 text-pink" />Downloads without the watermark</li>
              <li className="flex gap-2"><Star size={12} className="mt-1 shrink-0 text-pink" />Full-size files, good enough to print</li>
            </ul>

            <p className="mt-4 border-2 border-ink/15 bg-paper p-3 font-mono text-[11px] leading-relaxed text-ink-soft">
              Card payments are not switched on yet.
              {signedIn
                ? " When they are, your account is what unlocks — on every device you sign in to."
                : " Sign in first and the unlock will follow you to your phone; otherwise it stays in this browser."}
            </p>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="ghost" onPress={onClose}>Not now</Button>
            {!signedIn && (
              <Button
                variant="secondary"
                className="btn-print bg-sheet text-ink"
                onPress={() => {
                  onClose();
                  account.open();
                }}
              >
                Sign in
              </Button>
            )}
            <Button
              className="btn-print bg-ink text-paper hover:bg-pink"
              onPress={() => {
                localStorage.setItem(PLUS_KEY, "1");
                onUnlocked();
                onClose();
                toast.success("Unlocked on this device, so you can see what you would be buying");
              }}
            >
              Have a look
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
