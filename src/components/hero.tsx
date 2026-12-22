"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { frameOrDefault, overlaySrc, type Frame } from "@/frames/frames";

/** Places the headline goes, and who is in each. */
const STOPS: { id: string; words: string; who: string[] }[] = [
  { id: "laundromat", words: "a washing machine", who: ["friends-1", "friends-2"] },
  { id: "vending", words: "a vending machine", who: ["uni-1", "uni-2", "uni-3", "uni-4"] },
  { id: "goldfish", words: "a goldfish bowl", who: ["couple-1", "couple-2"] },
  { id: "camper", words: "a camper van", who: ["her-3", "him-2"] },
  { id: "snow-globe", words: "a snow globe", who: ["gran-1"] },
  { id: "claw", words: "a claw machine", who: ["friends-4"] },
];

/** One stop, its windows filling in one at a time, the way they do in the booth. */
function Stop({ frame, who, on }: { frame: Frame; who: string[]; on: boolean }) {
  return (
    <div className={`absolute inset-0 transition-opacity duration-500 ${on ? "opacity-100" : "opacity-0"}`}>
      {frame.slots.map((s, i) => (
        <div
          key={i}
          className="absolute overflow-hidden bg-[#cfcfcf]"
          style={{ left: `${(s.x - s.w / 2) * 100}%`, top: `${(s.y - s.h / 2) * 100}%`, width: `${s.w * 100}%`, height: `${s.h * 100}%`, transform: s.r ? `rotate(${s.r}deg)` : undefined }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/people/${who[i % who.length]}.webp`}
            alt=""
            className="h-full w-full object-cover transition-opacity duration-200"
            style={{ objectPosition: "50% 42%", opacity: on ? 1 : 0, transitionDelay: on ? `${350 + i * 380}ms` : "0ms" }}
          />
        </div>
      ))}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={overlaySrc(frame)} alt="" className="absolute inset-0 h-full w-full" />
    </div>
  );
}

export function Hero() {
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState(1);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (!document.hidden) setAt((n) => (n + 1) % STOPS.length);
    }, 3800);
    return () => clearInterval(t);
  }, []);
  // Load the next stop only once we are on the one before it.
  useEffect(() => setSeen((n) => Math.max(n, Math.min(STOPS.length, at + 2))), [at]);

  const stop = STOPS[at]!;
  return (
    <section className="mx-auto grid w-full max-w-[1240px] items-center gap-x-14 px-4 pb-9 pt-6 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(260px,340px)] md:pb-16 md:pt-8">
      <div>
        <h1 className="min-h-[2.94em] text-[clamp(2.5rem,7.4vw,5.5rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">
          <span className="sr-only">Take your photos inside a washing machine, a goldfish bowl or a vending machine.</span>
          <span aria-hidden>Take your photos inside <span key={stop.id} className={seen > 2 ? "hero-words" : undefined}>{stop.words}</span></span>
        </h1>
        <p className="mt-5 max-w-[30em] text-[18px] leading-[1.45] text-grey md:text-[20px]">
          Pick a frame and your camera opens inside it. Press the button, pull a face, keep the picture. You don&apos;t need an account, and nothing gets uploaded.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href={`/booth?f=${stop.id}`} className="btn-red px-7! text-[17px]!">Step inside</Link>
          <Link href="/booth?f=neighbours&far=1" className="btn-line">Shoot with someone far away</Link>
        </div>
      </div>
      <div className="relative hidden aspect-[9/16] w-full overflow-hidden bg-[#e8e8e8] md:block" aria-hidden>
        {STOPS.slice(0, seen).map((s, i) => <Stop key={s.id} frame={frameOrDefault(s.id)} who={s.who} on={i === at} />)}
      </div>
    </section>
  );
}
