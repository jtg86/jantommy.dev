# AGENTS.md — Guidance for AI coding agents

## Project overview
Static landing page: `index.html`, `styles.css`, `script.js`. No build step, package manager or test framework.
The site is a Norwegian test page for "Kvist", a laser-engraved wooden QR sign. It has three variants (`#hytte`, `#bat`, `#utleie`); the copy and prices for each live in `VARIANTER` in `script.js`, and `index.html` holds the default (hytte) text. The signs are SVG drawn by `skiltSVG()`. The pre-order form sends nothing while `SKJEMA_ADRESSE` is empty. `museum/` is a separately built demo — don't edit it by hand.
Write Norwegian copy with a plain `e`, never `é` or `ë`.
Browsers keep `styles.css` and `script.js` for hours, so raise the `?v=` number on both in `index.html` whenever either file changes.
`_headers` sets the security headers, including the Content-Security-Policy; a new external host (script, font, form endpoint) must be added there or the browser blocks it.

## Build / lint / test commands
- **Run locally**: open `index.html` in a browser (or use `npx serve .` / VS Code Live Server).
- **Lint CSS**: `npx stylelint "*.css"` (install stylelint first if needed).
- **Lint JS**: `npx eslint script.js` (install eslint first if needed).
- No automated tests exist; manual browser verification is the norm.

## Code style guidelines
- **HTML**: Use semantic elements; keep indentation at 4 spaces; place `<script>` before `</body>`.
- **CSS**: Follow BEM-ish naming (`section-header`, `hero-title`); use CSS custom properties defined in `:root`; mobile styles via `@media` at the end of `styles.css`.
- **JS**: ES6+ (const/let, arrow functions, template literals); no frameworks; event listeners via `addEventListener`; avoid `var`.
- **Formatting**: 4-space indentation across all files; single blank line between logical blocks.
- **Error handling**: Wrap optional DOM queries with `if (element)` checks to avoid null errors.
- **Naming**: camelCase for JS variables/functions; kebab-case for CSS classes and IDs.
