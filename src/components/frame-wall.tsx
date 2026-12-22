"use client";

import Link from "next/link";
import { useState } from "react";
import { FRAMES, SETS, previewSrc, type SetId } from "@/frames/frames";

/** Every frame, with people already in it. Tapping one opens the camera inside it. */
export function FrameWall() {
  const [set, setSet] = useState<SetId | "all">("all");
  const shown = set === "all" ? FRAMES : FRAMES.filter((f) => f.set === set);
  return (
    <section id="frames" className="mx-auto w-full max-w-[1240px] scroll-mt-4 px-4 sm:px-6">
      <div className="rail -mx-4 flex gap-2 overflow-x-auto px-4 pb-5 sm:mx-0 sm:px-0" role="group" aria-label="Show">
        {[{ id: "all" as const, name: "Everything" }, ...SETS].map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={set === s.id}
            onClick={() => setSet(s.id)}
            className={`h-11 shrink-0 rounded-full border-[1.5px] px-4.5 text-[15px] font-semibold ${set === s.id ? "border-ink bg-ink text-white" : "border-[#c9c9c9] text-ink"}`}
          >
            {s.name}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 md:gap-x-4 lg:grid-cols-5">
        {shown.map((f, i) => (
          <li key={f.id}>
            <Link href={`/booth?f=${f.id}`} className="group block">
              <span className="block overflow-hidden bg-[#ececec]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewSrc(f)}
                  alt={`${f.name}: a photo frame with ${f.slots.length} ${f.slots.length === 1 ? "photo" : "photos"}`}
                  width={540}
                  height={960}
                  loading={i < 4 ? "eager" : "lazy"}
                  decoding="async"
                  className="aspect-[9/16] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                />
              </span>
              <span className="mt-2 flex items-baseline justify-between gap-2">
                <span className="truncate text-[16px] font-bold">{f.name}</span>
                {f.premium && <span className="shrink-0 text-[14px] font-semibold text-curtain">$4 set</span>}
              </span>
              <span className="block text-[14px] text-grey">{f.slots.length} {f.slots.length === 1 ? "photo" : "photos"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
