"use client";

/**
 * The connection between two people in different places.
 *
 * Three things travel between the browsers, and all three go directly:
 *   - live video, so you can see each other while you pose
 *   - the photographs themselves, over a data channel
 *   - nothing else
 *
 * Our server is only an introduction service. It learns that two browsers want
 * to talk, helps them find each other, and tells them both when to count down.
 * It never receives a frame. See src/server/booth-do.ts.
 */

import { useSyncExternalStore } from "react";
import type { SessionSettings } from "@/server/booth-do";

export type LinkStatus = "idle" | "connecting" | "waiting" | "live" | "ended";

export interface LinkSnapshot {
  status: LinkStatus;
  code: string | null;
  isHost: boolean;
  /** Someone is in the booth with us (their socket is open). */
  peerPresent: boolean;
  peerName: string | null;
  /** The direct browser-to-browser connection is actually carrying data. */
  connected: boolean;
  /** True once we know the path runs through a relay rather than straight across. */
  relayed: boolean | null;
  settings: SessionSettings;
  error: string | null;
}

const DEFAULT_SETTINGS: SessionSettings = { frame: "neighbours", look: "natural", paper: "#ffffff", caption: "" };

const IDLE: LinkSnapshot = {
  status: "idle",
  code: null,
  isHost: false,
  peerPresent: false,
  peerName: null,
  connected: false,
  relayed: null,
  settings: DEFAULT_SETTINGS,
  error: null,
};

const DEFAULT_ICE: RTCIceServer[] = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];

/** Data-channel messages big enough to matter are cut into pieces this size. */
const CHUNK = 48 * 1024;
/** Stop feeding the channel once this much is queued, so slow links don't bloat. */
const HIGH_WATER = 512 * 1024;

interface Incoming {
  index: number;
  size: number;
  parts: Uint8Array[];
  received: number;
}

export interface LinkHandlers {
  /** Their camera, ready to put in a <video>. */
  onRemoteStream?: (stream: MediaStream | null) => void;
  /** Both sides start counting down now, to shoot these takes. */
  onShoot?: (takes: number[], seconds: number, fresh: boolean) => void;
  /** Their half of shot `index` has arrived, as JPEG bytes. */
  onShot?: (index: number, bytes: ArrayBuffer) => void;
  /** The host asked to start over. */
  /** They started over, or (`cancel`) only stopped the shoot that was running. */
  onRetake?: (cancel: boolean) => void;
}

class Link {
  private snap: LinkSnapshot = IDLE;
  private listeners = new Set<() => void>();
  private ws: WebSocket | null = null;
  private pc: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private stream: MediaStream | null = null;
  private meId = "";
  private peerId: string | null = null;
  private ice: RTCIceServer[] = DEFAULT_ICE;
  private pendingIce: RTCIceCandidateInit[] = [];
  private incoming: Incoming | null = null;
  private handlers: LinkHandlers = {};
  private statsTimer: ReturnType<typeof setInterval> | undefined;
  private closing = false;

  // ---------- store ----------

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  get = () => this.snap;

  private set(patch: Partial<LinkSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const fn of this.listeners) fn();
  }

  get supported() {
    return typeof RTCPeerConnection !== "undefined" && typeof WebSocket !== "undefined";
  }

  on(handlers: LinkHandlers) {
    this.handlers = { ...this.handlers, ...handlers };
  }

  // ---------- opening and joining ----------

  /**
   * Reads a reply from our own API.
   *
   * `npm run dev` serves the pages but not the Worker, so these addresses come
   * back as Next's HTML 404 page. Saying so plainly beats a JSON parse error.
   */
  private async askServer(path: string, init?: RequestInit): Promise<Record<string, unknown>> {
    const res = await fetch(path, init);
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("application/json")) {
      throw new Error(
        "The booth service isn't answering. If this is a local copy, run `npm run cf:preview` — shared booths need the Worker, not just `npm run dev`.",
      );
    }
    return (await res.json()) as Record<string, unknown>;
  }

  /** Opens a new booth and returns its code, for the link you send them. */
  async open(): Promise<string> {
    const body = await this.askServer("/api/sessions", { method: "POST" });
    if (!body.ok || typeof body.code !== "string") {
      throw new Error(typeof body.error === "string" ? body.error : "Couldn't open a booth. Try again.");
    }
    return body.code;
  }

  /** Is there still a booth behind this code, and is there room? */
  async peek(code: string): Promise<{ ok: boolean; full?: boolean; error?: string }> {
    return (await this.askServer(`/api/sessions/${code.toUpperCase()}/peek`, { cache: "no-store" })) as {
      ok: boolean;
      full?: boolean;
      error?: string;
    };
  }

  /**
   * Joins the booth behind `code` and offers our camera to whoever else is in.
   * The stream stays ours: we hand the browser a track to send, not a file.
   */
  async join(code: string, stream: MediaStream, name?: string) {
    if (this.snap.status !== "idle" && this.snap.status !== "ended") return;
    if (!this.supported) {
      this.set({ error: "This browser can't connect to another one. Try Chrome, Safari or Firefox." });
      return;
    }
    this.closing = false;
    this.stream = stream;
    this.set({ ...IDLE, status: "connecting", code: code.toUpperCase() });

    this.ice = await this.askServer("/api/ice", { cache: "no-store" })
      .then((d) => {
        const servers = (d as { iceServers?: RTCIceServer[] }).iceServers;
        return servers?.length ? servers : DEFAULT_ICE;
      })
      .catch(() => DEFAULT_ICE);

    const proto = location.protocol === "https:" ? "wss" : "ws";
    const url = `${proto}://${location.host}/api/sessions/${code.toUpperCase()}/ws${name ? `?name=${encodeURIComponent(name)}` : ""}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onmessage = (e) => void this.onServer(String(e.data)).catch(() => {});
    ws.onerror = () => {
      if (!this.closing) this.set({ error: "Lost the connection to the booth." });
    };
    ws.onclose = () => {
      if (this.closing) return;
      this.set({ status: "ended", connected: false, peerPresent: false });
    };
  }

  /** The camera was swapped for another one: send that instead, without reconnecting. */
  useCamera(stream: MediaStream) {
    if (!this.stream || this.stream === stream) return;
    this.stream = stream;
    const track = stream.getVideoTracks()[0];
    const sender = this.pc?.getSenders().find((x) => x.track?.kind === "video");
    if (track && sender) void sender.replaceTrack(track).catch(() => {});
  }

  /** Leaves for good and lets go of everything. */
  leave() {
    this.closing = true;
    clearInterval(this.statsTimer);
    this.teardownPeer();
    this.ws?.close();
    this.ws = null;
    this.stream = null;
    this.handlers.onRemoteStream?.(null);
    this.set({ ...IDLE });
  }

  // ---------- what the host decides ----------

  setSettings(settings: SessionSettings) {
    this.set({ settings });
    this.send({ t: "settings", settings });
  }

  /** Host only: both sides count down to the same instant. */
  startShoot(takes: number[], seconds: number, fresh: boolean) {
    this.send({ t: "shoot", takes, seconds, fresh });
  }

  retake(cancel = false) {
    this.send({ t: "retake", cancel });
  }

  // ---------- sending a photograph straight to them ----------

  /**
   * Hands one captured frame to the other browser. It goes over the data
   * channel, which is encrypted and point to point; it is never uploaded.
   * Big frames are cut into pieces because a data channel will refuse a
   * single message past a few hundred kilobytes.
   */
  async sendShot(index: number, bytes: ArrayBuffer): Promise<void> {
    const ch = this.channel;
    if (!ch || ch.readyState !== "open") return;
    const total = Math.ceil(bytes.byteLength / CHUNK);
    ch.send(JSON.stringify({ t: "shot", index, size: bytes.byteLength, chunks: total }));
    for (let i = 0; i < total; i++) {
      // Wait for the queue to drain rather than piling frames onto a slow link.
      while (ch.bufferedAmount > HIGH_WATER) {
        await new Promise<void>((r) => setTimeout(r, 40));
        if (ch.readyState !== "open") return;
      }
      ch.send(bytes.slice(i * CHUNK, Math.min(bytes.byteLength, (i + 1) * CHUNK)));
    }
  }

  // ---------- the server's half of the conversation ----------

  private send(msg: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private async onServer(raw: string) {
    const msg = JSON.parse(raw) as Record<string, unknown> & { t: string };

    switch (msg.t) {
      case "welcome": {
        const you = msg.you as { id: string; host: boolean };
        const peers = (msg.peers ?? []) as { id: string; name: string }[];
        this.meId = you.id;
        this.set({
          isHost: you.host,
          settings: (msg.settings as SessionSettings) ?? DEFAULT_SETTINGS,
          status: peers.length ? "live" : "waiting",
          peerPresent: peers.length > 0,
          peerName: peers[0]?.name ?? null,
        });
        if (peers[0]) await this.connectTo(peers[0].id);
        return;
      }
      case "peer-join": {
        const peer = msg.peer as { id: string; name: string };
        this.set({ status: "live", peerPresent: true, peerName: peer.name });
        await this.connectTo(peer.id);
        return;
      }
      case "peer-left": {
        this.teardownPeer();
        this.handlers.onRemoteStream?.(null);
        this.set({ peerPresent: false, connected: false, status: "waiting", relayed: null });
        return;
      }
      case "settings":
        this.set({ settings: msg.settings as SessionSettings });
        return;
      case "shoot":
        this.handlers.onShoot?.((msg.takes as number[]) ?? [], Number(msg.seconds) || 3, msg.fresh !== false);
        return;
      case "retake":
        this.handlers.onRetake?.(msg.cancel === true);
        return;
      case "signal":
        await this.onSignal(msg.data as Record<string, unknown>);
        return;
      case "error":
        this.set({ error: String(msg.message ?? "Something went wrong.") });
        return;
    }
  }

  // ---------- the direct connection ----------

  /**
   * Both sides learn about each other at the same time, so without a rule they
   * would both offer at once and talk over each other. The smaller id offers;
   * the other answers.
   */
  private async connectTo(peerId: string) {
    this.peerId = peerId;
    this.teardownPeer(true);

    const pc = new RTCPeerConnection({ iceServers: this.ice });
    this.pc = pc;
    const initiator = this.meId < peerId;

    if (this.stream) for (const track of this.stream.getVideoTracks()) pc.addTrack(track, this.stream);

    pc.onicecandidate = (e) => {
      if (e.candidate) this.signal({ k: "ice", c: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => {
      this.handlers.onRemoteStream?.(e.streams[0] ?? new MediaStream([e.track]));
    };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      const connected = pc.connectionState === "connected";
      this.set({ connected });
      if (connected) this.watchPath();
      if (pc.connectionState === "failed" && initiator) pc.restartIce();
    };
    pc.ondatachannel = (e) => this.adoptChannel(e.channel);

    if (initiator) {
      this.adoptChannel(pc.createDataChannel("shots", { ordered: true }));
      pc.onnegotiationneeded = () => {
        void (async () => {
          try {
            await pc.setLocalDescription(await pc.createOffer());
            if (pc.localDescription) this.signal({ k: "offer", sdp: pc.localDescription.toJSON() });
          } catch {
            /* closed in the meantime */
          }
        })();
      };
    }
  }

  private signal(data: unknown) {
    if (this.peerId) this.send({ t: "signal", to: this.peerId, data });
  }

  private async onSignal(data: Record<string, unknown>) {
    const pc = this.pc;
    if (!pc) return;
    const kind = data.k;

    if (kind === "offer") {
      await pc.setRemoteDescription(data.sdp as RTCSessionDescriptionInit);
      await this.flushIce();
      await pc.setLocalDescription(await pc.createAnswer());
      if (pc.localDescription) this.signal({ k: "answer", sdp: pc.localDescription.toJSON() });
      return;
    }
    if (kind === "answer") {
      if (pc.signalingState !== "have-local-offer") return;
      await pc.setRemoteDescription(data.sdp as RTCSessionDescriptionInit);
      await this.flushIce();
      return;
    }
    if (kind === "ice") {
      const c = data.c as RTCIceCandidateInit;
      if (pc.remoteDescription) await pc.addIceCandidate(c).catch(() => {});
      else this.pendingIce.push(c);
    }
  }

  private async flushIce() {
    const pc = this.pc;
    if (!pc) return;
    for (const c of this.pendingIce.splice(0)) await pc.addIceCandidate(c).catch(() => {});
  }

  /** Tells the person whether their pictures are going straight across or via a relay. */
  private watchPath() {
    clearInterval(this.statsTimer);
    const check = async () => {
      const pc = this.pc;
      if (!pc) return;
      try {
        const stats = await pc.getStats();
        let relayed: boolean | null = null;
        stats.forEach((report) => {
          if (report.type === "candidate-pair" && (report as { state?: string }).state === "succeeded") {
            const localId = (report as { localCandidateId?: string }).localCandidateId;
            const local = localId ? (stats.get(localId) as { candidateType?: string } | undefined) : undefined;
            if (local?.candidateType) relayed = local.candidateType === "relay";
          }
        });
        if (relayed !== null && relayed !== this.snap.relayed) this.set({ relayed });
      } catch {
        /* stats are a nicety, not a requirement */
      }
    };
    void check();
    this.statsTimer = setInterval(check, 5000);
  }

  // ---------- the channel the photographs travel on ----------

  private adoptChannel(ch: RTCDataChannel) {
    this.channel = ch;
    ch.binaryType = "arraybuffer";
    ch.onmessage = (e) => this.onChannelMessage(e.data);
    ch.onclose = () => {
      if (this.channel === ch) this.channel = null;
    };
  }

  private onChannelMessage(data: unknown) {
    if (typeof data === "string") {
      try {
        const msg = JSON.parse(data) as { t: string; index: number; size: number; chunks: number };
        if (msg.t === "shot") this.incoming = { index: msg.index, size: msg.size, parts: [], received: 0 };
      } catch {
        /* ignore anything we don't recognise */
      }
      return;
    }
    const buf = data as ArrayBuffer;
    const slot = this.incoming;
    if (!slot) return;
    slot.parts.push(new Uint8Array(buf));
    slot.received += buf.byteLength;
    if (slot.received < slot.size) return;

    const whole = new Uint8Array(slot.received);
    let at = 0;
    for (const part of slot.parts) {
      whole.set(part, at);
      at += part.length;
    }
    this.incoming = null;
    this.handlers.onShot?.(slot.index, whole.buffer as ArrayBuffer);
  }

  private teardownPeer(keepStatus = false) {
    const pc = this.pc;
    if (pc) {
      pc.onicecandidate = pc.ontrack = pc.onconnectionstatechange = pc.onnegotiationneeded = pc.ondatachannel = null;
      pc.close();
    }
    this.pc = null;
    this.channel?.close();
    this.channel = null;
    this.pendingIce = [];
    this.incoming = null;
    if (!keepStatus) this.peerId = null;
  }
}

export const link = new Link();

export function useLink(): LinkSnapshot {
  return useSyncExternalStore(link.subscribe, link.get, () => IDLE);
}
