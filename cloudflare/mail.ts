// Sends the sign-in code by email from the same address as the other DWM sites: through
// Cloudflare Email Service (the `EMAIL` binding in wrangler.jsonc) first. That service gives a
// new account a small daily quota (200 emails, shared by every DWM site), and on a busy day it
// runs out, so a refused email goes out through Gmail (SMTP_USER / SMTP_PASS) instead when the
// Worker has those secrets.

import { connect } from "node:tls";

const b64 = (text: string) => Buffer.from(text).toString("base64");

const page = (code: string) => `<div style="font-family:Helvetica,Arial,sans-serif;max-width:440px;margin:0 auto;padding:32px 24px;background:#f1ede2;color:#121110">
  <p style="font-size:15px;font-weight:bold;margin:0">Booth</p>
  <h1 style="font-size:26px;margin:12px 0 8px">Your sign-in code</h1>
  <p style="font-size:15px;line-height:1.5;margin:0 0 20px">Type this code into the booth. It works for 10 minutes.</p>
  <p style="font-family:monospace;font-size:34px;font-weight:bold;letter-spacing:.35em;background:#121110;color:#f1ede2;text-align:center;padding:16px;border:2px solid #121110;border-radius:2px;margin:0 0 20px">${code}</p>
  <p style="font-size:12px;color:#6c675e;margin:0">Didn't ask for this? You can ignore this email.</p>
</div>`;

export type EmailBinding = {
  send(message: { from: { email: string; name: string }; to: string; subject: string; text: string; html: string }): Promise<{ messageId: string }>;
};

const codeText = (code: string) => `Your Booth sign-in code is ${code}. It works for 10 minutes.\n\nDidn't ask for this? You can ignore this email.`;

/** The sign-in code through Cloudflare Email Service. */
export async function sendCodeWithBinding(binding: EmailBinding, from: string, to: string, code: string) {
  await binding.send({
    from: { email: from, name: "Booth" },
    to,
    subject: `Your Booth sign-in code: ${code}`,
    text: codeText(code),
    html: page(code),
  });
}

/** Cloudflare's "no more today" and Gmail's "550 5.4.5 Daily user sending limit exceeded". */
export const isMailLimit = (e: unknown) => /LIMIT|QUOTA|5\.4\.5|too many/i.test(`${(e as { code?: string })?.code ?? ""} ${e instanceof Error ? e.message : String(e)}`);

/** After Cloudflare refuses for its quota, skip it for a while instead of asking on every email. */
let cloudflareFullUntil = 0;

/**
 * The sign-in code through whichever service will take it: Cloudflare first, Gmail when
 * Cloudflare refuses. Either may be missing; with neither there is no sign-in at all.
 */
export async function sendCodeAnyWay(binding: EmailBinding | undefined, smtpCfg: { user: string; pass: string; host?: string; from?: string } | null, from: string, to: string, code: string) {
  let refused: unknown = null;
  if (binding && (Date.now() >= cloudflareFullUntil || !smtpCfg)) {
    try {
      return await sendCodeWithBinding(binding, from, to, code);
    } catch (e) {
      refused = e;
      if (isMailLimit(e)) cloudflareFullUntil = Date.now() + 10 * 60_000;
      console.error("Cloudflare email refused", (e as { code?: string })?.code ?? "", e);
      if (!smtpCfg) throw e;
    }
  }
  if (!smtpCfg) throw refused ?? new Error("No email service is set up");
  try {
    await sendCodeEmail(smtpCfg, to, code);
  } catch (e) {
    console.error("Gmail email refused", e);
    throw e;
  }
}

export async function sendCodeEmail(cfg: { user: string; pass: string; host?: string; from?: string }, to: string, code: string) {
  const host = cfg.host || "smtp.gmail.com";
  const from = cfg.from || cfg.user;
  const boundary = crypto.randomUUID().replace(/-/g, "");
  const text = codeText(code);
  const part = (type: string, body: string) =>
    `--${boundary}\r\nContent-Type: ${type}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(body).replace(/.{76}/g, "$&\r\n")}\r\n`;
  const message = [
    `From: Booth <${from}>`,
    `To: ${to}`,
    `Subject: Your Booth sign-in code: ${code}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${boundary}@dealwithmuhammad.com>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    part("text/plain", text) + part("text/html", page(code)) + `--${boundary}--`,
    ".",
  ].join("\r\n");
  await smtp(host, [
    ["EHLO dealwithmuhammad.com", 250],
    [`AUTH PLAIN ${b64(`\0${cfg.user}\0${cfg.pass}`)}`, 235],
    [`MAIL FROM:<${cfg.user}>`, 250],
    [`RCPT TO:<${to}>`, 250],
    ["DATA", 354],
    [message, 250],
    ["QUIT", 221],
  ]);
}

/** A short SMTP conversation over TLS: each line sent must get the expected reply code. */
function smtp(host: string, steps: [line: string, expect: number][]) {
  return new Promise<void>((resolve, reject) => {
    const socket = connect({ host, port: 465, servername: host });
    const timer = setTimeout(() => done(new Error("SMTP timed out")), 15_000);
    let buffer = "";
    let step = -1; // Waiting for the server's greeting.
    function done(e?: Error) {
      clearTimeout(timer);
      socket.destroy();
      if (e) reject(e);
      else resolve();
    }
    socket.on("error", done);
    socket.on("data", (chunk: Buffer) => {
      buffer += chunk.toString();
      // A reply is complete at a line like "250 OK" (not "250-more to come").
      const last = buffer.split("\r\n").findLast((l) => /^\d{3} /.test(l));
      if (!last) return;
      buffer = "";
      const expected = step < 0 ? 220 : steps[step]![1];
      if (Number(last.slice(0, 3)) !== expected) return done(new Error(`SMTP step ${step} got: ${last.slice(0, 120)}`));
      step++;
      if (step === steps.length) return done();
      socket.write(`${steps[step]![0]}\r\n`);
    });
  });
}
