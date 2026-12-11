# Takk for turen

The landing page for **Takk for turen** (takkforturen.no, earlier working title
Kvist): a two-colour 3D-printed QR sign with a digital guestbook behind it.
Nothing is sold yet; the landing page takes pre-orders.

Two parts:

- **Landing page** in `public/`: `index.html`, `styles.css`, `script.js` and
  the photos in `public/bilder/` (plus the separate Arendal Museum demo in
  `public/museum/`). No build step. The photos are AI-generated.
- **The guestbook itself**: guest page, owner page and an API on Cloudflare
  Pages Functions, with greetings in D1 and photos in R2. See
  [The guestbook](#the-guestbook).

## Run locally
```bash
npm install
cp .dev.vars.example .dev.vars
npm run db:lokal
npm run dev
```
This serves everything on http://localhost:8788 with a local database and a
local photo store in `.wrangler/` (not committed).

## The page
One page with three front pages, each at its own address and chosen with the tabs:

| Address | File | Use | Focus |
|---|---|---|---|
| `/` | `index.html` | Cabin | Guests, trips and a printed yearbook |
| `/bat` | `bat.html` | Boat | Crew, trips and harbours, printed yearbook |
| `/utleie` | `utleie.html` | Short-term rental | Practical info, house rules, guides, languages |

- `index.html` is the template. After changing it or `VARIANTER`, run
  `npm run sider` to write the variant's text into all three pages.
  Old links with `#bat` and `#utleie` are moved to the new address.
- All copy and prices per variant live in `VARIANTER` in `script.js`.
- The signs are drawn as SVG by the shapes in `TEGN` in `script.js`. Each variant
  has its own two: `norsk` and `moderne` (cabin), `kuoye` and `dekk` (boat),
  `hus` and `staende` (rental). The QR codes are real and point back to the page.
- The film under «Slik virker det» (`public/film/<variant>.mp4`) is made by
  `npm run video` while `npm run dev` is running. It films the real guest and
  owner pages with a sign it makes in the local database, and needs ffmpeg and
  Chrome, Edge or Brave. Make the films again when those pages change.
- The phone in the hero is a small demo: write a greeting (cabin, boat) or
  open the guest info (rental).

## The pre-order form
The form posts JSON to `/api/forhandsbestilling` (`SKJEMA_ADRESSE` at the top
of `script.js`), which stores the row in `forhandsbestilling` and emails you.
Besides use, style and name it carries the two colours the customer picked
(`lys` and `mork`, keys from `SKILTFARGER` in `src/felles.js`) and whether they
want the foot (`fot`, 79 kr, cabin and boat signs). The sign next to the form
is redrawn with those choices. The code on it is a look-alike pattern, never a
real QR code.

## Print files for a sign
`npm run skilt3d` makes the 3D print files for one real sign. Create the sign
first (`npm run skilt -- --type hytte --navn "Fjellro" --prod`), then pass its
code:

```bash
npm run skilt3d -- --kode <kode> --type hytte --stil norsk --navn "Fjellro" --lys krem --mork rod --fot
```

It draws the design from `public/skilt.js` with the real QR code, renders it in
Chrome, Edge or Brave (whichever is installed; no window opens), traces the
outlines and writes to `utskrift/skilt-<kode>/`:

| File | What |
|---|---|
| `skilt.3mf` | The whole sign: one object with two parts, `Plate` and `Hevet`, each with its colour. Multi-colour printers: give each part its filament. One colour at a time: change colour where the raised layer starts (3 mm). |
| `fot.3mf` | The foot (`--fot`, square signs only so far). |
| `se-modellen.html` | Open it in a browser to see the 3MF files before they go to print: drag to turn, scroll to zoom. |
| `ovenfra.png` | The sign from above, drawn from the same outlines as the model. |
| `LES-MEG.txt` | Sizes, colours and how to print. |

`--bredde`, `--plate` and `--hevet` set the width and the two thicknesses in
mm (150, 3 and 0.8), and `--stl` also writes the models as STL. The tool checks
that every model is closed and warns if not. The files hold a code that scans,
so keep them out of `public/`.

To go straight from a pre-order, pass its number instead (the email about the
pre-order has the command, and `npm run bestilling -- --forhand --prod` lists
them):

```bash
npm run skilt3d -- --forhand 2 --prod
```

It takes type, style, name, colours and foot from the pre-order. The first
time it also creates the sign, stores which sign belongs to the pre-order and
shows the owner card link. Running it again makes the same files for the same
sign.

`verktoy/vis3mf.html` is the viewer on its own: open it in a browser and drop
any 3MF file on it. `se-modellen.html` is that page with the sign's files
embedded.

## The guestbook
Every sign has two secrets-in-a-URL, both made by `verktoy/nytt-skilt.mjs`:

| URL | Who | What |
|---|---|---|
| `/s/<kode>` | Guests | The QR code printed on the sign. Write a greeting and add a photo. Guests never see what others wrote. Rental signs show check-in, wifi and guides. |
| `/eier#<nokkel>` | Owner | The QR code on the owner card. Read and delete greetings, edit name, welcome text and rental info. |

```bash
npm run skilt -- --type hytte --navn "Fjellro" --lokal
```
`--type` is `hytte`, `bat` or `utleie`. `--navn` is optional: leave it out when
the sign is a gift, and the owner names it in the short setup that the owner
page shows on the first visit (`oppsatt` in the `skilt` table). `--lokal` saves to the local database,
`--prod` to the real one. Only the SHA-256 hash of the owner key is stored in the
database, so the owner card link cannot be made again. Both `npm run skilt` and
`npm run skilt3d -- --forhand` therefore print it and also save it in
`eierkort.lokal.txt` in the project folder: one line per sign, secret, readable
only by you and not in git, so keep a copy somewhere safe. To save the link of
a sign made earlier, run `npm run skilt -- --husk "<owner card link>" --prod`;
it checks the link against the database first.

How it fits together:

- `public/gjest.html` + `gjest.js` and `public/eier.html` + `eier.js` are the
  two pages; `public/bok.css` themes them per sign type.
- `functions/` is the API (file path = route), sharing `src/felles.js`.
  `functions/s/[kode].js` serves `gjest.html` for every sign code.
- `migrations/` holds the D1 schema: `skilt` (one row per sign), `hilsen`,
  `arbok` (the owner's yearbook choices) and `bestilling` (yearbook orders).
- Guests can say when they were there: one day, or from and to, up to a year
  back. Without a date the greeting is dated the day it is written (Norwegian
  time). The date is `dato_fra`/`dato_til` in `hilsen`, and `dato_fra` decides
  which yearbook a greeting belongs to (`HILSEN_AR` in `src/felles.js`).
- Photos are shrunk to 1600 px JPEG in the browser before upload, which also
  strips location data. The server only accepts JPEG up to 1.5 MB.
- Limits live in `GRENSER` in `src/felles.js`: 5 greetings per sender per hour,
  60 per sign per day and 300 per sign per year.
- Greetings are private to the owner. The guest API returns the sign only,
  and photos are only served with the owner key. The `status` column in
  `hilsen` and `godkjenning` in `skilt` are left over from when guests could
  read the book, and are no longer used.
- Turnstile checks every greeting. The site key is `TURNSTILE_NOKKEL` in
  `wrangler.toml`, and the secret is the Pages secret `TURNSTILE_HEMMELIGHET`
  (`npx wrangler pages secret put`). The widget only allows `takkforturen.no`,
  `jantommy.dev` and `jantommydev.pages.dev`, so local development needs Cloudflare's
  test keys: `cp .dev.vars.example .dev.vars`.

## The yearbook
`public/arbok/arbok.js` turns a sign's greetings into one print-ready PDF for Gelato's
hardcover photo book (20x20 cm): the cover spread, a blank endpaper, the inner
pages and a blank endpaper. There are three designs: `klassisk`, `fotoalbum`
and `gjestebok`. The same file runs in the browser and in Node:

- On the owner page, the «Årboka» tab lets the owner pick the design, the
  cover photo and a foreword, and leave out greetings or just their photos.
  The choices are saved per sign and year in the `arbok` table
  (`functions/api/eier/arbok/[ar].js`), and nothing is deleted. The preview
  (`public/arbok/visning.js`) draws the engine's page plan as SVG with the same
  fonts, so it matches the PDF. The owner cannot download the PDF.
- `npm run arbok -- --kode <skiltkode>` makes the PDF for printing from the
  owner's saved choices. Flags override them.

`public/arbok/pdf.js` is pdf-lib and fontkit bundled into one file, so the
browser can load it without a build step. Run `npm run arbok:pdf` to rebuild it
after upgrading either package. The fonts in `public/arbok/fonter/` are the
WOFF files from Fontsource, the same families the owner page uses. Raise the
`?v=` number in `eier.js` (on `visning.js`) and in `visning.js` (on `arbok.js`)
when either file changes.

```bash
npm run arbok -- --demo --design alle
npm run arbok -- --kode <skiltkode> --design gjestebok
```
`--demo` uses the made-up greetings in `verktoy/arbok-demo.json` and the site
photos, or your own photos with `--bilder <folder>`. `--kode` reads a sign from
the local database and R2, or from the real ones with `--prod`. The PDFs land in `utskrift/` (not in git). The spine
width is an estimate until you pass Gelato's template with `--mal <file>` or set
`--rygg`. `--hjelpelinjer` draws trim, safe area and cover panels for checking.
All options are listed at the top of `verktoy/arbok.mjs`. Supplier, prices and file rules: `docs/arbok-trykk.md`.

### Orders
Below the preview, the owner orders the book: number of copies, delivery
address and a box to approve the book for print. The order freezes the book as
it is (the owner's choices and which greetings are in it) in the `bestilling`
table, and the price is worked out on the server (`PRIS_ARBOK` in
`src/felles.js`). Real payment is not connected yet. Until it is, only signs
with `testbestilling` turned on can order, and they pay with a test button that
moves no money (`functions/api/eier/bestilling/`).

```bash
npm run bestilling -- --testskilt <skiltkode>         # let a sign order with test payment (--av to stop)
npm run bestilling                                    # list orders
npm run bestilling -- --lag <nr>                      # print file and order for Gelato
npm run bestilling -- --status <nr> --til sendt_til_trykk
```
Customers get an email when they have paid and when the book is sent
(`--status <nr> --til sendt --sporing <link>`), and you get one for every paid
order. `--forhand` lists pre-orders of the sign from the landing page, and
`--paminn <year> --send` emails owners who asked to hear when the yearbook can
be ordered.

`--lag` writes `utskrift/bestilling-<nr>/` with the PDF, `bestilling.txt` (what
to order and where to send it, for Gelato's dashboard) and `gelato.json` (the
same order for Gelato's API, as a draft). The folder holds the customer's
address, so it is not in git. Add `--prod` for the real database. If the Pages
variable `VARSEL_URL` is set (for example an ntfy topic with a hard-to-guess
name), you get a short message without personal data when an order is paid.

### Email
Email goes through Cloudflare Email Service. Pages Functions cannot use its
binding, so `src/epost.js` calls the REST API with the token `EPOST_TOKEN`.
On Workers Free it can only send to verified addresses in the account, so for
now only you get email (`EPOST_TIL_MEG`): pre-orders and paid orders. Email to
owners and customers (new greetings, login links, order confirmations, the
yearbook reminder) is built, and starts when `EPOST_TIL_ALLE` in
`wrangler.toml` is `"ja"`, which needs Workers Paid.

Setup, once, in the Cloudflare dashboard:
1. Email Routing on `takkforturen.no`: forward `post@takkforturen.no` to your
   own address, and verify that address.
2. Email Service, Email Sending: onboard `takkforturen.no`.
3. An API token with Email Sending: Edit, then
   `npx wrangler pages secret put EPOST_TOKEN` and `npx wrangler pages secret put EPOST_TIL_MEG`.

For `npm run bestilling` to send email, put the same values in `.dev.vars`.

Owners can add an email address on the owner page. With it they get at most
one email a day about new greetings, with a link that logs them in, and can
ask for a login link if they lose the owner card. A login link gives a new
owner key (table `eiernokkel`), and the key on the card keeps working.

`public/vilkar.html` and `public/personvern.html` are the sales terms and the
privacy policy. They are not linked and have `noindex` until the fields
marked in yellow (the company's name, number and address) are filled in.

### Cloudflare resources
The D1 database `kvist` and the R2 bucket `kvist-bilder` both use the EU
jurisdiction, so greetings and photos are stored in the EU. They were made with:

```bash
npx wrangler d1 create kvist --jurisdiction eu
npx wrangler r2 bucket create kvist-bilder --jurisdiction eu
```
After a new file in `migrations/`, run `npm run db:lokal` and `npm run db:prod`.
Previews and production share the same database and bucket.

## Deploy
Cloudflare Pages serves the `main` branch, and every other branch gets a preview
at `<branch>.jantommydev.pages.dev`. `wrangler.toml` tells Pages to publish
`public/` and binds the database (`DB`) and the bucket (`BILDER`). The only
external dependencies are Google Fonts and `qrcode-generator` from cdnjs.

Browsers cache `styles.css` and `script.js` for hours. Raise the `?v=` number on
both in `index.html` when either file changes (and on `bok.css`, `gjest.js`
and `eier.js` in `gjest.html` and `eier.html`), or returning visitors get the new
page with the old styles.

## History
The previous site, UPTIME (an arcade CV), is in the git history before this page.
