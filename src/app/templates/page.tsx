import type { Metadata } from "next";
import Link from "next/link";
import { TEMPLATES } from "@/templates/templates";
import { CATEGORY_NAMES, type TemplateCategory } from "@/templates/types";
import { SampleStrip } from "@/components/samples";
import { Star, Wordmark } from "@/components/marks";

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
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-5 sm:px-6">
        <Link href="/" className="text-xl"><Wordmark /></Link>
        <Link href="/booth" className="label hover:text-ink">Open the booth →</Link>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pb-20 pt-10 sm:px-6">
        <h1 className="display text-5xl leading-[0.9] sm:text-6xl">
          Fifty papers
          <br />
          <span className="text-pink">to print on.</span>
        </h1>
        <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-ink-soft">
          Every design is drawn around your photographs while you watch, at whatever size you ask for.
          The ones marked with a star are part of the four dollar unlock; the other thirty-eight are free.
        </p>

        {ORDER.map((category) => {
          const group = TEMPLATES.filter((t) => t.category === category);
          if (!group.length) return null;
          return (
            <section key={category} className="mt-14">
              <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-2">
                <h2 className="display text-2xl">{CATEGORY_NAMES[category]}</h2>
                <span className="label">{group.length} designs</span>
              </div>
              <div className="mt-6 grid grid-cols-2 items-start gap-5 sm:grid-cols-3 lg:grid-cols-5">
                {group.map((t, i) => (
                  <figure key={t.id}>
                    <div className="mx-auto w-fit border border-ink/15 shadow-hard-sm">
                      <SampleStrip template={t.id} seed={i} width={260} fitMax="max-h-72" />
                    </div>
                    <figcaption className="mt-2 flex items-center gap-1.5">
                      {t.premium && <Star className="shrink-0 text-pink" size={10} />}
                      <span className="truncate font-mono text-[11px] uppercase tracking-wider text-ink-soft">
                        {t.name}
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          );
        })}

        <div className="mt-16 border-2 border-ink bg-ink p-8 text-center shadow-hard">
          <p className="display text-2xl text-paper sm:text-3xl">Try one on.</p>
          <Link
            href="/booth"
            className="display mt-5 inline-block border-2 border-paper bg-pink px-6 py-3 text-lg text-white transition hover:bg-paper hover:text-ink"
          >
            Open the booth
          </Link>
        </div>
      </main>
    </>
  );
}
