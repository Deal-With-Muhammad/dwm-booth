import Link from "next/link";
import { TEMPLATES } from "@/templates/templates";
import { FILTERS } from "@/booth/filters";
import { APP_NAME } from "@/shared/constants";
import { SampleStrip } from "@/components/samples";
import { Wordmark } from "@/components/wordmark";
import { HeroPanel } from "@/components/hero-panel";
import { AccountButton } from "@/components/sign-in";

/** Five finished strips, each named for what it refers to. */
const SHELF = [
  { id: "sticker-club", label: "Sticker club — 2×6, 4 frames" },
  { id: "cat-cafe", label: "Cat café — 2×6, 4 frames" },
  { id: "colour-negative", label: "Colour negative 400 — 2×6, 4 frames" },
  { id: "till-receipt", label: "Till receipt — 2×6, 4 frames" },
  { id: "two-cities", label: "Two cities — 2×6, 4 frames" },
];

const FAQ = [
  {
    q: "Do my photos get uploaded?",
    a: "No. The camera and the strip both run in your browser. When two of you shoot together the frames go browser to browser over WebRTC; our server only passes the connection details.",
  },
  {
    q: "How does the long-distance booth work?",
    a: "One of you sends a link. The two browsers connect directly, the countdown runs on both at once, and each window holds one of you on each side.",
  },
  {
    q: "Do I need an account?",
    a: "Not to shoot or download. An account only matters for the paid designs.",
  },
  {
    q: "Does it work on a phone?",
    a: "Yes, on the front camera, at a size worth printing.",
  },
  {
    q: "What does it cost?",
    a: `${TEMPLATES.filter((t) => !t.premium).length} of the ${TEMPLATES.length} designs and ${FILTERS.filter((f) => !f.premium).length} of the ${FILTERS.length} filters are free. The rest is a one-off $4 unlock, not a subscription.`,
  },
];

export default function Home() {
  return (
    <>
      <header className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between px-6">
        <Wordmark />
        <nav className="flex shrink-0 items-center gap-5">
          {/* A phone has room for one destination, and it is the booth. */}
          <Link href="/templates" className="nav-link hidden sm:inline">Designs</Link>
          <Link href="/privacy" className="nav-link hidden sm:inline">Privacy</Link>
          <Link href="/booth" className="nav-link whitespace-nowrap">Open the booth</Link>
          <span className="hidden sm:inline"><AccountButton /></span>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1240px] px-6">
        {/* ---------------- hero: the product running ---------------- */}
        <section className="grid gap-10 pt-10 lg:grid-cols-12 lg:items-center lg:pt-16">
          {/* On a phone the thing you do sits above the thing you read. */}
          <div className="order-1 lg:order-2 lg:col-span-7">
            <HeroPanel />
          </div>

          <div className="order-2 lg:order-1 lg:col-span-5">
            <h1 className="display text-[clamp(2.5rem,4.4vw,3.5rem)]">
              A photo booth two people can use from two different cities.
            </h1>
            <p className="mt-6 text-[17px] text-ink-2">
              Four poses, three seconds apart, and a strip at the end. If a friend joins your session,
              each window holds both of you — their camera, your camera, the same countdown.
            </p>
            <p className="meta mt-6">
              4 shots · 3s apart · 2×6in at 300dpi ·{" "}
              <Link href="/privacy" className="link">nothing leaves your browser</Link>
            </p>
          </div>
        </section>

        {/* ---------------- what comes out ---------------- */}
        <section className="pt-24">
          <h2 className="h-section">What comes out</h2>
          <div className="-mx-6 mt-6 flex gap-5 overflow-x-auto px-6 pb-2 sm:mx-0 sm:px-0">
            {SHELF.map((s, i) => (
              <figure key={s.id} className="w-[168px] shrink-0 sm:w-[196px]">
                <div className="rounded-[2px] border border-[var(--hairline)]">
                  <SampleStrip template={s.id} seed={i * 3} width={280} />
                </div>
                <figcaption className="mt-2 text-[13px] text-ink-2">{s.label}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* ---------------- two cities ---------------- */}
        <section className="pt-24">
          <h2 className="h-section">Two cities</h2>
          <div className="panel mt-6 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { tick: "var(--m)", id: "long-distance", seed: 1 },
                { tick: "var(--c)", id: "long-distance", seed: 5 },
              ].map((side, i) => (
                <div key={i} className="relative overflow-hidden rounded-[8px] bg-cabin p-4">
                  <span
                    aria-hidden
                    className="absolute left-0 top-0 h-full w-[2px]"
                    style={{ background: side.tick }}
                  />
                  <SampleStrip template={side.id} seed={side.seed} solo fitMax="max-h-[260px]" width={240} />
                </div>
              ))}
            </div>
            <p className="meta mt-4 text-center">Session BDGX · both cameras live</p>
          </div>
          <p className="mt-4 text-[15px] text-ink-2">
            One of you opens a booth and sends the other the link. Both cameras run, the countdown runs
            on both screens, and each of you ends up with the same strip.
          </p>
        </section>

        {/* ---------------- designs ---------------- */}
        <section className="pt-24">
          <div className="flex items-baseline justify-between gap-6">
            <h2 className="h-section">{TEMPLATES.length} designs</h2>
            <Link href="/templates" className="nav-link">See all</Link>
          </div>
          <div className="-mx-6 mt-6 flex gap-4 overflow-x-auto px-6 pb-2 sm:mx-0 sm:px-0">
            {["strawberry-milk", "little-road-trip", "garden-gate", "petting-zoo", "love-letter", "flush-black", "cloakroom", "valentines"].map((id, i) => (
              <div key={id} className="w-[124px] shrink-0 rounded-[2px] border border-[var(--hairline)]">
                <SampleStrip template={id} seed={i * 2 + 1} width={200} />
              </div>
            ))}
          </div>
        </section>

        {/* ---------------- questions ---------------- */}
        <section className="pt-24">
          <h2 className="h-section">Questions</h2>
          <dl className="mt-6 max-w-[62ch]">
            {FAQ.map((f) => (
              <div key={f.q} className="rule py-5 first:border-t-0 first:pt-0">
                <dt className="text-[17px] font-semibold">{f.q}</dt>
                <dd className="mt-2 text-[15px] text-ink-2">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="mt-24 border-t border-[var(--hairline-2)]">
        <div className="mx-auto flex w-full max-w-[1240px] flex-wrap items-center justify-between gap-4 px-6 py-7">
          <Wordmark />
          <nav className="flex gap-6">
            <Link href="/templates" className="nav-link">Designs</Link>
            <Link href="/privacy" className="nav-link">Privacy</Link>
            <a href="https://dealwithmuhammad.com" className="nav-link">DWM</a>
          </nav>
          <span className="meta text-[11px]">2×6in · 300dpi · PNG</span>
        </div>
      </footer>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            name: APP_NAME,
            mainEntity: FAQ.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />
    </>
  );
}
