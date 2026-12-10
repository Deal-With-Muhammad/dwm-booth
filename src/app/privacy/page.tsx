import type { Metadata } from "next";
import Link from "next/link";
import { APP_NAME } from "@/shared/constants";
import { Star, Wordmark } from "@/components/marks";

export const metadata: Metadata = {
  title: "Where your photos go",
  description:
    "Short answer: nowhere. The camera runs in your browser, the strip is drawn in your browser, and photos shared between two linked people travel directly between them, encrypted.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <>
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-5 sm:px-6">
        <Link href="/" className="text-xl"><Wordmark /></Link>
        <Link href="/booth" className="label hover:text-ink">Open the booth →</Link>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 pb-20 pt-10 sm:px-6">
        <p className="label flex items-center gap-2"><Star className="text-pink" size={12} />The honest version</p>
        <h1 className="display mt-4 text-5xl leading-[0.9]">Where do the photos go?</h1>
        <p className="display mt-6 text-3xl text-pink">Nowhere.</p>

        <div className="mt-8 space-y-6 text-[16px] leading-relaxed text-ink-soft">
          <p>
            That is a strong claim, so here is exactly what happens, including the one case where it needs
            a footnote.
          </p>

          <div>
            <h2 className="display text-xl text-ink">On your own</h2>
            <p className="mt-2">
              Your browser asks for the camera, draws the strip on a canvas, and hands you the file. Nothing
              is sent. You could pull out the network cable after the page loads and the whole booth would
              still work.
            </p>
          </div>

          <div>
            <h2 className="display text-xl text-ink">Linked with someone else</h2>
            <p className="mt-2">
              This is the part worth explaining. When you open a booth and send a link, our server does one
              job: it tells each browser how to reach the other. That exchange is a few hundred bytes of
              network addresses. Then the two browsers open a direct connection and everything else —
              the live video, every photograph — travels along it.
            </p>
            <p className="mt-3">
              That connection is encrypted end to end. It is the same mechanism video calls use, and it is
              not optional: a browser will not open one of these connections unencrypted.
            </p>
          </div>

          <div>
            <h2 className="display text-xl text-ink">The footnote</h2>
            <p className="mt-2">
              Roughly one pair in ten cannot reach each other directly, usually because of how a mobile
              network or an office firewall is set up. For those, the connection falls back to a relay,
              and the encrypted packets pass through a server on the way.
            </p>
            <p className="mt-3">
              A relay forwards traffic it cannot read — the encryption keys never leave the two browsers —
              and it keeps nothing. But the bytes do travel through it, so it would be dishonest to say
              nothing ever touches a server. The booth tells you which of the two is happening while
              you shoot.
            </p>
          </div>

          <div>
            <h2 className="display text-xl text-ink">What we do keep</h2>
            <p className="mt-2">
              A session code, for as long as the session is open, and the fact that one or two browsers are
              connected to it. Half an hour after the last person leaves, that is deleted. No photographs,
              no names, no accounts unless you make one.
            </p>
            <p className="mt-3">
              The channel that carries the session code refuses any message larger than sixteen kilobytes.
              A photograph will not fit through it. That is on purpose: it is easier to trust a limit than
              a promise.
            </p>
          </div>

          <div>
            <h2 className="display text-xl text-ink">So: is it secure?</h2>
            <p className="mt-2">
              For what it is, yes. Your photographs are not stored, not indexed, not scanned and not
              recoverable by us, because we never have them. The flip side is that there is nothing to
              recover: close the tab without downloading and the strip is gone for good.
            </p>
          </div>
        </div>

        <div className="mt-12 border-2 border-ink bg-sheet p-6 shadow-hard">
          <p className="display text-lg">Still want to read the code?</p>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
            {APP_NAME} is open source. The part that matters is the signalling server — it is about two
            hundred lines, and you can check for yourself that no photograph can reach it.
          </p>
          <a
            href="https://github.com/Deal-With-Muhammad/dwm-booth"
            className="label mt-3 inline-flex items-center gap-2 hover:text-ink"
          >
            Read it on GitHub <span aria-hidden>→</span>
          </a>
        </div>
      </main>
    </>
  );
}
