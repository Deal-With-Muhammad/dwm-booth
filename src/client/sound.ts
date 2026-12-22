"use client";

/**
 * The booth's noises. Your eyes are on the camera while you pose, not on the
 * number, so the countdown has to be heard. Made here rather than downloaded.
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Phones only allow sound that begins with a tap, so call this from one. */
export function wakeSound() {
  audio();
}

export function beep(last: boolean) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.frequency.value = last ? 1320 : 880;
  g.gain.setValueAtTime(0.0001, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.16, a.currentTime + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.16);
  o.connect(g).connect(a.destination);
  o.start();
  o.stop(a.currentTime + 0.18);
}

export function shutter() {
  const a = audio();
  if (!a) return;
  const len = Math.floor(a.sampleRate * 0.09);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 5) * (i % 1400 < 900 ? 1 : 0.35);
  const s = a.createBufferSource();
  const g = a.createGain();
  g.gain.value = 0.35;
  s.buffer = buf;
  s.connect(g).connect(a.destination);
  s.start();
}
