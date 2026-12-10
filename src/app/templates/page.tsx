import type { Metadata } from "next";
import Link from "next/link";
import { TEMPLATES } from "@/templates/templates";
import { CATEGORY_NAMES, type TemplateCategory } from "@/templates/types";
import { SampleStrip } from "@/components/samples";
import { Wordmark } from "@/components/wordmark";

export const metadata: Metadata = {
  title: "All 50 photo booth designs",
  description:
    "Every paper you can print a strip on: classic booth, film, retro, party, and the ones made for two people in two places. Thirty-eight are free.",
  alternates: { canonical: "/templates" },
};

const ORDER = Object.keys(CATEGORY_NAMES) as TemplateCategory[];

export default function TemplatesPage() {
  return (
    <>
      <header className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between px-6">
        <Link href="/"><Wordmark /></Link>
        <Link href="/booth" className="nav-link">Open the booth</Link>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-20 pt-10 sm:px-6">
        <h1 className="display text-[clamp(2.5rem,5vw,4rem)]">Fifty papers to print on.</h1>
        <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-ink-2">
          Every design is drawn around your photographs while you watch, at whatever size you ask for.
          Thirty-eight are free; the twelve marked $4 come with the one-off unlock.
        </p>

        {ORDER.map((category) => {
          const group = TEMPLATES.filter((t) => t.category === category);
          if (!group.length) return null;
          return (
            <section key={category} className="mt-14">
              <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-2">
                <h2 className="display text-2xl">{CATEGORY_NAMES[category]}</h2>
                <span className="meta">{group.length}</span>
              </div>
              <div className="mt-6 grid grid-cols-2 items-start gap-5 sm:grid-cols-3 lg:grid-cols-5">
                {group.map((t, i) => (
                  <figure key={t.id}>
                    <div className="mx-auto w-fit rounded-[2px] border border-[var(--hairline)]">
                      <SampleStrip template={t.id} seed={i} width={260} fitMax="max-h-72" />
                    </div>
                    <figcaption className="mt-2 flex items-center gap-1.5">
                      <span className="truncate text-[13px] text-ink-2">{t.name}</span>
                      {t.premium && (
                        <span className="shrink-0 rounded-[2px] px-1 text-[11px] font-semibold text-y" style={{ background: "color-mix(in oklab, var(--y) 14%, transparent)" }}>
                          $4
                        </span>
                      )}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          );
        })}

        <div className="rule mt-20 flex flex-wrap items-center justify-between gap-4 pt-8">
          <p className="text-[17px]">Open the booth — no account needed.</p>
          <Link href="/booth" className="btn">Open the booth</Link>
        </div>
      </main>
    </>
  );
}
