# AGENTS.md — Guidance for AI coding agents

## Project overview
Landing page in `public/` (`index.html`, `styles.css`, `script.js`, no build step), plus the working guestbook: guest page (`public/gjest.*`), owner page (`public/eier.*`), API in `functions/` (Cloudflare Pages Functions, shared code in `src/felles.js`), D1 schema in `migrations/`, photos in R2. Bindings are in `wrangler.toml`. No test framework.
The printed yearbook is made by `public/arbok/arbok.js` (pdf-lib, three designs, takes the owner's choices), which runs both in the owner page's «Årboka» tab (preview as SVG in `public/arbok/visning.js`, choices in the `arbok` table) and in the CLI `verktoy/arbok.mjs` (`npm run arbok`). `public/arbok/pdf.js` is a generated bundle (`npm run arbok:pdf`), don't edit it by hand. Supplier and Gelato's file rules are in `docs/arbok-trykk.md`. Owners order the book on the same tab (`functions/api/eier/bestilling/`, table `bestilling`); payment is a test button for signs with `testbestilling`, and `verktoy/bestilling.mjs` (`npm run bestilling`) makes the print file and the Gelato order. A greeting's year is its `dato_fra` (the guest's chosen date, or the day it was written), via `HILSEN_AR` in `src/felles.js`.
Email is sent by `src/epost.js` (Cloudflare Email Service REST API). `tilMeg` goes to the site owner; `tilKunde` goes to owners and customers and only sends when `EPOST_TIL_ALLE` is `"ja"`. Owner routes return the sign with `visEier()`, which includes the owner's email; `visSkilt()` also goes to guests and must never include it. `finnEier()` accepts the key on the owner card and the keys made by login links (`eiernokkel`). The pre-order form posts to `functions/api/forhandsbestilling.js`. `public/vilkar.html` and `public/personvern.html` are not linked until their placeholders are filled in.
The site is the Norwegian landing page for "Takk for turen" (takkforturen.no), a two-colour 3D-printed QR sign. It has three variants (`#hytte`, `#bat`, `#utleie`); hytte and bat are the main products, utleie is only linked from the footer. The copy and prices for each live in `VARIANTER` in `script.js`, and `index.html` holds the default (hytte) text. Photos are in `public/bilder/` as `<variant>-<name>.webp`; the hero photo is set in `styles.css`, the others are swapped by `tegnTekst()`. Elements with `data-vis` fade in on scroll (`data-vis="barn"` staggers the children); everything stays visible without JavaScript and with reduced motion. The signs are SVG drawn by `skiltSVG()` as two-colour 3D prints: a plate and a raised colour, the design's defaults in `PLAST`. Customers pick one light and one dark colour from `FARGER` (the same keys as `SKILTFARGER` in `src/felles.js`) and can add a foot for 79 kr (hytte and bat); the form stores both in `forhandsbestilling`. The code is always dark on light. The code on them is a look-alike pattern from `qrMatrise()`: it must never be a QR code that can be scanned. The pre-order form sends nothing while `SKJEMA_ADRESSE` is empty. `public/museum/` is a separately built demo — don't edit it by hand.
Write Norwegian copy with a plain `e`, never `é` or `ë`.
Browsers keep `styles.css` and `script.js` for hours, so raise the `?v=` number on both in `index.html` whenever either file changes. The same goes for `bok.css`, `gjest.js` and `eier.js` in `gjest.html` and `eier.html`, for `visning.js` in `eier.js`, and for `arbok.js` in `visning.js`.
User text (names, greetings, rental info) is only ever put in the page with `textContent`, never `innerHTML`. Greetings and their photos are private to the owner: no guest route may return them. Every owner route must go through `finnEier()` and scope its query to that sign's id.
`public/_headers` sets the security headers, including the Content-Security-Policy; a new external host (script, font, form endpoint) must be added there or the browser blocks it.
The page fonts are served from `public/fonter/` (WOFF2 from Fontsource, Latin and Latin Extended, `@font-face` at the top of `styles.css` and `bok.css`), so visitors' IP addresses don't go to Google; don't load fonts from an external host. `public/arbok/fonter/` is a separate set for the yearbook.

## Build / lint / test commands
- **Run locally**: `npm install`, `npm run db:lokal`, then `npm run dev` (http://localhost:8788, local D1 and R2).
- **Make a test sign**: `npm run skilt -- --type hytte --navn "Fjellro" --lokal`.
- **Lint CSS**: `npx stylelint "public/*.css"` (install stylelint first if needed).
- **Lint JS**: `npx eslint public/*.js functions src` (install eslint first if needed).
- No automated tests exist; manual browser verification is the norm.

## Code style guidelines
- **HTML**: Use semantic elements; keep indentation at 4 spaces; place `<script>` before `</body>`.
- **CSS**: Follow BEM-ish naming (`section-header`, `hero-title`); use CSS custom properties defined in `:root`; mobile styles via `@media` at the end of `styles.css`.
- **JS**: ES6+ (const/let, arrow functions, template literals); no frameworks; event listeners via `addEventListener`; avoid `var`.
- **Formatting**: 4-space indentation across all files; single blank line between logical blocks.
- **Error handling**: Wrap optional DOM queries with `if (element)` checks to avoid null errors.
- **Naming**: camelCase for JS variables/functions; kebab-case for CSS classes and IDs.
