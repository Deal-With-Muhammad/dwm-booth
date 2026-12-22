import Link from "next/link";
import { FRAMES } from "@/frames/frames";
import { SITE_URL } from "@/shared/constants";
import { FrameWall } from "@/components/frame-wall";
import { Hero } from "@/components/hero";
import { AccountButton } from "@/components/sign-in";
import { Wordmark } from "@/components/wordmark";

const paid = FRAMES.filter((f) => f.premium).length;

const FAQ = [
  {
    q: "Do my photos get uploaded?",
    a: "No. The camera, the countdown and the finished picture all happen in your browser. When two of you shoot together, the photos go straight from one browser to the other.",
  },
  {
    q: "How do two people in different places do it?",
    a: "One of you sends a link. You see each other live, one of you presses the button, and both cameras go off together. In most frames you each get your own window, side by side.",
  },
  {
    q: "What does it cost?",
    a: `${FRAMES.length - paid} of the ${FRAMES.length} frames are free and need no account. The other ${paid} are $4 together, once. You can try every one of them before paying.`,
  },
  {
    q: "Can I print them?",
    a: "Yes. Frames save at 1080 by 1920, which fills a phone screen or a story and prints well at postcard size. The plain strips are drawn to the shape of a real 2 by 6 inch strip.",
  },
];

export default function Home() {
  return (
    <>
      <header className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between px-4 sm:px-6">
        <Wordmark />
        <nav className="flex items-center gap-5 text-[15px] font-semibold">
          <Link href="/privacy" className="hidden hover:underline sm:inline">Privacy</Link>
          <AccountButton />
        </nav>
      </header>

      <main>
        <Hero />
        <FrameWall />

        <section className="mx-auto mt-20 grid w-full max-w-[1240px] items-center gap-x-14 gap-y-8 px-4 sm:px-6 md:mt-28 md:grid-cols-2">
          <div className="grid grid-cols-2 gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/frames/neighbours-p.webp" alt="Two people in different cities, each at their own window of the same building" width={540} height={960} loading="lazy" className="w-full" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/frames/parcel-p.webp" alt="The same two people on the stamps of a parcel" width={540} height={960} loading="lazy" className="w-full" />
          </div>
          <div>
            <h2 className="text-[clamp(2rem,4.6vw,3.5rem)] font-extrabold leading-[1.02] tracking-[-0.03em]">Neighbours, from two cities</h2>
            <p className="mt-4 max-w-[30em] text-[18px] leading-[1.5] text-grey">
              Send someone a link and they turn up in the window next to yours. The cameras go off at the same moment, so make half a heart each and see if you can line it up.
            </p>
            <Link href="/booth?f=neighbours&far=1" className="btn-red mt-6">Get a link to send</Link>
          </div>
        </section>

        <section className="mx-auto mt-20 w-full max-w-[1240px] px-4 sm:px-6 md:mt-28">
          <h2 className="text-[28px] font-extrabold tracking-[-0.02em]">Good to know</h2>
          <dl className="mt-5 grid gap-x-14 gap-y-8 md:grid-cols-2">
            {FAQ.map((f) => (
              <div key={f.q}>
                <dt className="text-[18px] font-bold">{f.q}</dt>
                <dd className="mt-1.5 max-w-[36em] text-[16px] leading-[1.55] text-grey">{f.a}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 text-[14px] text-grey">The people in the sample pictures, and the scenes themselves, were made with an image generator.</p>
        </section>
      </main>

      <footer className="mx-auto mt-16 flex w-full max-w-[1240px] flex-wrap items-center justify-between gap-4 border-t border-line px-4 py-7 text-[15px] sm:px-6">
        <Wordmark />
        <nav className="flex gap-6">
          <a href="#frames" className="hover:underline">Frames</a>
          <Link href="/privacy" className="hover:underline">Privacy</Link>
          <a href="https://dealwithmuhammad.com" className="hover:underline">Made by DWM</a>
        </nav>
      </footer>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            url: SITE_URL,
            mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }),
        }}
      />
    </>
  );
}
