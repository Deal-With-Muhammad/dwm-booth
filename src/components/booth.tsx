"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button, toast } from "@heroui/react";
import { FRAMES, frameOrDefault, type Frame } from "@/frames/frames";
import { LOOKS, lookCss, lookOrDefault } from "@/booth/looks";
import { PAPERS, printFrame, toFile, type Paper } from "@/booth/print";
import { cellFor, takeOfSlot, takesNeeded, type Photo, type Take } from "@/booth/takes";
import { capture, photoBytes, photoFromBytes, photoFromFile } from "@/booth/camera";
import { link, useLink } from "@/client/link";
import { hasPlus, useAccount } from "@/client/account";
import { useCamera } from "@/client/use-camera";
import { beep, shutter, wakeSound } from "@/client/sound";
import { FrameView, type Pane } from "./frame-view";
import { FarApart } from "./far-apart";
import { PayWall, PREVIEW_KEY } from "./pay-wall";
import { Close, Flip, Pictures, Sound, Turn, Two } from "./icons";

type Phase = "ready" | "shooting" | "done";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const today = () => new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

/**
 * The booth, on one path: your camera is inside the frame, you press the
 * button, you keep the picture. Everything else is there if you want it and
 * out of the way if you don't.
 */
export function Booth({ startFrame, joinCode, demo, openFar = false }: { startFrame: string | null; joinCode: string | null; demo: string | null; openFar?: boolean }) {
  const [frame, setFrame] = useState<Frame>(() => frameOrDefault(startFrame));
  const [lookId, setLookId] = useState("natural");
  const [paper, setPaper] = useState<Paper>({ colour: "#ffffff", caption: "" });
  const [takes, setTakes] = useState<Take[]>([]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [current, setCurrent] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [flash, setFlash] = useState(false);
  const [seconds, setSeconds] = useState(3);
  const [sound, setSound] = useState(true);
  const [flip, setFlip] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [far, setFar] = useState(false);
  const [pay, setPay] = useState(false);
  const [preview, setPreview] = useState(false);
  /** Whether the takes we are looking at were shot by two people. */
  const [pair, setPair] = useState(false);
  const [remote, setRemote] = useState<MediaStream | null>(null);

  const cam = useCamera(demo);
  const net = useLink();
  const me = useAccount();
  const unlocked = hasPlus(me) || preview;
  const linked = phase === "ready" ? net.peerPresent : pair;
  const guest = net.peerPresent && !net.isHost;
  /** They are here, but the two browsers haven't managed to reach each other yet. */
  const joining = net.peerPresent && !net.connected;
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    setStuck(false);
    if (!joining) return;
    const t = setTimeout(() => setStuck(true), 12_000);
    return () => clearTimeout(t);
  }, [joining]);
  const look = lookOrDefault(lookId);
  const css = lookCss(look);
  const n = frame.slots.length;

  const eye = useRef<HTMLVideoElement>(null);
  const run = useRef(0);
  const latest = useRef({ sound, mirrored: cam.mirrored, host: true, paired: false, settings: net.settings });
  latest.current = { sound, mirrored: cam.mirrored, host: !guest, paired: net.peerPresent, settings: net.settings };

  useEffect(() => {
    setPaper((p) => (p.caption ? p : { ...p, caption: today() }));
    setPreview(localStorage.getItem(PREVIEW_KEY) === "1");
    return () => {
      run.current++;
      link.leave();
    };
  }, []);

  // The camera the shutter reads from. The ones in the windows are only for looking at.
  useEffect(() => {
    const v = eye.current;
    if (!v || !cam.stream) return;
    v.srcObject = cam.stream;
    void v.play().catch(() => {});
    link.useCamera(cam.stream);
  }, [cam.stream]);

  // Start with the chosen frame in the middle of the row.
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phase !== "ready" || !rail.current) return;
    const el = rail.current.querySelector<HTMLElement>("[aria-pressed=true]");
    if (el) rail.current.scrollLeft = el.offsetLeft - rail.current.clientWidth / 2 + el.offsetWidth / 2;
    // Only on arriving: after that the person is holding it.
  }, [phase]);

  const asked = useRef(false);
  useEffect(() => {
    if (!openFar || asked.current || !cam.stream) return;
    asked.current = true;
    setFar(true);
  }, [openFar, cam.stream]);

  const keep = useCallback((take: number, side: "host" | "guest", photo: Photo) => {
    setTakes((prev) => {
      const next = [...prev];
      next[take] = { ...(next[take] ?? { host: null, guest: null }), [side]: photo };
      return next;
    });
  }, []);

  // ---------- shooting ----------

  /** The photos from before a retake, until the retake has worked. */
  const kept = useRef<Take[] | null>(null);
  const takesNow = useRef(takes);
  takesNow.current = takes;

  /** Give up on whatever is happening. A retake goes back to the photos you had. */
  const stop = useCallback(() => {
    run.current++;
    const old = kept.current;
    kept.current = null;
    setTakes(old ?? []);
    setCurrent(null);
    setCount(0);
    setFlash(false);
    setPicked(null);
    setPhase(old ? "done" : "ready");
  }, []);

  const again = useCallback(() => {
    kept.current = null;
    stop();
  }, [stop]);

  const shoot = useCallback(
    async (list: number[], secs: number, fresh: boolean) => {
      const mine = ++run.current;
      const on = () => run.current === mine;
      const { host, paired } = latest.current;
      const video = eye.current;
      if (!video) return;
      setFar(false);
      setPicked(null);
      setPair(paired);
      if (fresh && paired && !host) {
        setFrame(frameOrDefault(latest.current.settings.frame));
        setLookId(latest.current.settings.look);
      }
      kept.current = fresh ? null : takesNow.current;
      setTakes((prev) => (fresh ? [] : prev.map((t, i) => (list.includes(i) ? { host: null, guest: null } : t))));
      setPhase("shooting");
      for (const take of list) {
        setCurrent(take);
        await sleep(take === list[0] ? 950 : 800);
        for (let k = secs; k > 0; k--) {
          if (!on()) return;
          setCount(k);
          if (latest.current.sound) beep(k === 1);
          await sleep(1000);
        }
        if (!on()) return;
        setCount(0);
        // The screen itself is the flash: it lights your face before the shutter goes.
        setFlash(true);
        await sleep(130);
        if (latest.current.sound) shutter();
        navigator.vibrate?.(30);
        try {
          const photo = await capture(video, latest.current.mirrored);
          if (!on()) return;
          keep(take, host ? "host" : "guest", photo);
          if (paired) void photoBytes(photo).then((b) => link.sendShot(take, b)).catch(() => {});
        } catch (e) {
          toast.danger(e instanceof Error ? e.message : "Couldn't take that one.");
          stop();
          return;
        }
        setFlash(false);
        await sleep(950);
        if (!on()) return;
      }
      setCurrent(null);
      await sleep(900);
      if (!on()) return;
      kept.current = null;
      setPhase("done");
    },
    [keep, stop],
  );

  const press = (list: number[], fresh: boolean) => {
    wakeSound();
    // Linked, the instruction goes to both browsers at once, this one included.
    if (net.peerPresent) link.startShoot(list, seconds, fresh);
    else void shoot(list, seconds, fresh);
  };

  const start = () => press(Array.from({ length: takesNeeded(n, net.peerPresent) }, (_, i) => i), true);

  // ---------- the other person ----------

  useEffect(() => {
    link.on({
      onRemoteStream: setRemote,
      onRetake: (cancel) => (cancel ? stop() : again()),
      onShoot: (list, secs, fresh) => void shoot(list, secs, fresh),
      onShot: (take, bytes) => void photoFromBytes(bytes).then((p) => keep(take, latest.current.host ? "guest" : "host", p)),
    });
  }, [again, stop, keep, shoot]);

  // Before the shoot the host chooses for both. Afterwards you each have your own copy to play with.
  useEffect(() => {
    if (phase === "ready" && net.peerPresent && net.isHost) {
      link.setSettings({ frame: frame.id, look: lookId, paper: paper.colour, caption: paper.caption.slice(0, 40) });
    }
  }, [phase, net.peerPresent, net.isHost, frame, lookId, paper]);

  useEffect(() => {
    if (phase !== "ready" || !guest) return;
    setFrame(frameOrDefault(net.settings.frame));
    setLookId(net.settings.look);
    setPaper({ colour: net.settings.paper, caption: net.settings.caption });
  }, [phase, guest, net.settings]);

  // ---------- what is behind each window ----------

  const hostStream = guest ? remote : cam.stream;
  const guestStream = guest ? cam.stream : remote;

  const panes: Pane[] = useMemo(
    () =>
      frame.slots.map((_, i): Pane => {
        const cell = cellFor(frame, i, takes, linked, phase === "done");
        if (phase === "done") return cell;
        if (cell.kind === "one") {
          if (cell.photo) return cell;
          const s = linked && i % 2 === 1 ? guestStream : hostStream;
          return s ? { kind: "live", stream: s } : { kind: "one", photo: null };
        }
        return cell.left || cell.right ? cell : { kind: "live-two", left: hostStream, right: guestStream };
      }),
    [frame, takes, linked, phase, hostStream, guestStream],
  );

  /** The windows the take being shot will land in. */
  const focus = useMemo(() => {
    if (current === null) return null;
    const exact = frame.slots.map((_, i) => i).filter((i) => takeOfSlot(n, linked, i) === current);
    if (exact.length) return exact;
    const total = Math.max(1, takes.length);
    const round = frame.slots.map((_, i) => i).filter((i) => takeOfSlot(n, linked, i) % total === current);
    return round.length ? round.slice(0, 1) : [0];
  }, [current, frame, n, linked, takes.length]);

  // ---------- keeping it ----------

  const cells = useMemo(() => frame.slots.map((_, i) => cellFor(frame, i, takes, pair, true)), [frame, takes, pair]);
  const whole = cells.every((c) => (c.kind === "one" ? c.photo : c.left && c.right));
  // If they left part way through, what there is can still be kept.
  const ready = whole || (pair && !net.peerPresent && takes.length > 0);
  const locked = frame.premium && !unlocked;
  const file = useRef<{ key: object; file: Promise<File> } | null>(null);

  const make = useCallback(async () => {
    const c = await printFrame({ frame, cells, look, paper, flip, mark: locked ? "Booth preview" : undefined });
    return toFile(c, `booth-${frame.id}.jpg`);
  }, [frame, cells, look, paper, flip, locked]);

  // Made as soon as anything changes, because a phone only opens its share
  // sheet in the instant after a tap, not once a picture has been drawn.
  useEffect(() => {
    if (phase !== "done" || !ready) return;
    const t = setTimeout(() => {
      const p = make();
      p.catch(() => {});
      file.current = { key: make, file: p };
    }, 250);
    return () => clearTimeout(t);
  }, [phase, ready, make]);

  const [saving, setSaving] = useState(false);
  const save = async (share: boolean) => {
    setSaving(true);
    try {
      const f = await (file.current?.key === make ? file.current.file : make());
      if (share && navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f] }).catch((e) => {
          if (e?.name !== "AbortError") throw e;
        });
      } else {
        const url = URL.createObjectURL(f);
        const a = document.createElement("a");
        a.href = url;
        a.download = f.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
        toast.success("Saved to your downloads");
      }
    } catch (e) {
      toast.danger(e instanceof Error && e.message ? e.message : "Couldn't save it. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const chooser = useRef<HTMLInputElement>(null);
  const useMine = async (files: FileList | null) => {
    const list = [...(files ?? [])].slice(0, 8);
    if (!list.length) return;
    try {
      const photos = await Promise.all(list.map(photoFromFile));
      if (phase === "done" && picked !== null) {
        keep(picked, "host", photos[0]!);
        setPicked(null);
        return;
      }
      run.current++;
      setPair(false);
      setTakes(photos.map((p) => ({ host: p, guest: null })));
      setPhase("done");
    } catch (e) {
      toast.danger(e instanceof Error ? e.message : "Couldn't open those pictures.");
    }
  };

  const chooseFrame = (f: Frame) => {
    setFrame(f);
    setPicked(null);
    const url = new URL(location.href);
    url.searchParams.set("f", f.id);
    history.replaceState(null, "", url);
  };

  const picker = (
    <input
      ref={chooser}
      type="file"
      accept="image/*"
      multiple
      hidden
      onChange={(e) => {
        void useMine(e.target.files);
        e.target.value = "";
      }}
    />
  );

  // The shutter's own camera has to be on the page in every phase, or phones pause it.
  const shutterEye = <video ref={eye} muted playsInline autoPlay aria-hidden className="pointer-events-none fixed left-0 top-0 h-[2px] w-[2px] opacity-[0.01]" />;

  const always = (
    <>
      {shutterEye}
      {picker}
      <FarApart open={far} onOpenChange={setFar} joinCode={joinCode} stream={cam.stream} remote={remote} />
    </>
  );

  if (phase === "done") {
    const shown = picked === null ? [] : frame.slots.map((_, i) => i).filter((i) => takeOfSlot(n, pair, i) % Math.max(1, takes.length) === picked);
    return (
      <>
      {always}
      <div className="min-h-dvh bg-[#141414] text-white">
        <header className="mx-auto flex h-14 max-w-[1120px] items-center justify-between px-4">
          <Link href="/" className="-ml-2 grid size-11 place-items-center" aria-label="Back to the frames"><Close /></Link>
          <button type="button" onClick={guest ? undefined : () => (net.peerPresent ? (link.retake(), again()) : again())} disabled={guest} className="h-11 px-2 text-[15px] font-semibold disabled:opacity-40">
            {guest ? "They can start again" : "Start again"}
          </button>
        </header>
        <div className="mx-auto grid max-w-[1120px] gap-x-12 gap-y-7 px-4 pb-32 md:grid-cols-[minmax(0,1fr)_400px] md:pb-12">
          <div className="booth-in flex flex-col items-center [--under:300px] md:[--under:190px]">
            <div className="shadow-[0_18px_60px_rgba(0,0,0,.55)]" style={{ width: `min(100%, calc((100dvh - var(--under)) * ${frame.size[0] / frame.size[1]}))` }}>
              <FrameView
                frame={frame}
                panes={cells}
                css={css}
                paper={paper}
                flip={flip}
                picked={shown}
                onPick={(i) => setPicked((p) => (p === takeOfSlot(n, pair, i) % Math.max(1, takes.length) ? null : takeOfSlot(n, pair, i) % Math.max(1, takes.length)))}
              />
            </div>
            <div className="mt-4 flex h-11 items-center gap-2 text-[14px] text-white/65">
              {picked === null ? (
                ready ? (guest ? "You each have your own copy to play with." : cam.stream ? "Tap a photo to take just that one again." : "Tap a photo to change it.") : "Their photos are still on the way…"
              ) : guest ? (
                "Ask them to take that one again."
              ) : pair && !net.peerPresent ? (
                "They've left, so this one can't be taken again."
              ) : (
                <Button className="btn-light" onPress={() => (cam.stream ? press([picked], false) : chooser.current?.click())}>
                  {cam.stream ? "Take this one again" : "Choose a different photo"}
                </Button>
              )}
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-7">
            <div className="fixed inset-x-0 bottom-0 z-20 flex gap-3 bg-[#141414] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 md:static md:bg-transparent md:p-0">
              <SaveButtons busy={saving || !ready} onSave={save} />
            </div>
            {locked && (
              <p className="text-[15px] leading-snug text-white/75">
                {frame.name} is one of the paid frames, so the saved picture says so.{" "}
                <button type="button" className="font-semibold text-white underline underline-offset-4" onClick={() => setPay(true)}>Unlock them all for $4</button>
              </p>
            )}

            <Row title="Put these photos somewhere else">
              {FRAMES.map((f) => (
                <button key={f.id} type="button" onClick={() => chooseFrame(f)} aria-pressed={f.id === frame.id} aria-label={f.name} className="group w-[88px] shrink-0 snap-start text-left">
                  <span className={`block overflow-hidden ${f.id === frame.id ? "outline outline-[3px] outline-offset-2 outline-white" : ""}`}>
                    <span className="flex h-[156px] items-center overflow-hidden bg-white/5">
                      <Seen><FrameView frame={f} panes={f.slots.map((_, i) => cellFor(f, i, takes, pair, true))} css={css} paper={paper} flip={flip} small /></Seen>
                    </span>
                  </span>
                  <span className="mt-1.5 block text-[12px] leading-tight text-white/65">{f.name}</span>
                </button>
              ))}
            </Row>

            <Row title="Look" action={<button type="button" onClick={() => setFlip((v) => !v)} aria-pressed={flip} className={`flex h-9 items-center gap-1.5 px-2 text-[14px] ${flip ? "text-white" : "text-white/65"}`}><Flip />Flip</button>}>
              {LOOKS.map((l) => (
                <button key={l.id} type="button" onClick={() => setLookId(l.id)} aria-pressed={l.id === lookId} className="w-[68px] shrink-0 snap-start">
                  <span className={`block size-[68px] overflow-hidden bg-white/10 ${l.id === lookId ? "outline outline-[3px] outline-offset-2 outline-white" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {(takes[0]?.host ?? takes[0]?.guest) && <img src={(takes[0]!.host ?? takes[0]!.guest)!.url} alt="" className="h-full w-full object-cover" style={{ filter: lookCss(l) }} />}
                  </span>
                  <span className="mt-1.5 block text-center text-[12px] leading-tight text-white/65">{l.name}</span>
                </button>
              ))}
            </Row>

            {frame.plain && <PaperPicker paper={paper} onChange={setPaper} />}
          </div>
        </div>
        <PayWall open={pay} onClose={() => setPay(false)} onPreview={() => setPreview(true)} />
      </div>
      </>
    );
  }

  return (
    <>
    {always}
    <Stage
      frame={frame}
      focus={focus}
      stage={
        <FrameView
          frame={frame}
          panes={panes}
          css={css}
          paper={paper}
          mirrored={cam.mirrored}
          dim={(i) => phase === "shooting" && focus !== null && !focus.includes(i)}
        />
      }
      over={
        <>
          <div className={`pointer-events-none absolute inset-x-0 top-0 z-20 h-52 bg-gradient-to-b from-black/70 to-transparent transition-opacity duration-300 ${phase === "shooting" ? "opacity-100" : "opacity-0"}`} />
          {count > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-[max(20px,env(safe-area-inset-top))] z-30 text-center" aria-live="assertive">
              <span key={count} className="booth-count inline-block text-[112px] font-extrabold leading-none text-white">{count}</span>
            </div>
          )}
          {phase === "shooting" && (
            <>
              <button type="button" aria-label="Stop" onClick={() => { if (net.peerPresent) link.retake(true); stop(); }} className="absolute left-3 top-[max(12px,env(safe-area-inset-top))] z-30 grid size-11 place-items-center rounded-full bg-black/45 text-white"><Close /></button>
              {current !== null && (
                <p className="pointer-events-none absolute inset-x-0 bottom-[max(24px,env(safe-area-inset-bottom))] z-30 text-center text-[15px] font-semibold text-white [text-shadow:0_1px_8px_rgba(0,0,0,.8)]">
                  Photo {current + 1} of {Math.max(current + 1, takesNeeded(n, linked))}
                </p>
              )}
            </>
          )}
          <div className={`pointer-events-none absolute inset-0 z-40 bg-white transition-opacity ${flash ? "opacity-100 duration-75" : "opacity-0 duration-500"}`} />
        </>
      }
      top={
        <>
          <Link href="/" className="grid size-11 place-items-center" aria-label="Back to the frames"><Close /></Link>
          <span className="text-[15px] font-semibold">{net.connected && net.peerPresent ? "You're both in" : frame.name}</span>
          <button type="button" className="grid size-11 place-items-center" aria-pressed={sound} aria-label={sound ? "Turn the countdown sound off" : "Turn the countdown sound on"} onClick={() => setSound((v) => !v)}><Sound on={sound} /></button>
        </>
      }
      empty={
        cam.error ? (
          <div className="max-w-[300px] bg-white p-5 text-center text-[#161616]">
            <p className="text-[17px] font-bold">No camera yet</p>
            <p className="mt-1.5 text-[15px] leading-snug text-[#555]">{cam.error}</p>
            <div className="mt-4 flex flex-col gap-2">
              <Button className="btn-dark w-full" onPress={cam.retry}>Try the camera again</Button>
              <Button className="btn-line w-full" onPress={() => chooser.current?.click()}>Use photos I already have</Button>
            </div>
          </div>
        ) : !cam.stream ? (
          <p className="bg-black/70 px-4 py-2.5 text-[15px] text-white">Allow the camera to step inside</p>
        ) : joining ? (
          stuck ? (
            <div className="max-w-[300px] bg-white p-5 text-center text-[#161616]">
              <p className="text-[17px] font-bold">Your two networks won&apos;t connect</p>
              <p className="mt-1.5 text-[15px] leading-snug text-[#555]">Some mobile and office networks block a direct line between two people. Try again with one of you on home Wi-Fi.</p>
              <Button className="btn-dark mt-4 w-full" onPress={() => link.leave()}>Carry on by myself</Button>
            </div>
          ) : (
            <p className="bg-black/70 px-4 py-2.5 text-[15px] text-white">Connecting your two cameras…</p>
          )
        ) : null
      }
      bottom={
        <>
          {!guest && (
            <div ref={rail} className="rail relative flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Frames">
              {FRAMES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-label={f.name}
                  aria-pressed={f.id === frame.id}
                  data-frame={f.id}
                  onClick={() => chooseFrame(f)}
                  className={`relative h-[72px] w-[41px] shrink-0 overflow-hidden bg-white/10 ${f.id === frame.id ? "outline outline-[3px] outline-offset-[-3px] outline-white" : "opacity-75"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/frames/${f.id}-t.webp`} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
          <div className="mx-auto grid w-full max-w-[460px] grid-cols-[1fr_auto_1fr] items-center px-4">
            <div className="flex items-center gap-1 justify-self-start">
              <button type="button" onClick={() => setSeconds((s) => (s === 3 ? 5 : s === 5 ? 10 : 3))} disabled={guest} aria-label={`Countdown: ${seconds} seconds`} className="grid size-12 place-items-center text-[17px] font-bold disabled:opacity-40">{seconds}s</button>
              {cam.canTurn && <button type="button" onClick={cam.turn} aria-label="Switch camera" className="grid size-12 place-items-center"><Turn /></button>}
            </div>
            {guest ? (
              <p className="px-2 text-center text-[15px] text-white/75">They press the button.<br />Get ready.</p>
            ) : (
              <button type="button" onClick={start} disabled={!cam.stream || joining} aria-label={`Take ${takesNeeded(n, net.peerPresent)} ${takesNeeded(n, net.peerPresent) === 1 ? "photo" : "photos"}`} className="shutter disabled:opacity-35"><span /></button>
            )}
            <div className="flex items-center gap-1 justify-self-end">
              <button type="button" onClick={() => chooser.current?.click()} aria-label="Use photos I already have" className="grid size-12 place-items-center"><Pictures /></button>
              <button type="button" onClick={() => setFar(true)} aria-label="Shoot with someone far away" className={`relative grid size-12 place-items-center ${net.peerPresent ? "text-[#7fe0a3]" : ""}`}><Two /></button>
            </div>
          </div>
          <p className="h-5 px-4 text-center text-[13px] text-white/65">
            {guest ? "" : net.peerPresent ? `${takesNeeded(n, true)} ${takesNeeded(n, true) === 1 ? "photo" : "photos"} each, taken together` : `${n} ${n === 1 ? "photo" : "photos"}${frame.premium && !unlocked ? ", paid frame, free to try" : ""}`}
          </p>
        </>
      }
      shooting={phase === "shooting"}
    />
    </>
  );
}

/** The frame on the screen, and the move in to whichever window is being shot. */
function Stage({
  frame, focus, stage, over, top, bottom, empty, shooting,
}: {
  frame: Frame;
  focus: number[] | null;
  stage: React.ReactNode;
  over: React.ReactNode;
  top: React.ReactNode;
  bottom: React.ReactNode;
  empty: React.ReactNode;
  shooting: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0, foot: 170 });

  useLayoutEffect(() => {
    const read = () => root.current && setBox({ w: root.current.clientWidth, h: root.current.clientHeight, foot: foot.current?.offsetHeight ?? 170 });
    read();
    const ro = new ResizeObserver(read);
    if (root.current) ro.observe(root.current);
    if (foot.current) ro.observe(foot.current);
    return () => ro.disconnect();
  }, []);

  const ratio = frame.size[0] / frame.size[1];
  const room = { w: Math.max(0, box.w - 24), h: Math.max(0, box.h - 56 - box.foot - 14) };
  const w = Math.min(room.w, room.h * ratio);
  const h = w / ratio;
  const left = (box.w - w) / 2;
  const topAt = 56 + (room.h - h) / 2;

  let move = "none";
  if (focus?.length && w) {
    const s = focus.map((i) => frame.slots[i]!).filter(Boolean);
    const x0 = Math.min(...s.map((a) => a.x - a.w / 2)) * w, x1 = Math.max(...s.map((a) => a.x + a.w / 2)) * w;
    const y0 = Math.min(...s.map((a) => a.y - a.h / 2)) * h, y1 = Math.max(...s.map((a) => a.y + a.h / 2)) * h;
    // Close enough to see your own face, with enough of the frame left round it to know where you are.
    const k = Math.min(3.4, Math.max(1, Math.min((box.w * 0.84) / (x1 - x0), ((box.h - 200) * 0.92) / (y1 - y0))));
    // Centred on the window, but never past the edge of the frame if it is big enough to fill the
    // screen. On a wide screen, where it can't be, the frame itself stays in the middle.
    const hold = (axis: "x" | "y", at: number, start: number, size: number, view: number) =>
      size * k >= view ? Math.min(-start, Math.max(view - start - size * k, at)) : axis === "x" ? view / 2 - start - (size * k) / 2 : at;
    const tx = hold("x", box.w / 2 - left - ((x0 + x1) / 2) * k, left, w, box.w);
    const ty = hold("y", (box.h + 70) / 2 - topAt - ((y0 + y1) / 2) * k, topAt, h, box.h);
    move = `translate(${tx}px, ${ty}px) scale(${k})`;
  }

  return (
    <div ref={root} className="fixed inset-0 overflow-hidden bg-[#141414] text-white">
      <div className="booth-move absolute origin-top-left shadow-[0_18px_60px_rgba(0,0,0,.55)]" style={{ width: w, left, top: topAt, transform: move, visibility: w ? "visible" : "hidden" }}>
        {stage}
      </div>
      {empty && !shooting && <div className="absolute inset-x-0 z-10 grid place-items-center" style={{ top: 56, height: room.h }}>{empty}</div>}
      <div className={`absolute inset-x-0 top-0 z-20 mx-auto flex h-14 max-w-[1120px] items-center justify-between px-2 transition-opacity duration-300 ${shooting ? "pointer-events-none opacity-0" : ""}`}>{top}</div>
      <div ref={foot} className={`absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2.5 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 transition-opacity duration-300 ${shooting ? "pointer-events-none opacity-0" : ""}`}>{bottom}</div>
      {over}
    </div>
  );
}

/** Draws its contents once they are nearly on screen: there are a lot of frames in that row. */
function Seen({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setNear(!!e?.isIntersecting), { rootMargin: "120px 260px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return <span ref={ref} className="block min-h-[156px] w-full content-center">{near && children}</span>;
}

function Row({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex min-h-9 items-center justify-between"><h2 className="text-[15px] font-semibold">{title}</h2>{action}</div>
      <div className="rail -mx-4 mt-1.5 flex snap-x items-start gap-3 overflow-x-auto px-4 py-1.5 [scroll-padding-inline:16px]">{children}</div>
    </section>
  );
}

function PaperPicker({ paper, onChange }: { paper: Paper; onChange: (p: Paper) => void }) {
  const own = !PAPERS.some((p) => p.colour === paper.colour);
  return (
    <section>
      <h2 className="text-[15px] font-semibold">Paper</h2>
      <div className="mt-3 flex flex-wrap gap-3">
        {PAPERS.map((p) => (
          <button key={p.colour} type="button" aria-label={p.name} aria-pressed={p.colour === paper.colour} onClick={() => onChange({ ...paper, colour: p.colour })} className={`size-10 border border-white/25 ${p.colour === paper.colour ? "outline outline-[3px] outline-offset-2 outline-white" : ""}`} style={{ background: p.colour }} />
        ))}
        <label className={`relative grid size-10 cursor-pointer place-items-center overflow-hidden border border-white/40 text-[20px] leading-none ${own ? "outline outline-[3px] outline-offset-2 outline-white" : ""}`} style={own ? { background: paper.colour } : undefined}>
          <span aria-hidden>+</span>
          <input type="color" aria-label="Any colour" value={paper.colour} onChange={(e) => onChange({ ...paper, colour: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
      <label className="mt-5 block text-[15px] font-semibold" htmlFor="caption">Words underneath</label>
      <input id="caption" value={paper.caption} maxLength={40} onChange={(e) => onChange({ ...paper, caption: e.target.value })} className="mt-2 h-12 w-full border border-white/30 bg-transparent px-3 text-[16px] outline-none focus:border-white" />
    </section>
  );
}

/** On a phone the share sheet is where "Save image" lives. On a computer it is a download. */
function SaveButtons({ busy, onSave }: { busy: boolean; onSave: (share: boolean) => void }) {
  const [touch, setTouch] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => {
    setTouch(matchMedia("(pointer: coarse)").matches);
    setCanShare(!!navigator.canShare?.({ files: [new File([""], "a.jpg", { type: "image/jpeg" })] }));
  }, []);
  const sheet = touch && canShare;
  return (
    <>
      <Button className="btn-red h-13 flex-1" isDisabled={busy} onPress={() => onSave(sheet)}>{sheet ? "Save or share" : "Save photo"}</Button>
      {canShare && !sheet && <Button className="btn-line-light h-13 px-6" isDisabled={busy} onPress={() => onSave(true)}>Share</Button>}
      {sheet && <Button className="btn-line-light h-13 px-5" isDisabled={busy} onPress={() => onSave(false)}>Download</Button>}
    </>
  );
}
