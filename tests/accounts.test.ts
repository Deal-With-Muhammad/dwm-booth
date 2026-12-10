import { beforeEach, describe, expect, it } from "vitest";
import { createAccounts } from "@/server/accounts";
import { MemoryAccountStore } from "@/server/d1-store";

const ORIGIN = "https://booth.example";

function setup(opts: { sendCode?: ((email: string, code: string) => Promise<void>) | null } = {}) {
  const store = new MemoryAccountStore();
  const sent: { email: string; code: string }[] = [];
  let clock = 1_700_000_000_000;

  const accounts = createAccounts({
    store,
    secret: "a-long-enough-test-secret",
    adminEmails: ["owner@booth.example"],
    sendCode:
      opts.sendCode === undefined
        ? async (email, code) => void sent.push({ email, code })
        : opts.sendCode,
    secure: true,
    now: () => clock,
  });

  const post = (path: string, body: unknown, cookie?: string) =>
    accounts.handle(
      new Request(`${ORIGIN}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
        body: JSON.stringify(body),
      }),
    );

  const get = (path: string, cookie?: string) =>
    accounts.handle(new Request(`${ORIGIN}${path}`, { headers: cookie ? { cookie } : {} }));

  /** The whole sign-in dance, returning the session cookie. */
  async function signIn(email: string): Promise<string> {
    await post("/api/auth/code", { email });
    const code = sent.at(-1)!.code;
    const res = (await post("/api/auth/verify", { email, code }))!;
    const header = res.headers.get("set-cookie")!;
    return header.split(";")[0]!;
  }

  return { accounts, store, sent, post, get, signIn, tick: (ms: number) => (clock += ms) };
}

describe("signing in", () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it("leaves other paths alone", async () => {
    expect(await ctx.get("/api/sessions/ABCD/peek")).toBeNull();
  });

  it("says nobody is signed in to begin with", async () => {
    const body = await (await ctx.get("/api/auth/me"))!.json();
    expect(body).toMatchObject({ ok: true, user: null, signInReady: true });
  });

  it("emails a six-digit code and takes it back", async () => {
    const res = (await ctx.post("/api/auth/code", { email: "ada@booth.example" }))!;
    expect(res.status).toBe(200);
    expect(ctx.sent).toHaveLength(1);
    expect(ctx.sent[0]!.code).toMatch(/^\d{6}$/);

    const verify = (await ctx.post("/api/auth/verify", { email: "ada@booth.example", code: ctx.sent[0]!.code }))!;
    expect(verify.status).toBe(200);
    expect(verify.headers.get("set-cookie")).toContain("booth_session=");
    expect(verify.headers.get("set-cookie")).toContain("HttpOnly");
    expect(verify.headers.get("set-cookie")).toContain("Secure");
  });

  it("keeps the person signed in on the next request", async () => {
    const cookie = await ctx.signIn("ada@booth.example");
    const body = await (await ctx.get("/api/auth/me", cookie))!.json();
    expect(body.user).toMatchObject({ email: "ada@booth.example", plus: false, admin: false });
  });

  it("stores no code once it has been used", async () => {
    await ctx.signIn("ada@booth.example");
    expect(await ctx.store.getCode("ada@booth.example")).toBeNull();
  });

  it("never stores the code itself, only a hash of it", async () => {
    await ctx.post("/api/auth/code", { email: "ada@booth.example" });
    const stored = await ctx.store.getCode("ada@booth.example");
    expect(stored!.hash).not.toContain(ctx.sent[0]!.code);
    expect(stored!.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses the wrong code and counts the attempt", async () => {
    await ctx.post("/api/auth/code", { email: "ada@booth.example" });
    const wrong = ctx.sent[0]!.code === "000000" ? "111111" : "000000";
    const res = (await ctx.post("/api/auth/verify", { email: "ada@booth.example", code: wrong }))!;
    expect(res.status).toBe(400);
    expect((await ctx.store.getCode("ada@booth.example"))!.tries).toBe(1);
  });

  it("gives up after five wrong guesses", async () => {
    await ctx.post("/api/auth/code", { email: "ada@booth.example" });
    const right = ctx.sent[0]!.code;
    const wrong = right === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) await ctx.post("/api/auth/verify", { email: "ada@booth.example", code: wrong });
    // Even the correct code is no good now.
    const res = (await ctx.post("/api/auth/verify", { email: "ada@booth.example", code: right }))!;
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("EXPIRED");
  });

  it("expires a code after ten minutes", async () => {
    await ctx.post("/api/auth/code", { email: "ada@booth.example" });
    ctx.tick(11 * 60_000);
    const res = (await ctx.post("/api/auth/verify", { email: "ada@booth.example", code: ctx.sent[0]!.code }))!;
    expect((await res.json()).code).toBe("EXPIRED");
  });

  it("will not send a second code straight away", async () => {
    await ctx.post("/api/auth/code", { email: "ada@booth.example" });
    const again = (await ctx.post("/api/auth/code", { email: "ada@booth.example" }))!;
    expect(again.status).toBe(429);
    ctx.tick(31_000);
    expect((await ctx.post("/api/auth/code", { email: "ada@booth.example" }))!.status).toBe(200);
  });

  it("turns away a nonsense email before sending anything", async () => {
    const res = (await ctx.post("/api/auth/code", { email: "not-an-email" }))!;
    expect(res.status).toBe(400);
    expect(ctx.sent).toHaveLength(0);
  });

  it("ignores a tampered cookie", async () => {
    const cookie = await ctx.signIn("ada@booth.example");
    const tampered = cookie.replace(/.$/, (c) => (c === "a" ? "b" : "a"));
    const body = await (await ctx.get("/api/auth/me", tampered))!.json();
    expect(body.user).toBeNull();
  });

  it("signs out", async () => {
    const cookie = await ctx.signIn("ada@booth.example");
    const res = (await ctx.post("/api/auth/logout", {}, cookie))!;
    expect(res.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("says so plainly when email is not set up", async () => {
    const quiet = setup({ sendCode: null });
    const me = await (await quiet.get("/api/auth/me"))!.json();
    expect(me.signInReady).toBe(false);
    const res = (await quiet.post("/api/auth/code", { email: "ada@booth.example" }))!;
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("NOT_READY");
  });
});

describe("Booth Plus", () => {
  it("is off for a new account", async () => {
    const ctx = setup();
    const cookie = await ctx.signIn("ada@booth.example");
    const body = await (await ctx.get("/api/auth/me", cookie))!.json();
    expect(body.user.plus).toBe(false);
  });

  it("can only be granted by the owner", async () => {
    const ctx = setup();
    const ada = await ctx.signIn("ada@booth.example");
    const refused = (await ctx.post("/api/admin/plus", { email: "ada@booth.example", plus: true }, ada))!;
    expect(refused.status).toBe(403);

    const owner = await ctx.signIn("owner@booth.example");
    const allowed = (await ctx.post("/api/admin/plus", { email: "ada@booth.example", plus: true }, owner))!;
    expect(allowed.status).toBe(200);

    const body = await (await ctx.get("/api/auth/me", ada))!.json();
    expect(body.user.plus).toBe(true);
  });

  it("cannot be granted by a stranger with no cookie at all", async () => {
    const ctx = setup();
    const res = (await ctx.post("/api/admin/plus", { email: "ada@booth.example", plus: true }))!;
    expect(res.status).toBe(401);
  });

  it("can be given to someone who has never signed in, and waits for them", async () => {
    const ctx = setup();
    const owner = await ctx.signIn("owner@booth.example");
    await ctx.post("/api/admin/plus", { email: "later@booth.example", plus: true }, owner);
    const cookie = await ctx.signIn("later@booth.example");
    const body = await (await ctx.get("/api/auth/me", cookie))!.json();
    expect(body.user.plus).toBe(true);
  });

  it("can be taken away again", async () => {
    const ctx = setup();
    const owner = await ctx.signIn("owner@booth.example");
    const ada = await ctx.signIn("ada@booth.example");
    await ctx.post("/api/admin/plus", { email: "ada@booth.example", plus: true }, owner);
    await ctx.post("/api/admin/plus", { email: "ada@booth.example", plus: false }, owner);
    const body = await (await ctx.get("/api/auth/me", ada))!.json();
    expect(body.user.plus).toBe(false);
  });
});

describe("cross-site posts", () => {
  it("are refused", async () => {
    const { accounts } = setup();
    const res = (await accounts.handle(
      new Request(`${ORIGIN}/api/auth/code`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://somewhere-else.example", host: "booth.example" },
        body: JSON.stringify({ email: "ada@booth.example" }),
      }),
    ))!;
    expect(res.status).toBe(403);
  });
});
