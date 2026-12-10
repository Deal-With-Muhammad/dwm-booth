"use client";

import { useSyncExternalStore } from "react";
import type { PublicAccount } from "@/server/accounts";

/**
 * Who is signed in, if anyone.
 *
 * Nothing about taking photographs goes through here. An account exists so
 * that Booth Plus follows a person from their laptop to their phone, and for
 * nothing else — there is no profile, no history and no saved strips, because
 * we never have the strips.
 */

export interface AccountSnapshot {
  /** null while we are still asking, then the account or false for signed out. */
  user: PublicAccount | null | false;
  /** False when the deployment has no way to send sign-in emails yet. */
  signInReady: boolean;
  /** The sign-in sheet is open. */
  sheetOpen: boolean;
}

const START: AccountSnapshot = { user: null, signInReady: true, sheetOpen: false };

class Account {
  private snap: AccountSnapshot = START;
  private listeners = new Set<() => void>();
  private asked = false;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    // The first component to care triggers the one request we make.
    if (!this.asked) {
      this.asked = true;
      void this.refresh();
    }
    return () => void this.listeners.delete(fn);
  };
  get = () => this.snap;

  private set(patch: Partial<AccountSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const fn of this.listeners) fn();
  }

  async refresh() {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.headers.get("content-type")?.includes("application/json")) {
        // `npm run dev` serves the pages but not the Worker.
        this.set({ user: false, signInReady: false });
        return;
      }
      const body = (await res.json()) as { user: PublicAccount | null; signInReady?: boolean };
      this.set({ user: body.user ?? false, signInReady: body.signInReady !== false });
    } catch {
      this.set({ user: false });
    }
  }

  open = () => this.set({ sheetOpen: true });
  close = () => this.set({ sheetOpen: false });

  /** Asks for a six-digit code by email. */
  async requestCode(email: string): Promise<{ ok: boolean; error?: string }> {
    return this.post("/api/auth/code", { email });
  }

  /** Hands the code back. On success the cookie is set and the account arrives. */
  async verify(email: string, code: string): Promise<{ ok: boolean; error?: string }> {
    const res = await this.post("/api/auth/verify", { email, code });
    if (res.ok) await this.refresh();
    return res;
  }

  async signOut() {
    await this.post("/api/auth/logout", {});
    this.set({ user: false });
  }

  private async post(path: string, body: unknown): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.headers.get("content-type")?.includes("application/json")) {
        return { ok: false, error: "Sign-in isn't available here. Run `npm run cf:preview` for the Worker." };
      }
      return (await res.json()) as { ok: boolean; error?: string };
    } catch {
      return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
    }
  }
}

export const account = new Account();

export function useAccount(): AccountSnapshot {
  return useSyncExternalStore(account.subscribe, account.get, () => START);
}

/** True once we know the person has paid. Unknown counts as not paid. */
export function hasPlus(snap: AccountSnapshot): boolean {
  return snap.user !== null && snap.user !== false && snap.user.plus;
}
