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
        <Modal.Dialog aria-label="Sign in to Booth" className="sheet">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading className="text-[22px] font-extrabold">
              {step === "email" ? "Sign in" : "Check your email"}
            </Modal.Heading>
          </Modal.Header>

          <Modal.Body>
            {!signInReady ? (
              <p className="text-[15px] text-grey">
                Sign-in isn't switched on here yet. You don't need it to take or save photos.
              </p>
            ) : step === "email" ? (
              <>
                <p className="text-[15px] text-grey">
                  Only so the paid frames follow you between your phone and your laptop. No password, and
                  shooting never needs an account.
                </p>
                <form
                  className="mt-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (email.trim()) void sendCode();
                  }}
                >
                  <label className="mb-1.5 block text-[13px] text-grey" htmlFor="signin-email">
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
                    className="h-12 w-full border border-[#b9b9b9] px-3 text-[16px] outline-none focus:border-ink"
                  />
                  <Button
                    type="submit"
                    className="btn-red mt-4 w-full"
                    isDisabled={busy || !email.trim()}
                  >
                    {busy ? "Sending…" : "Send me a code"}
                  </Button>
                </form>
              </>
            ) : (
              <>
                <p className="text-[15px] text-grey">
                  We sent six digits to <span className="font-semibold text-ink">{email.trim()}</span>. They work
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
                          className="size-11 border border-[#b9b9b9] text-[18px] font-bold"
                        />
                      ))}
                    </InputOTP.Group>
                  </InputOTP>
                </div>
                <Button
                  variant="ghost"
                  className="mt-4 w-full text-grey"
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

            {error && <p className="mt-3 text-[14px] text-[#b81f27]">{error}</p>}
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

  if (user === null) return <span className="font-semibold hover:underline">·</span>;

  if (!user) {
    return (
      <button type="button" onClick={account.open} className="font-semibold hover:underline">
        Sign in
      </button>
    );
  }

  return (
    <span className="flex items-center gap-2">
      {user.plus && (
        <span className="text-[14px] font-semibold text-curtain">
          All frames
        </span>
      )}
      <button type="button" onClick={() => void account.signOut()} className="font-semibold hover:underline">
        Sign out
      </button>
    </span>
  );
}
