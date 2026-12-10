"use client";

import { useEffect, useState } from "react";
import { Button, InputOTP, Modal, toast } from "@heroui/react";
import { account, useAccount } from "@/client/account";
import { Star } from "./marks";

/**
 * Signing in, in two steps: an email address, then the six digits we send to
 * it. There is no password to choose, forget or leak.
 */
export function SignInSheet() {
  const { sheetOpen, signInReady } = useAccount();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sheetOpen) {
      setStep("email");
      setCode("");
      setError(null);
    }
  }, [sheetOpen]);

  const sendCode = async () => {
    setBusy(true);
    setError(null);
    const res = await account.requestCode(email.trim());
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Couldn't send the code.");
      return;
    }
    setStep("code");
  };

  const verify = async (value: string) => {
    setBusy(true);
    setError(null);
    const res = await account.verify(email.trim(), value);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "That didn't work.");
      setCode("");
      return;
    }
    account.close();
    toast.success("You're signed in");
  };

  return (
    <Modal.Backdrop isOpen={sheetOpen} onOpenChange={(open) => (open ? undefined : account.close())} variant="blur">
      <Modal.Container placement="center" size="sm">
        <Modal.Dialog aria-label="Sign in to Booth" className="card-print">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="display flex items-center gap-2 text-xl">
              <Star className="text-pink" size={16} />
              {step === "email" ? "Sign in" : "Check your email"}
            </Modal.Heading>
          </Modal.Header>

          <Modal.Body>
            {!signInReady ? (
              <p className="text-sm text-ink-soft">
                Sign-in isn't switched on here yet. The booth itself works without it — nothing you shoot
                needs an account.
              </p>
            ) : step === "email" ? (
              <>
                <p className="text-sm text-ink-soft">
                  Only so Booth Plus follows you between your phone and your laptop. No password, and
                  shooting never needs an account.
                </p>
                <form
                  className="mt-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (email.trim()) void sendCode();
                  }}
                >
                  <label className="label mb-1 block" htmlFor="signin-email">
                    Email
                  </label>
                  <input
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full border-2 border-ink/25 bg-sheet px-3 py-2.5 text-sm outline-none focus:border-ink"
                  />
                  <Button
                    type="submit"
                    className="btn-print mt-4 w-full bg-ink text-paper hover:bg-pink"
                    isDisabled={busy || !email.trim()}
                  >
                    {busy ? "Sending…" : "Send me a code"}
                  </Button>
                </form>
              </>
            ) : (
              <>
                <p className="text-sm text-ink-soft">
                  We sent six digits to <span className="font-mono text-ink">{email.trim()}</span>. They work
                  for ten minutes.
                </p>
                <div className="mt-4 flex justify-center">
                  <InputOTP
                    maxLength={6}
                    value={code}
                    autoFocus
                    onChange={(v: string) => {
                      setCode(v);
                      if (v.length === 6) void verify(v);
                    }}
                  >
                    <InputOTP.Group>
                      {[0, 1, 2, 3, 4, 5].map((i) => (
                        <InputOTP.Slot
                          key={i}
                          index={i}
                          className="size-11 rounded-none border-2 border-ink/25 bg-sheet font-display text-xl"
                        />
                      ))}
                    </InputOTP.Group>
                  </InputOTP>
                </div>
                <Button
                  variant="ghost"
                  className="mt-4 w-full text-ink-soft"
                  isDisabled={busy}
                  onPress={() => {
                    setStep("email");
                    setCode("");
                    setError(null);
                  }}
                >
                  Use a different email
                </Button>
              </>
            )}

            {error && <p className="mt-3 font-mono text-[11px] text-pink">{error}</p>}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

/** The sign-in / sign-out control in the header. */
export function AccountButton() {
  const snap = useAccount();
  const user = snap.user;

  if (user === null) return <span className="label">…</span>;

  if (!user) {
    return (
      <button type="button" onClick={account.open} className="label hover:text-ink">
        Sign in
      </button>
    );
  }

  return (
    <span className="flex items-center gap-2">
      {user.plus && (
        <span className="flex items-center gap-1 border-2 border-ink bg-ink px-1.5 py-0.5">
          <Star className="text-pink" size={9} />
          <span className="font-mono text-[9px] uppercase tracking-wider text-paper">Plus</span>
        </span>
      )}
      <button type="button" onClick={() => void account.signOut()} className="label hover:text-ink">
        Sign out
      </button>
    </span>
  );
}
