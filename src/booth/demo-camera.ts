"use client";

/**
 * A camera that isn't one.
 *
 * Opening the booth with `?demo=1` draws a moving test pattern and feeds it in
 * as though it were a webcam. It exists so the booth can be shown, filmed or
 * checked on a machine with no camera — and so nobody has to be on camera to
 * demonstrate it. Nothing else in the app knows the difference.
 */
export function demoStream(): MediaStream {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot run the demo camera.");

  let t = 0;
  const tick = () => {
    t += 1;
    const wash = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    wash.addColorStop(0, `hsl(${(t * 1.4) % 360} 68% 72%)`);
    wash.addColorStop(1, `hsl(${(t * 1.4 + 70) % 360} 68% 54%)`);
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // A figure that moves, so each of the four shots is visibly different.
    const cx = canvas.width / 2 + Math.sin(t / 22) * 130;
    const headR = 128 + Math.sin(t / 15) * 10;
    ctx.fillStyle = "rgba(22,17,14,0.5)";
    ctx.beginPath();
    ctx.ellipse(cx, 310, headR * 0.88, headR, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - headR * 2.2, canvas.height);
    ctx.quadraticCurveTo(cx - headR * 1.5, 430, cx, 420);
    ctx.quadraticCurveTo(cx + headR * 1.5, 430, cx + headR * 2.2, canvas.height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = "bold 44px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("DEMO CAMERA", canvas.width / 2, canvas.height - 48);
  };

  tick();
  const timer = setInterval(tick, 1000 / 24);
  const stream = canvas.captureStream(24);
  // Stopping the track stops the drawing too, so a closed booth costs nothing.
  stream.getVideoTracks().forEach((track) => {
    const stop = track.stop.bind(track);
    track.stop = () => {
      clearInterval(timer);
      stop();
    };
  });
  return stream;
}
