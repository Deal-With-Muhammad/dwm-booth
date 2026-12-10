// Accounts: sign in with a six-digit code sent by email. No passwords.
//
// Shooting a strip never needs an account. One exists for a single reason:
// Booth Plus — the paid designs and filters — has to follow a person between
// their phone and their laptop, and a flag in one browser cannot do that.
//
// This file knows nothing about Node or Cloudflare. A host plugs in a store
// and a way to send email; everything else speaks the web Request/Response API.

import { z } from "zod";

export interface AccountUser {
  id: string;
  email: string;
  createdAt: number;
  lastSignInAt: number | null;
  /** Booth Plus: every design, every filter, downloads without the watermark. */
  plus: boolean;
  plusSince: number | null;
}

export interface LoginCode {
  hash: string;
  tries: number;
  expiresAt: number;
  sentAt: number;
}

export interface AccountStore {
  userById(id: string): Promise<AccountUser | null>;
  userByEmail(email: string): Promise<AccountUser | null>;
  /** Creates the account the first time. `signedIn` also stamps lastSignInAt. */
  ensureUser(email: string, now: number, signedIn: boolean): Promise<AccountUser>;
  setPlus(id: string, plus: boolean, now: number): Promise<void>;
  listUsers(): Promise<AccountUser[]>;
  getCode(email: string): Promise<LoginCode | null>;
  putCode(email: string, code: LoginCode): Promise<void>;
  bumpCodeTries(email: string): Promise<void>;
  deleteCode(email: string): Promise<void>;
  /** Removes sign-in codes that can no longer be used. */
  deleteExpiredCodes(now: number): Promise<void>;
}

/** What the browser is told about whoever is signed in. */
export interface PublicAccount {
  email: string;
  plus: boolean;
  admin: boolean;
}

export interface AccountsConfig {
  store: AccountStore;
  /** Signs session cookies and sign-in codes. */
  secret: string;
  adminEmails: string[];
  /** null when email isn't set up yet: sign-in then says so instead of failing oddly. */
  sendCode: ((email: string, code: string) => Promise<void>) | null;
  /** Cookies are marked Secure (off for http://localhost). */
  secure: boolean;
  now?: () => number;
}

const COOKIE = "booth_session";
const SESSION_DAYS = 90;
const CODE_MINUTES = 10;
const CODE_TRIES = 5;
const RESEND_SECONDS = 30;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email address");

const bodies = {
  code: z.object({ email }),
  verify: z.object({ email, code: z.string().trim().regex(/^\d{6}$/, "The code is 6 digits") }),
  grant: z.object({ email, plus: z.boolean() }),
};

// ---------- small crypto helpers (Web Crypto: same in Node and Workers) ----------

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

async function hmac(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

/** Compares without leaking, through timing, how much of the value matched. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function sixDigits(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(n[0]! % 1_000_000).padStart(6, "0");
}

export function newUserId(): string {
  return crypto.randomUUID();
}

// ---------- the service ----------

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

const fail = (status: number, error: string, code?: string) => json(status, { ok: false, error, code });

export function createAccounts(cfg: AccountsConfig) {
  const now = cfg.now ?? (() => Date.now());
  const admins = cfg.adminEmails.map((e) => e.trim().toLowerCase()).filter(Boolean);
  const isAdmin = (u: AccountUser | null) => !!u && admins.includes(u.email);

  const publicAccount = (u: AccountUser): PublicAccount => ({
    email: u.email,
    plus: u.plus,
    admin: isAdmin(u),
  });

  function cookie(value: string, maxAge: number): string {
    return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${cfg.secure ? "; Secure" : ""}`;
  }

  async function sessionFor(user: AccountUser): Promise<string> {
    const exp = now() + SESSION_DAYS * 86_400_000;
    const body = `${user.id}.${exp}`;
    return cookie(`${body}.${await hmac(cfg.secret, `session:${body}`)}`, SESSION_DAYS * 86_400);
  }

  /** The signed-in person for a request's Cookie header, or null. */
  async function userFromCookie(header: string | null | undefined): Promise<AccountUser | null> {
    const raw = (header ?? "")
      .split(";")
      .map((p) => p.trim())
      .find((p) => p.startsWith(`${COOKIE}=`))
      ?.slice(COOKIE.length + 1);
    if (!raw) return null;
    const [id, exp, sig] = raw.split(".");
    if (!id || !exp || !sig || Number(exp) < now()) return null;
    if (!same(sig, await hmac(cfg.secret, `session:${id}.${exp}`))) return null;
    return cfg.store.userById(id);
  }

  async function readBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S> | Response> {
    let data: unknown;
    try {
      const text = await request.text();
      if (text.length > 4096) return fail(400, "Request too large");
      data = text ? JSON.parse(text) : {};
    } catch {
      return fail(400, "Invalid request");
    }
    const parsed = schema.safeParse(data);
    return parsed.success ? parsed.data : fail(400, parsed.error.issues[0]?.message ?? "Invalid request", "INVALID");
  }

  /** Refuses cross-site posts. The cookie is SameSite=Lax; this is the belt to those braces. */
  function sameOrigin(request: Request): boolean {
    const origin = request.headers.get("origin");
    if (!origin) return true;
    try {
      return new URL(origin).host === (request.headers.get("host") ?? new URL(request.url).host);
    } catch {
      return false;
    }
  }

  /** Handles /api/auth/* and /api/admin/*. Returns null for any other path. */
  async function handle(request: Request): Promise<Response | null> {
    const path = new URL(request.url).pathname.replace(/\/$/, "");
    if (!path.startsWith("/api/auth/") && !path.startsWith("/api/admin/")) return null;
    const post = request.method === "POST";
    if (post && !sameOrigin(request)) return fail(403, "Forbidden");
    const me = () => userFromCookie(request.headers.get("cookie"));

    try {
      switch (path) {
        case "/api/auth/me": {
          const user = await me();
          return json(200, { ok: true, user: user ? publicAccount(user) : null, signInReady: cfg.sendCode !== null });
        }

        case "/api/auth/code": {
          if (!post) return fail(405, "Method not allowed");
          const body = await readBody(request, bodies.code);
          if (body instanceof Response) return body;
          if (!cfg.sendCode) return fail(503, "Sign-in isn't switched on yet. Check back soon.", "NOT_READY");
          const waiting = await cfg.store.getCode(body.email);
          if (waiting && now() - waiting.sentAt < RESEND_SECONDS * 1000) {
            return fail(429, "A code was just sent. Give it a moment to arrive.", "TOO_SOON");
          }
          await cfg.store.deleteExpiredCodes(now());
          const code = sixDigits();
          await cfg.store.putCode(body.email, {
            hash: await hmac(cfg.secret, `code:${body.email}:${code}`),
            tries: 0,
            expiresAt: now() + CODE_MINUTES * 60_000,
            sentAt: now(),
          });
          try {
            await cfg.sendCode(body.email, code);
          } catch (e) {
            console.error("[accounts] email failed", e);
            await cfg.store.deleteCode(body.email);
            const full = /LIMIT|QUOTA|5\.4\.5/i.test(
              `${(e as { code?: string })?.code ?? ""} ${e instanceof Error ? e.message : String(e)}`,
            );
            if (full) {
              return fail(
                503,
                "We've run out of sign-in emails for today. Try again in a few hours — the booth itself works without signing in.",
                "MAIL",
              );
            }
            return fail(502, "Couldn't send the email. Try again in a minute.", "MAIL");
          }
          return json(200, { ok: true });
        }

        case "/api/auth/verify": {
          if (!post) return fail(405, "Method not allowed");
          const body = await readBody(request, bodies.verify);
          if (body instanceof Response) return body;
          const waiting = await cfg.store.getCode(body.email);
          if (!waiting || waiting.expiresAt <= now() || waiting.tries >= CODE_TRIES) {
            return fail(400, "That code has expired. Ask for a new one.", "EXPIRED");
          }
          if (!same(waiting.hash, await hmac(cfg.secret, `code:${body.email}:${body.code}`))) {
            await cfg.store.bumpCodeTries(body.email);
            return fail(400, "That's not the code we sent. Check it and try again.", "WRONG_CODE");
          }
          await cfg.store.deleteCode(body.email);
          const user = await cfg.store.ensureUser(body.email, now(), true);
          return json(200, { ok: true, user: publicAccount(user) }, { "set-cookie": await sessionFor(user) });
        }

        case "/api/auth/logout":
          if (!post) return fail(405, "Method not allowed");
          return json(200, { ok: true }, { "set-cookie": cookie("", 0) });

        // Booth Plus by hand, for the owner. This is where a payment webhook
        // will eventually call in; until then it is the only way to grant it,
        // and it is reachable by nobody else.
        case "/api/admin/plus": {
          const user = await me();
          if (!user) return fail(401, "Sign in first", "SIGNED_OUT");
          if (!isAdmin(user)) return fail(403, "This page is for the site owner", "NOT_ADMIN");
          if (post) {
            const body = await readBody(request, bodies.grant);
            if (body instanceof Response) return body;
            // Works for people who have not signed in yet: the account waits for them.
            const target = await cfg.store.ensureUser(body.email, now(), false);
            await cfg.store.setPlus(target.id, body.plus, now());
          }
          return json(200, { ok: true, users: await cfg.store.listUsers() });
        }

        default:
          return fail(404, "Not found");
      }
    } catch (e) {
      console.error("[accounts]", e);
      return fail(500, "Something went wrong. Please try again.", "INTERNAL");
    }
  }

  return {
    handle,
    userFromCookie,
    /** Housekeeping, run once a day on Cloudflare. */
    cleanUp: () => cfg.store.deleteExpiredCodes(now()),
  };
}

export type Accounts = ReturnType<typeof createAccounts>;
