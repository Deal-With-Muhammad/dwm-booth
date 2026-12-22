/**
 * One Durable Object per session code.
 *
 * Its whole job is introductions. Two browsers that want to shoot together
 * need to learn each other's network addresses, agree which design they are
 * printing on, and start their countdowns at the same instant. That is all
 * that passes through here.
 *
 * Photographs do not. They travel browser to browser over the direct
 * connection this object helps set up. To keep that true by construction and
 * not merely by good intentions, every message is capped at MAX_MESSAGE
 * bytes: far more than an offer or an ICE candidate ever needs, far less than
 * any photograph. A client that tried to push a picture through here would be
 * disconnected, not quietly obliged.
 */

import { TIMING } from "@/shared/constants";

const MAX_MESSAGE = 16 * 1024;
/** Two people per booth. A third would not fit in the frame anyway. */
const MAX_PEERS = 2;

export const SESSION_PATH = /^\/api\/sessions\/([A-Za-z]{4})(\/ws|\/create|\/peek)?\/?$/;

// ---------- the few Workers types this file needs ----------

interface CfSocket {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}

interface DurableStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  deleteAll(): Promise<void>;
  setAlarm(at: number): Promise<void>;
}

export interface DurableState {
  storage: DurableStorage;
  acceptWebSocket(ws: CfSocket, tags?: string[]): void;
  getWebSockets(tag?: string): CfSocket[];
}

declare const WebSocketPair: new () => { 0: CfSocket; 1: CfSocket };

interface Attachment {
  id: string;
  /** The first person in runs the booth: they pick the design and press go. */
  host: boolean;
  /** What they called themselves. Shown to the other person, stored nowhere. */
  name: string;
}

/** What the two sides have agreed on. Opinions about paper, not data about people. */
export interface SessionSettings {
  frame: string;
  look: string;
  /** Plain strips only: the paper's colour and the line printed on it. */
  paper: string;
  caption: string;
}

const DEFAULT_SETTINGS: SessionSettings = { frame: "neighbours", look: "natural", paper: "#ffffff", caption: "" };

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

function randomId(): string {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

export class BoothRoom {
  constructor(private state: DurableState) {}

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const m = url.pathname.match(SESSION_PATH);
    const sub = m?.[2];

    if (sub === "/create") {
      const existing = await this.state.storage.get<number>("born");
      if (existing) return json(409, { ok: false, error: "That code is taken" });
      await this.state.storage.put("born", Date.now());
      await this.state.storage.put("settings", DEFAULT_SETTINGS);
      await this.state.storage.setAlarm(Date.now() + TIMING.roomIdleMs);
      return json(200, { ok: true });
    }

    if (sub === "/peek") {
      const born = await this.state.storage.get<number>("born");
      if (!born) return json(404, { ok: false, error: "That session has finished, or the code is wrong." });
      return json(200, { ok: true, people: this.sockets().length, full: this.sockets().length >= MAX_PEERS });
    }

    if (sub === "/ws") {
      if (request.headers.get("upgrade") !== "websocket") {
        return json(426, { ok: false, error: "Expected a websocket" });
      }
      const born = await this.state.storage.get<number>("born");
      if (!born) return json(404, { ok: false, error: "That session has finished, or the code is wrong." });
      if (this.sockets().length >= MAX_PEERS) {
        return json(409, { ok: false, error: "This booth already has two people in it." });
      }

      const host = this.sockets().length === 0;
      // Empty until there are accounts to take a name from.
      const name = (url.searchParams.get("name") ?? "").slice(0, 24);
      const me: Attachment = { id: randomId(), host, name };

      const pair = new WebSocketPair();
      const [client, server] = [pair[0], pair[1]];
      this.state.acceptWebSocket(server);
      server.serializeAttachment(me);

      const settings = (await this.state.storage.get<SessionSettings>("settings")) ?? DEFAULT_SETTINGS;
      const others = this.peers().filter((p) => p.id !== me.id);
      server.send(JSON.stringify({ t: "welcome", you: me, peers: others, settings }));
      this.broadcast({ t: "peer-join", peer: me }, me.id);
      await this.state.storage.setAlarm(Date.now() + TIMING.roomIdleMs);

      return new Response(null, { status: 101, webSocket: client } as ResponseInit & { webSocket: unknown });
    }

    return json(404, { ok: false, error: "Not found" });
  }

  async webSocketMessage(ws: CfSocket, raw: string | ArrayBuffer) {
    // Pictures are not welcome here, and cannot be smuggled through.
    const size = typeof raw === "string" ? raw.length : raw.byteLength;
    if (size > MAX_MESSAGE) {
      ws.send(JSON.stringify({ t: "error", message: "That message was too large for the signalling channel." }));
      ws.close(1009, "message too large");
      return;
    }
    if (typeof raw !== "string") {
      ws.close(1003, "text only");
      return;
    }

    const me = ws.deserializeAttachment() as Attachment | null;
    if (!me) return;

    let msg: { t?: string; [k: string]: unknown };
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    switch (msg.t) {
      case "signal": {
        // An offer, an answer or a network candidate, passed straight to the
        // other person. We do not read it and do not keep it.
        const to = typeof msg.to === "string" ? msg.to : null;
        if (!to) return;
        this.sendTo(to, { t: "signal", from: me.id, data: msg.data });
        return;
      }
      case "settings": {
        if (!me.host) return;
        const next = msg.settings as SessionSettings | undefined;
        if (!next || typeof next !== "object") return;
        const text = (v: unknown, or: string, max: number) => (typeof v === "string" ? v.slice(0, max) : or);
        const clean: SessionSettings = {
          frame: text(next.frame, DEFAULT_SETTINGS.frame, 32),
          look: text(next.look, DEFAULT_SETTINGS.look, 32),
          paper: /^#[0-9a-f]{6}$/i.test(String(next.paper)) ? next.paper : DEFAULT_SETTINGS.paper,
          caption: text(next.caption, "", 40),
        };
        await this.state.storage.put("settings", clean);
        this.broadcast({ t: "settings", settings: clean });
        return;
      }
      case "shoot": {
        if (!me.host) return;
        // Which takes to shoot. Both browsers start counting when this arrives:
        // two devices rarely agree about the time, but they do agree about now.
        const takes = (Array.isArray(msg.takes) ? msg.takes : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 16);
        if (takes.length) this.broadcast({ t: "shoot", takes: takes.slice(0, 16), seconds: Math.min(10, Math.max(3, Number(msg.seconds) || 3)), fresh: msg.fresh !== false });
        return;
      }
      case "retake": {
        if (!me.host) return;
        this.broadcast({ t: "retake", cancel: msg.cancel === true }, me.id);
        return;
      }
      case "ping":
        ws.send(JSON.stringify({ t: "pong" }));
        return;
    }
  }

  webSocketClose(ws: CfSocket) {
    const me = ws.deserializeAttachment() as Attachment | null;
    if (me) this.broadcast({ t: "peer-left", id: me.id }, me.id);
  }

  webSocketError(ws: CfSocket) {
    this.webSocketClose(ws);
  }

  /** Nobody has been here for a while: forget the session completely. */
  async alarm() {
    if (this.sockets().length > 0) {
      await this.state.storage.setAlarm(Date.now() + TIMING.roomIdleMs);
      return;
    }
    await this.state.storage.deleteAll();
  }

  // ---------- helpers ----------

  private sockets(): CfSocket[] {
    return this.state.getWebSockets();
  }

  private peers(): Attachment[] {
    return this.sockets()
      .map((s) => s.deserializeAttachment() as Attachment | null)
      .filter((a): a is Attachment => !!a);
  }

  private broadcast(msg: unknown, except?: string) {
    const text = JSON.stringify(msg);
    for (const s of this.sockets()) {
      const a = s.deserializeAttachment() as Attachment | null;
      if (a && a.id === except) continue;
      try {
        s.send(text);
      } catch {
        /* it went away between the list and the send */
      }
    }
  }

  private sendTo(id: string, msg: unknown) {
    const text = JSON.stringify(msg);
    for (const s of this.sockets()) {
      const a = s.deserializeAttachment() as Attachment | null;
      if (a?.id !== id) continue;
      try {
        s.send(text);
      } catch {
        /* gone */
      }
      return;
    }
  }
}
