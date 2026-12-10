/**
 * The Cloudflare Worker for the whole site.
 *
 *   /api/sessions...  -> the session's Durable Object (src/server/booth-do.ts)
 *   /api/ice          -> the servers two browsers use to find each other
 *   /api/auth...      -> sign-in, so Booth Plus follows a person between devices
 *   everything else   -> the Next.js pages, built by OpenNext
 *
 * There is no endpoint that accepts a photograph, because nothing here ever
 * wants one.
 */

// Built by `npm run cf:build`, so it does not exist while type checking.
// @ts-ignore
import handler from "../.open-next/worker.js";
import { BoothRoom, SESSION_PATH, json } from "@/server/booth-do";
import { createAccounts, type Accounts } from "@/server/accounts";
import { D1AccountStore, type D1 } from "@/server/d1-store";
import { type EmailBinding, sendCodeAnyWay } from "./mail";
import { CODE_ALPHABET, CODE_LENGTH } from "@/shared/constants";

export { BoothRoom };

interface Stub {
  fetch(input: string | Request, init?: RequestInit): Promise<Response>;
}

interface Env {
  ROOMS: { idFromName(name: string): unknown; get(id: unknown): Stub };
  /** Per-address limit on creating and joining sessions. */
  LIMITER?: { limit(input: { key: string }): Promise<{ success: boolean }> };
  /** Optional: a Cloudflare Realtime TURN key, so two people can still connect
   *  when both their networks refuse a direct path. See README. */
  TURN_KEY_ID?: string;
  TURN_KEY_API_TOKEN?: string;

  /** Accounts (D1). Shooting a strip never touches this. */
  DB: D1;
  /** Signs sign-in cookies and codes. Any long random string. */
  SESSION_SECRET?: string;
  /** Comma-separated emails that may grant Booth Plus by hand. */
  ADMIN_EMAILS?: string;
  /** Cloudflare Email Service: sends sign-in codes as SMTP_FROM. */
  EMAIL?: EmailBinding;
  /** Used when EMAIL is missing or refuses (its daily quota): a Gmail address and app password. */
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_HOST?: string;
  SMTP_FROM?: string;
  /** Local `wrangler dev` only (.dev.vars): print sign-in codes to the log instead of emailing them. */
  DEV_PRINT_CODES?: string;
}

/**
 * Sign-in, assembled from whatever this deployment actually has. With no
 * SESSION_SECRET there is no way to make a valid cookie, so sign-in simply
 * reports that it is not switched on rather than half working.
 */
function accountsFor(env: Env, url: URL): Accounts {
  const { SMTP_USER: user, SMTP_PASS: pass } = env;
  return createAccounts({
    store: new D1AccountStore(env.DB),
    secret: env.SESSION_SECRET || crypto.randomUUID(),
    adminEmails: (env.ADMIN_EMAILS ?? "").split(","),
    sendCode: !env.SESSION_SECRET
      ? null
      : env.DEV_PRINT_CODES === "1"
        ? async (email, code) => console.log(`Sign-in code for ${email}: ${code}`)
        : env.EMAIL || (user && pass)
          ? (email, code) =>
              sendCodeAnyWay(
                env.EMAIL,
                user && pass ? { user, pass, host: env.SMTP_HOST, from: env.SMTP_FROM } : null,
                env.SMTP_FROM || "me@dealwithmuhammad.com",
                email,
                code,
              )
          : null,
    secure: url.protocol === "https:",
  });
}

const STUN = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];

function newCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

function room(env: Env, code: string): Stub {
  return env.ROOMS.get(env.ROOMS.idFromName(code.toUpperCase()));
}

async function allowed(request: Request, env: Env): Promise<boolean> {
  if (!env.LIMITER) return true;
  const ip = request.headers.get("cf-connecting-ip") ?? "?";
  try {
    return (await env.LIMITER.limit({ key: ip })).success;
  } catch {
    return true;
  }
}

/**
 * STUN alone is enough for most pairs: it only tells each browser what its own
 * public address looks like, and the pictures still go straight across. When a
 * network refuses that, TURN relays the connection instead. A TURN relay
 * forwards packets it cannot read — WebRTC encrypts end to end — so even then
 * the photographs are not legible to anyone in the middle.
 */
async function iceServers(env: Env): Promise<unknown[]> {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return STUN;
  try {
    const res = await fetch(
      `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`,
      {
        method: "POST",
        headers: { authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, "content-type": "application/json" },
        body: JSON.stringify({ ttl: 4 * 60 * 60 }),
      },
    );
    if (!res.ok) return STUN;
    const data = (await res.json()) as { iceServers?: { urls: string | string[] }[] };
    const servers = (data.iceServers ?? []).map((s) => ({
      ...s,
      // Browsers refuse port 53, and waiting for it to time out slows connecting.
      urls: (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u) => !u.includes(":53")),
    }));
    return servers.length ? servers : STUN;
  } catch {
    return STUN;
  }
}

async function api(request: Request, env: Env, url: URL): Promise<Response | null> {
  const path = url.pathname;

  if (path.startsWith("/api/auth/") || path.startsWith("/api/admin/")) {
    if (request.method === "POST" && !(await allowed(request, env))) {
      return json(429, { ok: false, error: "Too many requests. Slow down a little." });
    }
    return accountsFor(env, url).handle(request);
  }

  if (path === "/api/ice") {
    if (!(await allowed(request, env))) return json(429, { ok: false, error: "Too many requests" });
    return json(200, { ok: true, iceServers: await iceServers(env) });
  }

  const isCreate = path === "/api/sessions" || path === "/api/sessions/";
  const m = path.match(SESSION_PATH);
  if (!isCreate && !m) return null;

  // The socket itself is let through: the object decides whether there is room.
  if (m?.[2] === "/ws") return room(env, m[1]!).fetch(request);

  if (!(await allowed(request, env))) {
    return json(429, { ok: false, error: "Too many requests. Slow down a little." });
  }

  if (isCreate) {
    if (request.method !== "POST") return json(405, { ok: false, error: "Method not allowed" });
    // Pick a code and let its object say whether it is already taken.
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = newCode();
      const res = await room(env, code).fetch(`https://booth/api/sessions/${code}/create`, { method: "POST" });
      if (res.status !== 409) return json(res.ok ? 200 : 500, res.ok ? { ok: true, code } : { ok: false, error: "Couldn't open a booth right now. Try again." });
    }
    return json(503, { ok: false, error: "Couldn't open a booth right now. Try again." });
  }

  const [, code, sub] = m!;
  if (sub === "/create") return json(404, { ok: false, error: "Not found" });
  return room(env, code!).fetch(request);
}

export default {
  async fetch(request: Request, env: Env, ctx: unknown): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const res = await api(request, env, url);
      if (res) return res;
    }
    return handler.fetch(request, env, ctx);
  },

  /** Once a day: throw away sign-in codes that have expired (see wrangler.jsonc "triggers"). */
  async scheduled(_event: unknown, env: Env): Promise<void> {
    await new D1AccountStore(env.DB).deleteExpiredCodes(Date.now());
  },
};
