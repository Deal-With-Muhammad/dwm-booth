# Booth

An online photo booth where your camera opens inside the frame: a washing machine door, a vending machine, a goldfish bowl, the windows of an old brick building, a cat asleep on your prints.

**[booth.dealwithmuhammad.com](https://booth.dealwithmuhammad.com)**

Pick a frame, press the button, keep the picture. Shoot alone, with people next to you, or with someone in another city.

## How it works

| | |
|---|---|
| **Frames** | 37: 33 photographed scenes and 4 plain strips. 8 are paid, as one $4 set. |
| **Shooting** | The view moves in to each window in turn, counts 3-2-1, and pulls back out at the end. Any photo can be taken again on its own. |
| **Afterwards** | The same photos can be dropped into any other frame, with 8 looks. Plain strips also take a paper colour and a caption. |
| **Far apart** | One person sends a link. Both cameras go off together, and in most frames each person gets a window of their own. |

## Where the photos go

Nowhere. The camera, the countdown and the finished picture are all in the browser.

With two people, the browsers connect to each other with WebRTC. The live video is a media track, and each photo goes over a data channel. The server only introduces them: [`src/server/booth-do.ts`](src/server/booth-do.ts) is the whole of it, and it refuses any message over 16 KB, which is too small for a photo. If two networks won't allow a direct connection and no TURN server is configured, the two people can't connect.

The server does keep a four-letter code and the chosen frame while a booth is open, and an email address for people who sign in.

## How a frame is made

1. A scene is generated as a photograph with its windows filled in flat green.
2. [`tools/cut_frame.py`](tools/cut_frame.py) keys out the green, takes the green cast off the edges, adds a little shadow and glass, and measures each window's position, size and tilt.
3. [`tools/build_frames.py`](tools/build_frames.py) writes the cut-outs, the previews and [`src/frames/slots.json`](src/frames/slots.json).
4. The name, set and price go in [`src/frames/frames.ts`](src/frames/frames.ts).

The live view and the saved file both place photos from the same numbers, so what you see is what you save. The looks are CSS filters on screen and the same arithmetic on pixels in the file, because Safari on iPhone can't filter a canvas.

The scenes and the people in the sample pictures were made with an image generator.

## Running it

```bash
npm install
npm run dev          # the booth on its own, at localhost:3000
npm run cf:preview   # everything, including two people and sign-in
npm test
```

`/booth?demo=friends` plays sample people instead of the camera (`couple`, `gran`, `uni`, `her` and `him` work too).

Built with Next.js, HeroUI, Tailwind and Cloudflare Workers, Durable Objects and D1. Deploy with `npm run cf:deploy`.
