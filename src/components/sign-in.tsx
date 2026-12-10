"use client";

import { useEffect, useState } from "react";
import { Button, InputOTP, Modal, toast } from "@heroui/react";
import { account, useAccount } from "@/client/account";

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
        <Modal.Dialog aria-label="Sign in to Booth" className="panel">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="h-section">
              {step === "email" ? "Sign in" : "Check your email"}
            </Modal.Heading>
          </Modal.Header>

          <Modal.Body>
            {!signInReady ? (
              <p className="text-[15px] text-ink-2">
                Sign-in isn't switched on here yet. The booth itself works without it — nothing you shoot
                needs an account.
              </p>
            ) : step === "email" ? (
              <>
                <p className="text-[15px] text-ink-2">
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
                  <label className="mb-1.5 block text-[13px] text-ink-2" htmlFor="signin-email">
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
                    className="w-full rounded-[2px] border border-[var(--hairline)] bg-cabin px-3 py-2.5 text-[15px] outline-none focus:border-[color-mix(in_oklab,var(--ink)_35%,transparent)]"
                  />
                  <Button
                    type="submit"
                    className="btn mt-4 w-full"
                    isDisabled={busy || !email.trim()}
                  >
                    {busy ? "Sending…" : "Send me a code"}
                  </Button>
                </form>
              </>
            ) : (
              <>
                <p className="text-[15px] text-ink-2">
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
                          className="size-11 rounded-[2px] border border-[var(--hairline)] bg-cabin text-[18px]"
                        />
                      ))}
                    </InputOTP.Group>
                  </InputOTP>
                </div>
                <Button
                  variant="ghost"
                  className="mt-4 w-full text-ink-2"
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

            {error && <p className="meta mt-3 text-m">{error}</p>}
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

  if (user === null) return <span className="nav-link">·</span>;

  if (!user) {
    return (
      <button type="button" onClick={account.open} className="nav-link">
        Sign in
      </button>
    );
  }

  return (
    <span className="flex items-center gap-2">
      {user.plus && (
        <span className="rounded-[2px] px-1.5 py-0.5 text-[12px] font-semibold text-y" style={{ background: "color-mix(in oklab, var(--y) 14%, transparent)" }}>
          Plus
        </span>
      )}
      <button type="button" onClick={() => void account.signOut()} className="nav-link">
        Sign out
      </button>
    </span>
  );
}
