import Link from "next/link";
import { TEMPLATES } from "@/templates/templates";
import { LAYOUTS } from "@/booth/layouts";
import { FILTERS } from "@/booth/filters";
import { APP_NAME, SITE_URL } from "@/shared/constants";
import { SampleStrip } from "@/components/samples";
import { Star, Wordmark } from "@/components/marks";
import { AccountButton } from "@/components/sign-in";

const HOW = [
  { n: "01", h: "Press go", p: "Three, two, one, flash. Four times over, with just enough gap to change your face." },
  { n: "02", h: "Pick the paper", p: "Fifty designs, every one of them printed around your photos while you watch." },
  { n: "03", h: "Keep it", p: "Download the strip full size. Print it, send it, put it in a phone case." },
];

const FAQ = [
  {
    q: "Do my photos get uploaded anywhere?",
    a: "No. The camera runs in your browser and the strip is drawn in your browser. When two of you are linked from different places, the photos travel directly between your two browsers over an encrypted connection. There is no endpoint on our servers that accepts a photograph.",
  },
  {
    q: "How does the long-distance booth work?",
    a: "One of you opens a booth and sends the other a link. Both browsers then connect to each other directly. You see each other live, the countdown runs on both screens at once, and each of you ends up with the same strip — one of you on each side of every frame.",
  },
  {
    q: "Do I need an account?",
    a: "Not to take photos. You can open the site, shoot a strip and download it without signing up for anything. An account only matters for the paid designs.",
  },
  { q: "Does it work on a phone?", a: "Yes. It uses the front camera, and the strip comes out at a size worth printing." },
  {
    q: "What does it cost?",
    a: "Most of it is free, including thirty-eight of the fifty designs and eleven of the filters. The rest are part of a one-off four dollar unlock. There is no subscription.",
  },
];

export default function Home() {
  const freeCount = TEMPLATES.filter((t) => !t.premium).length;

  return (
    <>
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-5 sm:px-6">
        <span className="text-xl">
          <Wordmark />
        </span>
        <nav className="flex items-center gap-4">
          <Link href="/templates" className="label hover:text-ink">Designs</Link>
          <Link href="/privacy" className="label hover:text-ink">Privacy</Link>
          <AccountButton />
        </nav>
      </header>

      <main>
        {/* ---------------- hero ---------------- */}
        <section className="mx-auto grid w-full max-w-6xl gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pt-20">
          <div>
            <p className="label flex items-center gap-2">
              <Star className="text-pink" size={12} />
              A photo booth that lives in your browser
            </p>
            <h1 className="display mt-5 text-balance text-[12.5vw] leading-[0.86] sm:text-6xl lg:text-7xl xl:text-[5.5rem]">
              Four poses.
              <br />
              One strip.
              <br />
              <span className="text-pink">Two cities.</span>
            </h1>
            <p className="mt-6 max-w-md text-[17px] leading-relaxed text-ink-soft">
              The booth from the shopping centre, except one of you can be in Karachi and the other in
              Kuala Lumpur. Same countdown, same flash, same strip at the end — and the photographs
              never leave the two browsers that took them.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/booth"
                className="display border-2 border-ink bg-ink px-6 py-3 text-lg text-paper shadow-hard transition hover:-translate-y-0.5 hover:shadow-pink"
              >
                Open the booth
              </Link>
              <Link href="/templates" className="display border-2 border-ink px-5 py-3 text-lg transition hover:bg-ink hover:text-paper">
                See the {TEMPLATES.length} designs
              </Link>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-px border-2 border-ink bg-ink">
              {[
                [String(TEMPLATES.length), "designs"],
                [String(FILTERS.length), "filters"],
                [String(LAYOUTS.length), "layouts"],
              ].map(([n, label]) => (
                <div key={label} className="bg-sheet px-3 py-3">
                  <dt className="display text-2xl">{n}</dt>
                  <dd className="label mt-0.5">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Two strips, pinned to the page at a slight angle. */}
          <div className="relative mx-auto flex w-full max-w-[22rem] justify-center gap-5 lg:max-w-[26rem]">
            <div className="w-[44%] -rotate-3 border border-ink/15 shadow-hard">
              <SampleStrip template="two-cities" seed={0} caption="4 POSES 1 SONG" width={360} />
            </div>
            <div className="mt-12 w-[44%] rotate-2 border border-ink/15 shadow-hard">
              <SampleStrip template="midnight" seed={3} width={360} />
            </div>
          </div>
        </section>

        {/* ---------------- the band ---------------- */}
        <div className="border-y-2 border-ink bg-ink py-2.5">
          <p className="display flex items-center justify-center gap-3 text-center text-sm text-paper sm:text-base">
            <Star className="text-pink" size={13} />
            No sign-up to shoot
            <Star className="text-pink" size={13} />
            Nothing uploaded
            <Star className="text-pink" size={13} />
            Works on a phone
          </p>
        </div>

        {/* ---------------- how ---------------- */}
        <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="display text-3xl sm:text-4xl">How it goes</h2>
          <div className="mt-8 grid gap-px border-2 border-ink bg-ink sm:grid-cols-3">
            {HOW.map((s) => (
              <div key={s.n} className="bg-sheet p-6">
                <p className="display text-pink text-5xl leading-none">{s.n}</p>
                <h3 className="display mt-4 text-xl">{s.h}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{s.p}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------------- long distance ---------------- */}
        <section className="border-y-2 border-ink bg-[#101828] text-[#e8ecf5]">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="mx-auto w-full max-w-[250px] rotate-1 shadow-[6px_6px_0_0_#7aa2ff]">
              <SampleStrip template="long-distance" seed={1} caption="SAME MOMENT" width={360} />
            </div>
            <div>
              <p className="label text-[#7aa2ff]">For the ones in two places</p>
              <h2 className="display mt-4 text-4xl leading-[0.9] sm:text-5xl">
                One booth,
                <br />
                two time zones.
              </h2>
              <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-[#b9c3d6]">
                Send them a link. Their camera appears next to yours, the countdown runs on both screens
                at the same time, and every frame of the strip has one of you on each side. You both
                end up with the same picture.
              </p>
              <p className="mt-5 max-w-lg border-l-2 border-[#7aa2ff] pl-4 text-[15px] leading-relaxed text-[#9aa6bd]">
                The photographs go straight from one browser to the other, encrypted end to end. Our
                server learns that two people want to shoot together and introduces them. It never
                receives a frame, and it could not read one if it did.
              </p>
              <Link
                href="/privacy"
                className="label mt-5 inline-flex items-center gap-2 text-[#7aa2ff] hover:text-white"
              >
                How that actually works
                <span aria-hidden>→</span>
              </Link>
            </div>
          </div>
        </section>

        {/* ---------------- designs ---------------- */}
        <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="display text-3xl sm:text-4xl">Fifty papers</h2>
              <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-ink-soft">
                Classic booth strips, film edges, the ones for two, and a few that are simply loud.
                {" "}{freeCount} of them are free.
              </p>
            </div>
            <Link href="/templates" className="label hover:text-ink">See all {TEMPLATES.length} →</Link>
          </div>

          <div className="-mx-4 mt-8 flex gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
            {["arcade", "film-35", "sweetheart", "acid", "newsprint", "disco", "sage", "kodak"].map((id, i) => (
              <div key={id} className="w-36 shrink-0 border border-ink/15 shadow-hard-sm sm:w-40">
                <SampleStrip template={id} seed={i} width={240} />
              </div>
            ))}
          </div>
        </section>

        {/* ---------------- faq ---------------- */}
        <section className="mx-auto w-full max-w-3xl px-4 pb-20 sm:px-6">
          <h2 className="display text-3xl sm:text-4xl">Questions</h2>
          <dl className="mt-6">
            {FAQ.map((f) => (
              <div key={f.q} className="border-t-2 border-ink py-5">
                <dt className="display text-lg">{f.q}</dt>
                <dd className="mt-2 text-[15px] leading-relaxed text-ink-soft">{f.a}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-10 border-2 border-ink bg-ink p-8 text-center shadow-hard">
            <p className="display text-2xl text-paper sm:text-3xl">Go and pull a face.</p>
            <Link
              href="/booth"
              className="display mt-5 inline-block border-2 border-paper bg-pink px-6 py-3 text-lg text-white transition hover:bg-paper hover:text-ink"
            >
              Open the booth
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-ink">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6">
          <span className="label">{APP_NAME} — {new Date().getFullYear()}</span>
          <nav className="flex gap-4">
            <Link href="/templates" className="label hover:text-ink">Designs</Link>
            <Link href="/privacy" className="label hover:text-ink">Privacy</Link>
            <a href="https://dealwithmuhammad.com" className="label hover:text-ink">Made by DWM</a>
          </nav>
        </div>
      </footer>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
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
