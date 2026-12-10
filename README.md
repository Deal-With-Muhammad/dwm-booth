# Booth

A photo booth that runs in a browser. Four poses, a countdown, a flash, and a
printed strip at the end — fifty papers to print it on.

The part that makes it more than a webcam toy: two people in different places
can shoot the same strip. One opens a booth and sends a link; both cameras
appear side by side, the countdown runs on both screens at once, and every
frame of the strip has one of them on each side.

**Live at [booth.dealwithmuhammad.com](https://booth.dealwithmuhammad.com)**

---

## Where the photographs go

Nowhere, and that is worth being precise about.

On your own, nothing leaves the page: the camera feeds a `<video>`, the strip is
drawn on a `<canvas>`, and the download is made from that canvas. Pull the
network cable after the page loads and the booth still works.

With two people linked, the only thing our server does is introduce the two
browsers to each other — a few hundred bytes of network addresses. After that
the browsers hold a direct WebRTC connection, and the live video and every
photograph travel along it. WebRTC is encrypted end to end and a browser will
not open one of these connections any other way.

To keep that true by construction rather than by good intentions, the signalling
channel in [`src/server/booth-do.ts`](src/server/booth-do.ts) refuses any
message over **16 KB** and disconnects the sender. A photograph does not fit. It
is easier to trust a limit than a promise.

**The honest footnote.** Roughly one pair in ten cannot reach each other
directly — strict mobile networks, some office firewalls — and falls back to a
TURN relay. The relay forwards packets it cannot read, since the keys never
leave the two browsers, and keeps nothing. But the bytes do pass through a
server, so "nothing ever touches a server" would be too strong. The booth says
on screen which of the two is happening.

What is stored: a four-letter session code and the fact that one or two browsers
are attached to it. Half an hour after the last person leaves, that is deleted.

## How it is put together

```
src/booth/        the booth itself — camera, filters, layouts, the canvas renderer
src/templates/    fifty designs, as data
src/client/       the hooks: the shooting routine, the link to the other person, the account
src/server/       the Durable Object that introduces two browsers; accounts
cloudflare/       the Worker: /api/sessions, /api/ice, /api/auth, everything else to Next
src/app/          pages
tests/            213 of them — template data, strip geometry, sign-in
```

Two ideas carry most of the weight:

**Templates are data, not code.** A design is an object listing a paper colour,
a window shape and a handful of marks — stars, rules, sprockets, a barcode, a
line of type. One renderer in [`src/booth/render.ts`](src/booth/render.ts)
understands all of them. Adding a fifty-first design means adding an object.

**One renderer, two sizes.** The preview you watch while you pose and the file
you download come from the same function with a different `width`. Positions are
fractions of the frame, never pixels, so the two cannot drift apart.

## Running it

```bash
npm install
npm run dev          # pages only, on :3000
```

`npm run dev` serves the site but not the Worker, so **shared booths will not
work** under it — the signalling lives in a Durable Object. For that:

```bash
npm run cf:preview   # builds and runs the real Worker locally
```

Add `?demo=1` to `/booth` to swap the camera for a moving test pattern. Useful on
a machine with no webcam, and for filming the booth without being in it.

```bash
npm run typecheck
npm run test
npm run cf:deploy    # builds and deploys to Cloudflare
```

## Accounts

Shooting a strip never needs one. An account exists for exactly one reason:
Booth Plus has to follow a person from their laptop to their phone, and a flag
in one browser cannot do that.

Sign-in is a six-digit code by email — no passwords. Codes are stored as a
hash, expire after ten minutes, allow five attempts, and are swept nightly.
The session is an HMAC-signed `HttpOnly` cookie.

The deployment needs:

```bash
npx wrangler d1 migrations apply booth --remote
npx wrangler secret put SESSION_SECRET      # any long random string
```

Without `SESSION_SECRET` no valid cookie can exist, so sign-in reports that it
is switched off rather than half working. Email goes through Cloudflare Email
Service (the `EMAIL` binding), falling back to Gmail SMTP when that service
refuses — its free quota is 200 a day across every DWM site.

For local work, put `DEV_PRINT_CODES = "1"` in `.dev.vars` and codes are printed
to the Worker log instead of emailed.

`ADMIN_EMAILS` in `wrangler.jsonc` lists who may grant Booth Plus by hand via
`POST /api/admin/plus`. That endpoint is where a payment webhook will eventually
call in.

## Optional: TURN

Without it, pairs that cannot connect directly simply fail to connect. To give
them a relay, create a Cloudflare Realtime TURN key and set:

```bash
npx wrangler secret put TURN_KEY_ID
npx wrangler secret put TURN_KEY_API_TOKEN
```

## What costs money

Thirty-eight of the fifty designs and eleven of the fifteen filters are free, and
shooting a strip never needs an account. The rest sit behind a one-off $4 unlock.

Card payments are not wired up yet. Until they are, the paywall offers a look
rather than a purchase: it sets a flag on the device so you can see what buying
would give you. The real answer lives on the account (`users.plus`), which is
what a payment webhook will set.
