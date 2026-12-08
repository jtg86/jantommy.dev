# jantommy.dev — Kvist test page

A landing page that tests demand for **Kvist** (working title): a laser-engraved
wooden QR sign with a digital guestbook behind it. Nothing is sold yet, and the
pre-order form runs in test mode.

Static site, no build step: `index.html`, `styles.css`, `script.js`
(plus the separate Arendal Museum demo in `museum/`).

## Preview locally
```bash
python3 -m http.server 4173 --directory .
```

## The page
One page with three front pages, chosen with the tabs or the URL hash:

| Hash | Use | Focus |
|---|---|---|
| `#hytte` | Cabin | Guests, trips and a printed yearbook |
| `#bat` | Boat | Crew, trips and harbours, printed yearbook |
| `#utleie` | Short-term rental | Practical info, house rules, guides, languages |

- All copy and prices per variant live in `VARIANTER` in `script.js`.
- The signs are drawn as SVG by the shapes in `TEGN` in `script.js`. Each variant
  has its own two: `norsk` and `moderne` (cabin), `kuoye` and `dekk` (boat),
  `hus` and `staende` (rental). The QR codes are real and point back to the page.
- The phone in the hero is a small demo: write a greeting (cabin, boat) or
  open the guest info (rental).

## The pre-order form
`SKJEMA_ADRESSE` at the top of `script.js` is empty, so the form only shows a
test-mode message and sends nothing. Set it to an endpoint that accepts a JSON
`POST` to start collecting pre-orders, and add that host to `connect-src` in
`_headers`.

## Deploy
Cloudflare Pages serves the `main` branch, and every other branch gets a preview
at `<branch>.jantommydev.pages.dev`. The only external dependencies are Google
Fonts and `qrcode-generator` from cdnjs.

Browsers cache `styles.css` and `script.js` for hours. Raise the `?v=` number on
both in `index.html` when either file changes, or returning visitors get the new
page with the old styles.

## History
The previous site, UPTIME (an arcade CV), is in the git history before this page.
