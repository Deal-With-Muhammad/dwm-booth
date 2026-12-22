import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export const metadata: Metadata = {
  title: "Where your photos go",
  description: "They stay in your browser. If two of you shoot together, they go straight from one browser to the other. Here is exactly how.",
  alternates: { canonical: "/privacy" },
};

const PARTS = [
  {
    h: "On your own",
    p: ["Your browser opens the camera, puts the photos in the frame and hands you the finished picture. None of it is sent to us. Photos you choose from your phone are read by the page in the same way and go nowhere either."],
  },
  {
    h: "With someone far away",
    p: [
      "Our server does one job: it tells each browser how to reach the other. Then the two browsers connect, and the live video and every photo travel between them, encrypted.",
      "The channel we do run refuses any message bigger than 16 kilobytes, which is too small for one of your photos.",
    ],
  },
  {
    h: "When a direct line isn't possible",
    p: ["Some mobile and office networks don't allow two browsers to connect directly. We don't pass your photos through a server to get around that, so on those networks the two of you won't be able to connect. Moving one of you to home Wi-Fi usually fixes it."],
  },
  {
    h: "What we keep",
    p: [
      "While a shared booth is open: its four-letter code, and which frame, look and caption you picked. That is deleted about half an hour after the last person leaves.",
      "If you sign in: your email address, when you signed in, and whether you've bought the paid frames. You don't need to sign in to take or save photos.",
    ],
  },
  {
    h: "The other side of that",
    p: ["Because we never have your photos, we can't get them back for you. If you close the page without saving, they're gone."],
  },
];

export default function PrivacyPage() {
  return (
    <>
      <header className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Booth, home"><Wordmark /></Link>
        <Link href="/#frames" className="text-[15px] font-semibold hover:underline">Frames</Link>
      </header>
      <main className="mx-auto w-full max-w-[680px] px-4 pb-24 pt-8 sm:px-6">
        <h1 className="text-[clamp(2.25rem,6vw,3.5rem)] font-extrabold leading-[1.02] tracking-[-0.03em]">Your photos stay with you</h1>
        {PARTS.map((s) => (
          <section key={s.h} className="mt-9">
            <h2 className="text-[20px] font-bold">{s.h}</h2>
            {s.p.map((t) => <p key={t} className="mt-2 text-[17px] leading-[1.6] text-grey">{t}</p>)}
          </section>
        ))}
        <p className="mt-10 text-[17px] text-grey">
          The code is public. The part that introduces two browsers is{" "}
          <a className="font-semibold text-ink underline underline-offset-4" href="https://github.com/Deal-With-Muhammad/dwm-booth/blob/main/src/server/booth-do.ts">short enough to read</a>.
        </p>
      </main>
    </>
  );
}
